const { test } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { randomUUID } = require('node:crypto')
const { buffer } = require('node:stream/consumers')
const mongoose = require('mongoose')
const { ZipFile } = require('yazl')
const sample = require('./sample.cjs')
const render = require('../src/services/pdf')
const extract = require('../src/services/extract')
const { analyze } = require('../src/services/analysis')

function docx() {
    const zip = new ZipFile()
    const data = buffer(zip.outputStream)
    zip.addBuffer(Buffer.from(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        '<w:body><w:p><w:r><w:t>Node.js &amp; Express</w:t></w:r></w:p></w:body></w:document>'
    ), 'word/document.xml')
    zip.end()
    return data
}

test('DOCX extraction joins text and decodes XML entities', async () => {
    assert.equal(await extract({ originalname: 'Profile.DOCX', buffer: await docx() }), 'Node.js & Express')
})

test('rendered PDF contains selectable résumé text and round trips through upload', async () => {
    const pdf = await render(sample)
    const text = await extract({ originalname: 'cv.pdf', buffer: pdf })
    assert.match(text, /Test Candidate/)
    assert.match(text, /résumé service/)
})

test('rejects misleading extensions and damaged documents', async () => {
    await assert.rejects(extract({ originalname: 'cv.pdf', buffer: await docx() }), { status: 400 })
    await assert.rejects(extract({ originalname: 'cv.docx', buffer: Buffer.from('PK\x03\x04bad') }), { status: 422 })
})

function completion(data) {
    return Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] })
}

function rejectedGeneration() {
    return Response.json({
        error: {
            type: 'invalid_request_error',
            code: 'json_validate_failed',
            message: 'Failed to generate JSON.',
            failed_generation: 'private rejected output'
        }
    }, { status: 400 })
}

test('a Groq JSON failure triggers one validated retry within the same deadline', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const input = { jobDescription: 'Backend "SDE"', profile: 'Node.js\nExpress' }
    const calls = []
    const warn = t.mock.method(console, 'warn', () => {})
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        calls.push({ url, signal: options.signal, body: JSON.parse(options.body) })
        return calls.length === 1 ? rejectedGeneration() : completion(sample)
    })
    const report = await analyze(input)
    assert.equal(calls.length, 2)
    const [first, retry] = calls
    assert.equal(first.body.response_format.json_schema.strict, true)
    assert.equal(first.url, retry.url)
    assert.equal(first.signal, retry.signal)
    assert.equal(first.body.model, retry.body.model)
    assert.deepEqual(retry.body.response_format, { type: 'json_object' })
    assert.ok(retry.body.messages[0].content.includes(JSON.stringify(first.body.response_format.json_schema.schema)))
    assert.deepEqual(JSON.parse(retry.body.messages[1].content), input)
    assert.doesNotMatch(JSON.stringify(retry.body), /private rejected output/)
    assert.doesNotMatch(JSON.stringify(warn.mock.calls[0].arguments), /private rejected output|Node.js/)
    assert.equal(report.preparationPlan[0].day, 1)
    assert.equal(report.resume.name, sample.resume.name)
    assert.deepEqual(report.resume.sections[0].items, sample.resume.sections[0].items)
})

test('unrelated provider failures do not spend another request', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    let response
    const mock = t.mock.method(globalThis, 'fetch', async () => response)
    for (const [status, expected] of [[400, 502], [401, 502], [429, 503], [500, 502]]) {
        response = Response.json({ error: { code: 'invalid_request_error' } }, { status })
        const before = mock.mock.callCount()
        await assert.rejects(analyze({}), { status: expected })
        assert.equal(mock.mock.callCount(), before + 1)
    }
})

test('retry stops after two attempts and rejects malformed, truncated or invalid reports', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    t.mock.method(console, 'warn', () => {})
    const responses = [
        rejectedGeneration(),
        Response.json({ choices: [{ message: { content: '{' } }] }),
        Response.json({ choices: [{ finish_reason: 'length', message: { content: JSON.stringify(sample) } }] }),
        completion({ ...sample, technicalQuestions: [] }),
        completion({ ...sample, matchScore: 101 })
    ]
    let calls = 0
    t.mock.method(globalThis, 'fetch', async () => {
        calls++
        return calls % 2 === 1 ? rejectedGeneration() : responses.shift()
    })
    for (let i = 1; i <= 5; i++) {
        await assert.rejects(analyze({}), { status: 502 })
        assert.equal(calls, 2 * i)
    }
})

test('invalid provider output, throttling and timeouts produce actionable failures', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const mock = t.mock.method(globalThis, 'fetch', async () => completion({ ...sample, matchScore: 101 }))
    await assert.rejects(analyze({}), { status: 502 })
    mock.mock.mockImplementation(async () => new Response(null, { status: 429 }))
    await assert.rejects(analyze({}), { status: 503 })
    mock.mock.mockImplementation(async () => { throw new DOMException('timeout', 'TimeoutError') })
    await assert.rejects(analyze({}), { status: 504 })
})

function structuredResume() {
    return {
        ...sample.resume,
        contact: 'test@example.com | +1 202 555 0100 | github.com/example',
        headline: 'Software Engineering Intern',
        sections: [
            { heading: 'Education', label: 'Example College', location: 'Ohio', detail: 'BS in Computer Science', date: 'Expected 2028', items: [] },
            { heading: 'Technical Skills', items: ['Languages: Java, JavaScript', 'Tools: Git'] },
            { heading: 'Projects', label: 'Planner', detail: 'Node.js, Express', url: 'https://github.com/example/planner', items: ['Built a scheduling API.'] },
            { heading: 'Projects', label: 'Catalog', detail: 'React', items: ['Built a search interface.'] },
            { heading: 'Achievements', items: ['Won the campus coding contest.'] }
        ]
    }
}

test('letter template groups entries, embeds links and retains selectable text', async () => {
    const { getDocumentProxy, extractLinks, extractText } = await import('unpdf')
    const bytes = await render({ ...sample, resume: structuredResume() })
    const document = await getDocumentProxy(new Uint8Array(bytes))
    try {
        assert.equal(document.numPages, 1)
        assert.deepEqual((await document.getPage(1)).view, [0, 0, 612, 792])
        const { text } = await extractText(document, { mergePages: true })
        assert.equal(text.match(/PROJECTS/g)?.length, 1)
        for (const value of ['Example College', 'Expected 2028', 'Planner', 'Catalog', 'JavaScript', 'coding contest']) {
            assert.ok(text.includes(value), value)
        }
        const { links } = await extractLinks(document)
        assert.deepEqual(links.flat().sort(), [
            'https://github.com/example', 'https://github.com/example/planner',
            'mailto:test@example.com', 'tel:+12025550100'
        ].sort())
    } finally {
        await document.loadingTask.destroy()
    }
    const extracted = await extract({ originalname: 'template.pdf', buffer: bytes })
    assert.ok(extracted.includes('https://github.com/example/planner'))
})

test('long reports continue onto a new page and keep the final item', async () => {
    const { extractText, extractLinks } = await import('unpdf')
    const resume = structuredResume()
    resume.name = 'Łukasz Example'
    resume.contact = ''
    resume.sections[2].label = 'Long project title '.repeat(8)
    resume.sections[2].url = 'javascript:alert(1)'
    resume.sections[2].items = Array.from({ length: 10 }, (_, i) => 'Entry ' + i + ' ' + 'Technical work. '.repeat(30))
    const bytes = await render({ ...sample, resume })
    const { text, totalPages } = await extractText(new Uint8Array(bytes), { mergePages: true })
    assert.ok(totalPages > 1)
    assert.ok(text.includes('Łukasz Example'))
    assert.ok(text.includes('Entry 9'))
    assert.ok(text.endsWith('coding contest.'))
    assert.deepEqual((await extractLinks(new Uint8Array(bytes))).links.flat(), [])
})

test('only source repositories survive generation, including after JSON retry', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const resume = structuredResume()
    resume.sections[3].url = 'https://github.com/example/invented'
    const mock = t.mock.method(globalThis, 'fetch', async () => completion({ ...sample, resume }))
    mock.mock.mockImplementationOnce(async () => rejectedGeneration())
    const report = await analyze({ profile: 'Project https://github.com/example/planner', jobDescription: 'SDE' })
    assert.equal(report.resume.sections[2].url, 'https://github.com/example/planner')
    assert.equal(report.resume.sections[3].url, '')
    assert.equal(report.resume.sections[0].date, 'Expected 2028')
})

test('provider rejection followed by differently formatted JSON returns a validated report', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const response = {
        ...sample,
        matchScore: '72%',
        skillGaps: [{ skill: 'Docker', severity: 'Medium ' }],
        preparationPlan: [{ focus: 'Express', tasks: 'Test an endpoint' }],
        resume: {
            summary: sample.resume.summary, headline: null, name: null,
            contact: ['test@example.com', 'github.com/example'],
            sections: [
                { heading: 'Education', label: 'Example College', date: 2028, location: null },
                { heading: 'Experience', label: '', detail: '', items: [] },
                { heading: 'Projects', detail: ['Node.js', 'Express'], items: ['Built an API.', ''] }
            ]
        }
    }
    const mock = t.mock.method(globalThis, 'fetch', async () => completion({ interviewReport: response }))
    mock.mock.mockImplementationOnce(async () => rejectedGeneration())
    const report = await analyze({ profile: 'Test' })
    assert.equal(mock.mock.callCount(), 2)
    assert.equal(report.matchScore, 72)
    assert.equal(report.skillGaps[0].severity, 'medium')
    assert.deepEqual(report.preparationPlan[0].tasks, ['Test an endpoint'])
    assert.equal(report.resume.name, '')
    assert.equal(report.resume.contact, 'test@example.com | github.com/example')
    assert.equal(report.resume.sections.length, 2)
    assert.equal(report.resume.sections[0].date, '2028')
    assert.deepEqual(report.resume.sections[0].items, [])
    assert.deepEqual(report.resume.sections[1].items, ['Built an API.'])
    assert.equal(report.resume.sections[1].detail, 'Node.js, Express')
    const pdf = await render(report)
    assert.match(await extract({ originalname: 'cv.pdf', buffer: pdf }), /Example College/)
})

test('local validation retries once with field paths and no generated values', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const logs = t.mock.method(console, 'warn', () => {})
    const mock = t.mock.method(globalThis, 'fetch', async () => completion(sample))
    mock.mock.mockImplementationOnce(async () => completion({
        ...sample, technicalQuestions: [{ question: 'Private content', intention: 'Test', answer: ' ' }]
    }))
    const report = await analyze({ profile: 'Original input' })
    assert.equal(report.matchScore, 72)
    assert.equal(mock.mock.callCount(), 2)
    const first = mock.mock.calls[0].arguments[1]
    const second = mock.mock.calls[1].arguments[1]
    assert.equal(first.signal, second.signal)
    const retry = JSON.parse(second.body)
    assert.match(retry.messages[0].content, /technicalQuestions\.0\.answer \(too_small\)/)
    assert.doesNotMatch(second.body, /Private content/)
    assert.doesNotMatch(JSON.stringify(logs.mock.calls[0].arguments), /Private content|Original input/)
})

test('unsafe coercions and missing content still fail with private field diagnostics', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const logs = t.mock.method(console, 'warn', () => {})
    const invalid = [
        ...['101%', '72/90', true, null, ''].map(matchScore => ({ ...sample, matchScore })),
        { ...sample, resume: { ...sample.resume, sections: [{ heading: 'Empty', items: [] }] } },
        { ...sample, resume: { ...sample.resume, sections: [{ heading: 'Skills', items: [{ value: 'private' }] }] } },
        { ...sample, skillGaps: [{ skill: 'Docker', severity: 'private' }] }
    ]
    let count = 0
    t.mock.method(globalThis, 'fetch', async () => ++count % 2 ? rejectedGeneration() : completion(invalid.shift()))
    const cases = invalid.length
    for (let i = 0; i < cases; i++) {
        await assert.rejects(analyze({ profile: 'private' }), { status: 502 })
        assert.equal(count, 2 * (i + 1))
    }
    const output = JSON.stringify(logs.mock.calls.map(call => call.arguments))
    assert.match(output, /Analysis validation failed \[json_object\]/)
    assert.match(output, /skillGaps\.0\.severity \(invalid_value\)/)
    assert.doesNotMatch(output, /private|example\.com|Docker|failed_generation/)
})

test('HTTP workflow with two accounts and isolated MongoDB', {
    skip: !process.env.TEST_MONGO_URI && 'Set TEST_MONGO_URI to run the database integration test'
}, async t => {
    process.env.JWT_SECRET = randomUUID()
    process.env.GROQ_API_KEY = 'integration-test'
    const app = require('../src/app')
    const dbName = 'resumelens_test_' + randomUUID().replaceAll('-', '')
    await mongoose.connect(process.env.TEST_MONGO_URI, { dbName, serverSelectionTimeoutMS: 7000 })
    t.after(async () => {
        if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
    })
    await Promise.all(Object.values(mongoose.models).map(model => model.init()))
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => server.close())
    const base = 'http://127.0.0.1:' + server.address().port
    const http = globalThis.fetch
    let prompt
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions')
        const body = JSON.parse(options.body)
        prompt = JSON.parse(body.messages[1].content)
        if (prompt.profile === 'Invalid retry') {
            return body.response_format.type === 'json_schema' ? rejectedGeneration() : completion({ title: 'Partial' })
        }
        assert.equal(body.response_format.json_schema.strict, true)
        assert.equal(body.response_format.json_schema.schema.additionalProperties, false)
        return completion({ ...sample, resume: structuredResume() })
    })

    async function request(path, status, cookie = '', body, method = body ? 'POST' : 'GET') {
        const headers = { cookie }
        if (body && !(body instanceof FormData)) {
            headers['content-type'] = 'application/json'
            body = JSON.stringify(body)
        }
        const res = await http(base + '/api/' + path, { method, headers, body })
        assert.equal(res.status, status, method + ' ' + path)
        return res
    }
    const foreign = await http(base + '/api/auth/register', {
        method: 'POST', headers: { Origin: 'https://unrelated.example' }
    })
    assert.equal(foreign.status, 403)
    assert.equal((await http(base + '/healthz')).status, 200)
    const alice = { username: 'Alice', email: 'a@example.com', password: 'test-password' }
    const bob = { ...alice, username: 'Bob', email: 'b@example.com' }
    const cookie = res => res.headers.get('set-cookie').split(';')[0]
    const register = await request('auth/register', 201, '', alice)
    const a = cookie(register)
    assert.match(register.headers.get('set-cookie'), /HttpOnly/i)
    assert.equal((await register.json()).user.username, 'Alice')
    const me = await request('auth/get-me', 200, a)
    assert.equal('password' in (await me.json()).user, false)
    await request('auth/register', 409, '', alice)
    await request('auth/login', 400, '', { ...alice, password: 'incorrect' })
    const b = cookie(await request('auth/register', 201, '', bob))
    await request('interview/', 401)
    await request('interview/', 400, a, { jobDescription: ' ', selfDescription: 'Test' })
    await request('interview/', 400, a, { jobDescription: 'Engineer' })
    await request('interview/', 502, a, { jobDescription: 'Developer', selfDescription: 'Invalid retry' })
    assert.deepEqual((await (await request('interview/', 200, a)).json()).interviewReports, [])
    const form = new FormData()
    form.set('jobDescription', 'Backend role')
    form.set('resume', new Blob([Buffer.alloc(5242881)]), 'cv.pdf')
    await request('interview/', 413, a, form)
    // An exactly 5 MiB payload should pass the size check and reach signature validation.
    form.set('resume', new Blob([Buffer.alloc(5242880)]), 'cv.pdf')
    await request('interview/', 400, a, form)
    form.set('resume', new Blob([await docx()]), 'cv.docx')
    const created = await request('interview/', 201, a, form)
    assert.equal(prompt.profile, 'Node.js & Express')
    const { interviewReport } = await created.json()
    assert.equal(interviewReport.preparationPlan[0].day, 1)
    const id = interviewReport._id
    await request('interview/', 201, a, { jobDescription: 'Web', selfDescription: 'React' })
    assert.equal(prompt.profile, 'React')
    const list = await (await request('interview/', 200, a)).json()
    assert.equal(list.interviewReports.length, 2)
    assert.equal(list.interviewReports[1]._id, id)
    assert.equal(list.interviewReports[0].resume, undefined)
    assert.deepEqual((await (await request('interview/', 200, b)).json()).interviewReports, [])
    const detail = 'interview/report/' + id
    const download = 'interview/resume/pdf/' + id
    await request(detail, 404, b)
    await request(download, 404, b, null, 'POST')
    await request(detail, 404, b, null, 'DELETE')
    const report = (await (await request(detail, 200, a)).json()).interviewReport
    assert.equal(report.resume.name, 'Test Candidate')
    assert.equal(report.resume.sections[0].date, 'Expected 2028')
    assert.equal(report.resume.sections[2].detail, 'Node.js, Express')
    assert.equal(report.resume.sections[2].url, '')
    assert.equal(report.resume.headline, 'Software Engineering Intern')
    assert.equal(report.owner, undefined)
    assert.equal(report.jobDescription, undefined)
    const pdf = await request(download, 200, a, null, 'POST')
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-')
    await request(detail, 204, a, null, 'DELETE')
    await request(detail, 404, a)
    await request('auth/logout', 204, a, null, 'POST')
    await request('auth/get-me', 401, a)
    const session = cookie(await request('auth/login', 200, '', alice))
    await request('auth/get-me', 200, session)
})

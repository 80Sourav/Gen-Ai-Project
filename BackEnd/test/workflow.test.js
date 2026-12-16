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

test('invalid provider output, throttling and timeouts produce actionable failures', async t => {
    process.env.GROQ_API_KEY = 'unit-test'
    const mock = t.mock.method(globalThis, 'fetch', async () => completion({ ...sample, matchScore: 101 }))
    await assert.rejects(analyze({}), { status: 502 })
    mock.mock.mockImplementation(async () => new Response(null, { status: 429 }))
    await assert.rejects(analyze({}), { status: 503 })
    mock.mock.mockImplementation(async () => { throw new DOMException('timeout', 'TimeoutError') })
    await assert.rejects(analyze({}), { status: 504 })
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
        assert.equal(body.response_format.json_schema.strict, true)
        assert.equal(body.response_format.json_schema.schema.additionalProperties, false)
        prompt = JSON.parse(body.messages[1].content)
        return completion(sample)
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

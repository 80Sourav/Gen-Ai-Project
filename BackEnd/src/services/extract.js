const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads')
const RequestError = require('./errors')

async function readPdf(bytes) {
    const { getDocumentProxy, extractText, extractLinks } = await import('unpdf')
    const document = await getDocumentProxy(bytes, { isEvalSupported: false })
    try {
        if (document.numPages > 15) throw new Error('Page limit')
        const { text } = await extractText(document, { mergePages: true })
        // "GitHub" labels often carry the actual repository only in an annotation.
        const { repository } = require('./resumeLinks')
        const annotations = await extractLinks(document).catch(() => ({ links: [] }))
        const urls = annotations.links.flat().map(repository).filter(Boolean)
        const missing = [...new Set(urls)].filter(url => !text.includes(url)).slice(0, 12)
        return missing.length ? text + '\nRepository links: ' + missing.join(' ') : text
    } finally {
        await document.loadingTask.destroy()
    }
}

async function readDocx(bytes) {
    const { fromBufferPromise } = require('yauzl')
    const { SaxesParser } = require('saxes')
    const zip = await fromBufferPromise(Buffer.from(bytes))
    if (zip.entryCount > 1000) throw new Error('Entry limit')
    // Only decompress the main document. Ignore embedded objects and external links.
    for await (const entry of zip.eachEntry()) {
        if (entry.fileName !== 'word/document.xml') continue
        if (entry.uncompressedSize > 2 * 1024 * 1024) throw new Error('Document limit')
        const parser = new SaxesParser({ xmlns: true })
        let inText = false
        let text = ''
        parser.on('doctype', () => { throw new Error('Unsupported document') })
        parser.on('opentag', ({ local }) => {
            if (local === 't') inText = true
            if (['tab', 'br', 'p'].includes(local)) text += ' '
        })
        parser.on('text', value => { if (inText) text += value })
        parser.on('closetag', ({ local }) => { if (local === 't') inText = false })
        const stream = await zip.openReadStreamPromise(entry)
        stream.setEncoding('utf8')
        for await (const chunk of stream) parser.write(chunk)
        parser.close()
        return text
    }
    throw new Error('Missing document')
}

if (!isMainThread) {
    const { pdf, bytes } = workerData
    const read = pdf ? readPdf : readDocx
    read(bytes).then(text => parentPort.postMessage(text.trim())).catch(() => parentPort.postMessage(''))
}

// Bound parsing time even for a corrupt document that blocks the parser.
module.exports = async function extract(file) {
    const pdf = /\.pdf$/i.test(file.originalname)
    const docx = /\.docx$/i.test(file.originalname)
    const startsWith = value => file.buffer.subarray(0, value.length).toString('latin1') === value
    if (!(pdf && startsWith('%PDF-')) && !(docx && startsWith('PK\x03\x04'))) {
        throw new RequestError(400, 'Choose a valid PDF or DOCX file.')
    }
    const text = await new Promise(resolve => {
        const worker = new Worker(__filename, {
            workerData: { pdf, bytes: file.buffer },
            resourceLimits: { maxOldGenerationSizeMb: 96 }
        })
        const timer = setTimeout(() => worker.terminate(), 10000)
        worker.once('message', value => {
            resolve(value)
            worker.terminate()
        })
        worker.once('error', () => resolve(''))
        worker.once('exit', () => {
            clearTimeout(timer)
            resolve('')
        })
    })
    if (!text) throw new RequestError(422, 'Use an unlocked, text-based résumé of up to 15 pages or write a summary.')
    if (text.length > 20000) throw new RequestError(422, 'Shorten your résumé to 20,000 characters or less.')
    return text
}

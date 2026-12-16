const PDFDocument = require('pdfkit')
const { contactLink, repository } = require('./resumeLinks')

// US Letter, in points. The first column holds section names, the second holds
// entries, and wrapped bullets start under the first character of the text.
const LEFT = 32
const RIGHT = 580
const ENTRY = 42
const BULLET = 63
const BOTTOM = 756
const fonts = {
    regular: require.resolve('@fontsource/tinos/files/tinos-latin-400-normal.woff'),
    bold: require.resolve('@fontsource/tinos/files/tinos-latin-700-normal.woff'),
    italic: require.resolve('@fontsource/tinos/files/tinos-latin-400-italic.woff')
}
const clean = text => (text || '').replace(/\s+/g, ' ').trim()

function layout(pdf, { title, resume }) {
    const rows = []

    function run(value, style = 'regular', size = 11, url = '') {
        const text = clean(value)
        // Retain names outside the embedded Latin font's character set.
        const font = /[^\x20-\x7e\u00a0-\u00ff\u2010-\u2026]/u.test(text) ? style : fonts[style]
        const width = pdf.font(font).fontSize(size).widthOfString(text)
        return { text, font, size, width, url }
    }

    function row(parts, advance, keep = false, rule = false) {
        rows.push({ parts, advance, keep, rule })
    }

    // Break long words as well as ordinary prose, without dropping any text.
    function wrap(text, width, style, size) {
        const lines = []
        let current = ''
        for (const word of clean(text).split(' ')) {
            const next = current ? current + ' ' + word : word
            if (run(next, style, size).width <= width) {
                current = next
                continue
            }
            if (current) lines.push(current)
            current = word
            if (run(word, style, size).width <= width) continue
            current = ''
            let used = 0
            for (const char of word) {
                const charWidth = run(char, style, size).width
                if (used + charWidth > width) {
                    lines.push(current)
                    current = ''
                    used = 0
                }
                current += char
                used += charWidth
            }
        }
        if (current) lines.push(current)
        return lines.map(line => run(line, style, size))
    }

    function centered(text, style, size, advance) {
        for (const part of wrap(text, RIGHT - LEFT, style, size)) {
            row([{ ...part, x: (612 - part.width) / 2 }], advance)
            advance = size * 1.2
        }
    }

    function contacts(value) {
        let parts = []
        let width = 0
        function flush() {
            if (!parts.length) return
            const offset = (612 - width) / 2
            row(parts.map(part => ({ ...part, x: part.x + offset })), 19.4)
            parts = []
            width = 0
        }
        for (const text of (value || '').split(/[|\n•]/).map(clean).filter(Boolean)) {
            for (const part of wrap(text, RIGHT - LEFT, 'regular', 10.5)) {
                if (width + part.width + 19 > RIGHT - LEFT) flush()
                if (parts.length) {
                    parts.push({ ...run('|'), x: width + 8 })
                    width += 19
                }
                parts.push({ ...part, url: contactLink(text), x: width })
                width += part.width
            }
        }
        flush()
    }

    function sectionHeading(text) {
        const parts = []
        let x = LEFT
        for (const word of clean(text).toUpperCase().split(' ')) {
            for (const part of [run(word[0], 'bold', 13), run(word.slice(1), 'bold', 10.4)]) {
                if (!part.text) continue
                parts.push({ ...part, x })
                x += part.width
            }
            x += 3.2
        }
        if (x <= RIGHT + 4) return row(parts, 23.6, true, true)
        const lines = wrap(text.toUpperCase(), RIGHT - LEFT, 'bold', 11)
        lines.forEach((part, i) => row([{ ...part, x: LEFT }], i ? 14 : 23.6, true, i === lines.length - 1))
    }

    // A right-aligned date, location or repository must never cover the label.
    function pair(text, style, right, advance, size = 11) {
        const reserve = right?.text && right.width < 200 ? right.width + 12 : 0
        const lines = wrap(text, RIGHT - ENTRY - reserve, style, size)
        if (!lines.length && reserve) lines.push(run(''))
        lines.forEach((part, i) => {
            const parts = [{ ...part, x: ENTRY }]
            if (i === 0 && reserve) parts.push({ ...right, x: RIGHT - right.width })
            row(parts, i ? 15 : advance, true)
        })
        if (right?.text && !reserve) {
            for (const part of wrap(right.text, RIGHT - ENTRY, 'italic', 11)) {
                row([{ ...part, x: RIGHT - part.width }], lines.length ? 15 : advance, true)
            }
        }
    }

    function entryHeader(section, advance) {
        const { label, detail, location, date } = section
        const url = repository(section.url)
        const link = url && run('GitHub', 'regular', 10.5, url)
        const first = run(label, 'bold', 11.5)
        const stack = run(detail, 'italic', 10.5)
        const project = /project/i.test(section.heading)
        const inline = project && label && detail && !location && !date &&
            first.width + stack.width + 14 + (link ? link.width + 12 : 0) <= RIGHT - ENTRY
        if (inline) {
            const parts = [
                { ...first, x: ENTRY },
                { ...run('|'), x: ENTRY + first.width + 5 },
                { ...stack, x: ENTRY + first.width + 14 }
            ]
            if (link) parts.push({ ...link, x: RIGHT - link.width })
            row(parts, advance, true)
            return
        }
        if (label || location || link) pair(label, 'bold', link || run(location), advance, 11.5)
        if (link && location) pair(location, 'regular', null, 15)
        if (detail || date) pair(detail, 'italic', run(date, 'italic'), label || location || link ? 15 : advance)
    }

    function item(text, skills, advance) {
        const value = clean(text).replace(/^[•●▪-]\s+/, '')
        const match = skills && value.match(/^([^:]{1,45}):\s*(.+)$/)
        const label = match && run(match[1], 'bold')
        const x = skills ? ENTRY + (label ? label.width + 6 : 0) : BULLET
        const lines = wrap(match ? match[2] : value, RIGHT - x, 'regular', 11)
        lines.forEach((part, i) => {
            const parts = [{ ...part, x }]
            if (!i && label) parts.unshift({ ...label, x: ENTRY })
            if (!i && !skills) parts.unshift({ ...run('•'), x: 52 })
            row(parts, i ? 15 : advance)
        })
    }

    centered(resume.name || title, 'bold', 26, 48.6)
    contacts(resume.contact)
    centered(resume.headline, 'bold', 11.5, 19)
    centered(resume.summary, 'italic', 10.5, 16)

    let previous = ''
    for (const section of resume.sections) {
        const heading = clean(section.heading).toLowerCase()
        const skills = /\bskills?\b/.test(heading)
        const newGroup = heading !== previous
        if (newGroup) sectionHeading(heading)
        previous = heading
        const before = rows.length
        entryHeader(section, newGroup ? (/education/i.test(heading) ? 22 : 23) : 21)
        const hasHeader = rows.length > before
        if (hasHeader && !section.items.length) rows.at(-1).keep = false
        section.items.forEach((value, i) => {
            const first = !i && !hasHeader && newGroup
            item(value, skills, first ? 20 : skills ? 15 : 17)
        })
    }
    return rows
}

module.exports = function renderResume(report) {
    const pdf = new PDFDocument({ size: 'LETTER', margin: 0, info: { Title: report.title } })
    pdf.registerFont('regular', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSerif.ttf'))
    pdf.registerFont('bold', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSerif-Bold.ttf'))
    pdf.registerFont('italic', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSerif-Italic.ttf'))
    const parts = []
    const result = new Promise((resolve, reject) => {
        pdf.on('data', part => parts.push(part))
        pdf.once('error', reject)
        pdf.once('end', () => resolve(Buffer.concat(parts)))
    })

    const rows = layout(pdf, report)
    // Tighten leading slightly for near misses. Longer documents flow onto
    // additional pages at full size, keeping titles with their first line.
    const height = rows.reduce((sum, row) => sum + row.advance, 0)
    const ratio = BOTTOM / height
    const scale = ratio < 0.91 ? 1 : Math.min(1, ratio)
    let y = 0
    rows.forEach(({ parts, advance, keep, rule }, index) => {
        let required = advance
        if (keep) {
            for (let i = index + 1; i < rows.length && rows[i - 1].keep; i++) required += rows[i].advance
        }
        if (y && y + required * scale > BOTTOM + 0.01) {
            pdf.addPage()
            y = 42
        } else {
            y += advance * scale
        }
        for (const { text, font, size, x, url, width } of parts) {
            if (!text) continue
            pdf.font(font).fontSize(size).text(text, x, y, { lineBreak: false, baseline: 'alphabetic' })
            if (url) {
                pdf.link(x, y - size, width, size + 3, url)
                pdf.lineWidth(0.45).moveTo(x, y + 1.3).lineTo(x + width, y + 1.3).stroke()
            }
        }
        if (rule) pdf.lineWidth(0.55).moveTo(LEFT, y + 4.6).lineTo(RIGHT, y + 4.6).stroke()
    })
    pdf.end()
    return result
}

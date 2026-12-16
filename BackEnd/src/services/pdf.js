const PDFDocument = require('pdfkit')

module.exports = function renderResume({ title, resume }) {
    const pdf = new PDFDocument({ size: 'A4', margin: 52, info: { Title: title } })
    pdf.registerFont('regular', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'))
    pdf.registerFont('bold', require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'))
    const parts = []
    const result = new Promise((resolve, reject) => {
        pdf.on('data', part => parts.push(part))
        pdf.once('error', reject)
        pdf.once('end', () => resolve(Buffer.concat(parts)))
    })
    const paragraph = text => pdf.font('regular').fontSize(10.5).fillColor('#173337').text(text, { lineGap: 3 })
    function heading(text) {
        if (pdf.y > pdf.page.height - 112) pdf.addPage()
        pdf.moveDown(0.9).font('bold').fontSize(12).fillColor('#136756').text(text).moveDown(0.3)
    }
    pdf.font('bold').fontSize(21).fillColor('#102329').text(resume.name || title)
    if (resume.contact) paragraph(resume.contact)
    heading('Profile')
    paragraph(resume.summary)
    for (const section of resume.sections) {
        heading(section.heading)
        for (const item of section.items) {
            paragraph('•  ' + item)
            pdf.moveDown(0.22)
        }
    }
    pdf.end()
    return result
}

// These conversions only change representation. The normal report schema still
// checks every required field, enum, score range and length after normalization.
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const blank = value => value == null || (typeof value === 'string' && !value.trim())

function textList(value) {
    if (blank(value)) return []
    if (typeof value === 'string') return [value]
    if (Array.isArray(value)) return value.filter(item => !blank(item))
    return value
}

function joined(value, separator) {
    if (Array.isArray(value) && value.every(item => typeof item === 'string')) {
        return value.map(s => s.trim()).filter(Boolean).join(separator)
    }
    return value ?? ''
}

function normalizeSection(section) {
    if (!record(section)) return section
    const { heading, label, detail, location, date, url, items } = section
    return {
        heading,
        label: label ?? '',
        detail: joined(detail, ', '),
        location: location ?? '',
        date: Number.isInteger(date) && date >= 1000 && date <= 9999 ? String(date) : date ?? '',
        url: url ?? '',
        items: textList(items)
    }
}

// Some models emit an empty block for a school or job the applicant never
// mentioned. Skip only true placeholders. The schema requires a real section.
function emptySection(section) {
    if (!record(section)) return false
    return Object.entries(section).every(([key, value]) =>
        key === 'heading' || blank(value) || (key === 'items' && Array.isArray(value) && value.every(blank)))
}

function normalizeReport(raw) {
    if (!record(raw)) return raw
    const report = { ...(Object.keys(raw).length === 1 && record(raw.interviewReport) ? raw.interviewReport : raw) }
    if (typeof report.matchScore === 'string') {
        const match = report.matchScore.trim().match(/^(\d{1,3})(?:\.0+)?\s*%?$/)
        if (match) report.matchScore = Number(match[1])
    }
    report.suggestions = textList(report.suggestions)
    if (Array.isArray(report.skillGaps)) {
        report.skillGaps = report.skillGaps.map(gap => typeof gap?.severity === 'string'
            ? { ...gap, severity: gap.severity.trim().toLowerCase() } : gap)
    }
    if (Array.isArray(report.preparationPlan)) {
        report.preparationPlan = report.preparationPlan.map(day => record(day)
            ? { ...day, tasks: textList(day.tasks) } : day)
    }
    const resume = report.resume
    if (record(resume)) {
        report.resume = {
            ...resume,
            name: resume.name ?? '',
            contact: joined(resume.contact, ' | '),
            headline: resume.headline ?? '',
            sections: Array.isArray(resume.sections)
                ? resume.sections.filter(section => !emptySection(section)).map(normalizeSection)
                : resume.sections
        }
    }
    return report
}

module.exports = normalizeReport

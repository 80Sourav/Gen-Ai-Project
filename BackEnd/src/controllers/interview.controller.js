const { z } = require('zod')
const Report = require('../models/report.model')
const extract = require('../services/extract')
const { analyze } = require('../services/analysis')
const renderResume = require('../services/pdf')
const RequestError = require('../services/errors')

const input = z.object({
    jobDescription: z.string().trim().min(1).max(5000),
    selfDescription: z.string().trim().max(10000).optional()
}).strict()

exports.create = async (req, res) => {
    const result = input.safeParse(req.body)
    if (!result.success || (!result.data.selfDescription && !req.file)) {
        throw new RequestError(400, 'Provide a job description and a résumé or written summary.')
    }
    const { jobDescription, selfDescription } = result.data
    const profile = [req.file && await extract(req.file), selfDescription].filter(Boolean).join('\n')
    const report = await analyze({ jobDescription, profile })
    const saved = await Report.create({ ...report, owner: req.user._id })
    res.status(201).json({ interviewReport: { ...report, _id: saved._id, createdAt: saved.createdAt } })
}

exports.list = async (req, res) => {
    const interviewReports = await Report.find({ owner: req.user._id })
        .select('title matchScore createdAt').sort({ createdAt: -1 }).lean()
    res.json({ interviewReports })
}

function owned(req) {
    const id = req.params.id
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new RequestError(404, 'Plan not found.')
    return { _id: id, owner: req.user._id }
}

async function find(req) {
    const report = await Report.findOne(owned(req)).lean()
    if (!report) throw new RequestError(404, 'Plan not found.')
    return report
}

exports.detail = async (req, res) => res.json({ interviewReport: await find(req) })

exports.download = async (req, res) => {
    const report = await find(req)
    const pdf = await renderResume(report)
    res.attachment('resume-' + report._id + '.pdf').type('application/pdf').send(pdf)
}

exports.remove = async (req, res) => {
    const result = await Report.deleteOne(owned(req))
    if (!result.deletedCount) throw new RequestError(404, 'Plan not found.')
    res.sendStatus(204)
}

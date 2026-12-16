const mongoose = require('mongoose')

// Only validated, generated data is stored. Original uploads and job descriptions are discarded.
const reportSchema = new mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true, select: false },
    title: { type: String, required: true },
    matchScore: { type: Number, min: 0, max: 100, required: true },
    rationale: String,
    suggestions: [String],
    skillGaps: [{ _id: false, skill: String, severity: String }],
    technicalQuestions: [{ _id: false, question: String, intention: String, answer: String }],
    behavioralQuestions: [{ _id: false, question: String, intention: String, answer: String }],
    preparationPlan: [{ _id: false, day: Number, focus: String, tasks: [String] }],
    resume: {
        name: String,
        contact: String,
        headline: String,
        summary: String,
        sections: [{
            _id: false, heading: String, label: String, detail: String,
            location: String, date: String, url: String, items: [String]
        }]
    }
}, { timestamps: true, versionKey: false })

reportSchema.index({ owner: 1, createdAt: -1 })
module.exports = mongoose.model('InterviewReport', reportSchema)

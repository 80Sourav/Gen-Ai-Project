import api from "../../../api"

export async function generateInterviewReport({ jobDescription, selfDescription, resumeFile }) {
    const form = new FormData()
    form.append("jobDescription", jobDescription)
    if (selfDescription) form.append("selfDescription", selfDescription)
    if (resumeFile) form.append("resume", resumeFile)
    return (await api.post("/api/interview/", form)).data
}

export async function getInterviewReportById(id) {
    return (await api.get('/api/interview/report/' + encodeURIComponent(id))).data
}

export async function getAllInterviewReports() {
    return (await api.get("/api/interview/")).data
}

export async function generateResumePdf({ interviewReportId }) {
    const response = await api.post('/api/interview/resume/pdf/' + encodeURIComponent(interviewReportId),
        null, { responseType: "blob" })
    return response.data
}

export async function deleteReport(id) {
    await api.delete('/api/interview/report/' + encodeURIComponent(id))
}

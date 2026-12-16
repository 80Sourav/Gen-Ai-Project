import { useContext, useEffect, useState } from "react"
import { useParams, useSearchParams } from "react-router"
import { InterviewContext } from "../interview.context"
import {
    getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf
} from "../services/interview.api"

export const useInterview = () => {
    const { report, setReport, reports, setReports } = useContext(InterviewContext)
    const { interviewId } = useParams()
    const [params] = useSearchParams()
    const viewingPlans = !interviewId && params.get("view") === "plans"
    const [error, setError] = useState("")
    const [loading, setLoading] = useState(false)

    // Fetch only the requested view. A newly created plan is already in context.
    useEffect(() => {
        let active = true

        async function load() {
            setError("")
            if (!viewingPlans && (!interviewId || report?._id === interviewId)) {
                setLoading(false)
                return
            }

            setLoading(true)
            try {
                if (viewingPlans) {
                    const data = await getAllInterviewReports()
                    if (!Array.isArray(data.interviewReports)) throw new Error("Missing plan history.")
                    if (active) setReports(data.interviewReports)
                } else {
                    const data = await getInterviewReportById(interviewId)
                    if (data.interviewReport?._id !== interviewId) throw new Error("Missing interview plan.")
                    if (active) setReport(data.interviewReport)
                }
            } catch {
                if (active) setError(viewingPlans
                    ? "Your saved plans are unavailable right now. Please try again later."
                    : "Unable to open this plan. It may be unavailable or no longer exist.")
            } finally {
                if (active) setLoading(false)
            }
        }

        load()
        return () => { active = false }
    }, [interviewId, viewingPlans, report?._id, setReport, setReports])

    async function generateReport(details) {
        const { interviewReport } = await generateInterviewReport(details)
        if (!interviewReport?._id) throw new Error("Missing interview plan.")
        // Some responses only contain the ID. Let the detail view fetch those plans.
        setReport(interviewReport.technicalQuestions ? interviewReport : null)
        setReports(null)
        return interviewReport
    }

    async function getResumePdf(interviewReportId) {
        const pdf = await generateResumePdf({ interviewReportId })
        const url = URL.createObjectURL(pdf)
        const link = document.createElement("a")
        link.href = url
        link.download = `resume_${interviewReportId}.pdf`
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
    }

    return { loading, error, report, reports, viewingPlans, generateReport, getResumePdf }
}

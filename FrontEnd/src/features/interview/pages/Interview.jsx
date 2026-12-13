import { useState } from "react"
import { Link, useParams } from "react-router"
import { useInterview } from "../hooks/useInterview"
import "../style/interview.scss"

const sections = [
    { key: "technicalQuestions", label: "Technical" },
    { key: "behavioralQuestions", label: "Behavioural" },
    { key: "preparationPlan", label: "Study plan" }
]

function Questions({ items }) {
    if (!items.length) return <p>No questions are available for this section.</p>

    return items.map((item, index) => (
        <article key={item._id || index}>
            <h2>{item.question}</h2>
            {(item.intention || item.answer) && (
                <details>
                    <summary className="text-action">
                        <span>Show guidance</span><span>Hide guidance</span>
                    </summary>
                    {item.intention && <p><strong>What the interviewer is looking for</strong>{item.intention}</p>}
                    {item.answer && <p><strong>Sample answer</strong>{item.answer}</p>}
                </details>
            )}
        </article>
    ))
}

function StudyPlan({ days }) {
    if (!days.length) return <p>No study plan is available yet.</p>

    return days.map(day => (
        <article key={day.day}>
            <h2>Day {day.day} · {day.focus}</h2>
            <ul>{day.tasks?.map((task, index) => <li key={index}>{task}</li>)}</ul>
        </article>
    ))
}

export default function Interview() {
    const { interviewId } = useParams()
    const { report, loading, error, getResumePdf } = useInterview()
    const [section, setSection] = useState("technicalQuestions")
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState("")

    async function download() {
        setDownloading(true)
        setDownloadError("")
        try {
            await getResumePdf(interviewId)
        } catch {
            setDownloadError("We couldn't download your résumé. Please try again later.")
        } finally {
            setDownloading(false)
        }
    }

    if (error) return <p role="alert">{error} <Link to="/?view=plans">Back to my plans</Link></p>
    if (loading || report?._id !== interviewId) return <p role="status">Loading your interview plan…</p>

    return (
        <section className="interview">
            <header className="page-heading">
                <p className="eyebrow">Interview plan</p>
                <h1>{report.title || "Interview preparation"}</h1>
                {report.matchScore != null && <p>Role match <strong>{report.matchScore}%</strong></p>}
                {report.skillGaps?.length > 0 && (
                    <p>Skills to practise · {report.skillGaps.map(gap =>
                        gap.severity ? `${gap.skill} (${gap.severity} priority)` : gap.skill
                    ).join(", ")}</p>
                )}
            </header>
            <div className="section-switch" role="group" aria-label="Interview plan sections">
                {sections.map(({ key, label }) => (
                    <button key={key} type="button" aria-pressed={section === key} onClick={() => setSection(key)}>
                        {label}
                    </button>
                ))}
            </div>
            <div className="plan-content">
                {section === "preparationPlan"
                    ? <StudyPlan days={report.preparationPlan ?? []} />
                    : <Questions key={section} items={report[section] ?? []} />}
            </div>
            {downloadError && <p role="alert">{downloadError}</p>}
            <button type="button" className="button" disabled={downloading} onClick={download}>
                {downloading ? "Preparing PDF…" : "Download résumé"}
            </button>
        </section>
    )
}

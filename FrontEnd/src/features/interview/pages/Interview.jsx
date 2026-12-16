import { useState } from "react"
import { Link, useParams, useNavigate } from "react-router"
import { deleteReport } from "../services/interview.api"
import { useInterview } from "../hooks/useInterview"
import "../style/interview.scss"

const sections = [
    { key: "review", label: "Feedback" },
    { key: "technicalQuestions", label: "Technical" },
    { key: "behavioralQuestions", label: "Behavioural" },
    { key: "preparationPlan", label: "Study plan" },
    { key: "resume", label: "Résumé" }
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

function Review({ report }) {
    return (
        <>
            <article>
                <h2>How your experience matches</h2>
                <p>{report.rationale}</p>
            </article>
            <article>
                <h2>Ways to strengthen your résumé</h2>
                <ul>{report.suggestions.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </article>
            <article>
                <h2>Skills to practise</h2>
                {report.skillGaps.length ? <ul>{report.skillGaps.map((gap, index) =>
                    <li key={index}>{gap.skill} · {gap.severity} priority</li>
                )}</ul> : <p>No specific skill gaps were identified.</p>}
            </article>
        </>
    )
}

function ResumeEntry({ entry }) {
    const { heading, label, detail, date, location, url, items } = entry
    const project = /project/i.test(heading)
    const skills = /\bskills?\b/i.test(heading)
    const repository = /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/i.test(url || '')
    return (
        <section className="resume-entry">
            {(label || location || repository || (project && detail)) && (
                <div className="resume-line">
                    <span>
                        <strong>{label}</strong>
                        {project && detail && <em>{label && " | "}{detail}</em>}
                    </span>
                    {location && <span>{location}</span>}
                    {repository && <a target="_blank" rel="noreferrer" href={url}>GitHub</a>}
                </div>
            )}
            {((detail && !project) || date) && (
                <div className="resume-line">
                    <em>{!project && detail}</em><em>{date}</em>
                </div>
            )}
            {skills ? items.map((value, i) => {
                const split = value.indexOf(":")
                return split > 0
                    ? <p key={i}><strong>{value.slice(0, split)}</strong> {value.slice(split + 1).trim()}</p>
                    : <p key={i}>{value}</p>
            }) : items.length > 0 && (
                <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
            )}
        </section>
    )
}

function Resume({ resume, title }) {
    return (
        <>
            <p className="notice">Check the AI draft for missing details or inaccurate claims before using it.</p>
            <article className="draft">
                <header>
                    <h2>{resume.name || title}</h2>
                    {resume.contact && <p>{resume.contact}</p>}
                    {resume.headline && <strong>{resume.headline}</strong>}
                    <em>{resume.summary}</em>
                </header>
                {resume.sections.map((entry, index, entries) => (
                    <div key={index}>
                        {entries[index - 1]?.heading.toLowerCase() !== entry.heading.toLowerCase() &&
                            <h3>{entry.heading}</h3>}
                        <ResumeEntry entry={entry} />
                    </div>
                ))}
            </article>
        </>
    )
}

export default function Interview() {
    const { interviewId } = useParams()
    const { report, loading, error, getResumePdf } = useInterview()
    const [section, setSection] = useState("review")
    const [downloading, setDownloading] = useState(false)
    const [actionError, setActionError] = useState("")

    const [deleting, setDeleting] = useState(false)
    const navigate = useNavigate()

    async function remove() {
        if (!window.confirm("Delete this plan and its résumé draft permanently?")) return
        setDeleting(true)
        setActionError("")
        try {
            await deleteReport(interviewId)
            navigate("/?view=plans", { replace: true })
        } catch {
            setActionError("Could not delete your plan. Please try again.")
            setDeleting(false)
        }
    }

    async function download() {
        setDownloading(true)
        setActionError("")
        try {
            await getResumePdf(interviewId)
        } catch {
            setActionError("We couldn't download your résumé. Please try again later.")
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
                <p>Estimated role match <strong>{report.matchScore}%</strong></p>
            </header>
            <div className="section-switch" role="group" aria-label="Interview plan sections">
                {sections.map(({ key, label }) => (
                    <button key={key} type="button" aria-pressed={section === key} onClick={() => setSection(key)}>
                        {label}
                    </button>
                ))}
            </div>
            <div className="plan-content">
                {section === "review" && <Review report={report} />}
                {section === "resume" && <Resume resume={report.resume} title={report.title} />}
                {section === "preparationPlan" && <StudyPlan days={report.preparationPlan} />}
                {["technicalQuestions", "behavioralQuestions"].includes(section) &&
                    <Questions key={section} items={report[section]} />}
            </div>
            {actionError && <p role="alert">{actionError}</p>}
            <div className="plan-actions">
                <button type="button" className="button" disabled={downloading || deleting} onClick={download}>
                    {downloading ? "Preparing PDF…" : "Download résumé"}
                </button>
                <button type="button" className="text-action" disabled={downloading || deleting} onClick={remove}>
                    {deleting ? "Deleting…" : "Delete plan"}
                </button>
            </div>
        </section>
    )
}

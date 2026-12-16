import { useState } from "react"
import { Link, useNavigate } from "react-router"
import { useInterview } from "../hooks/useInterview"
import "../style/home.scss"

const JOB_LIMIT = 5000
const MAX_FILE_SIZE = 5 * 1024 * 1024

function PlanHistory({ loading, error, reports }) {
    return (
        <section>
            <header className="page-heading">
                <h1>My plans</h1>
                <p>Revisit your interview questions and study plan.</p>
            </header>
            {error ? <p role="alert">{error}</p> : loading || !reports ? (
                <p role="status">Loading your plans…</p>
            ) : reports.length === 0 ? (
                <p>You have no saved plans yet. <Link to="/">Create your first plan</Link></p>
            ) : (
                <ul className="plan-history">
                    {reports.map(plan => (
                        <li key={plan._id}>
                            <Link to={`/interview/${plan._id}`}>
                                <span>
                                    <strong>{plan.title || "Interview plan"}</strong>
                                    {plan.createdAt && <time dateTime={plan.createdAt}>
                                        {new Date(plan.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                                    </time>}
                                </span>
                                {plan.matchScore != null && <span>{plan.matchScore}% match</span>}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

export default function Home() {
    const { viewingPlans, loading, error, reports, generateReport } = useInterview()
    const [jobDescription, setJobDescription] = useState("")
    const [selfDescription, setSelfDescription] = useState("")
    const [fileMode, setFileMode] = useState(false)
    const [resumeFile, setResumeFile] = useState(null)
    const [pending, setPending] = useState(false)
    const [message, setMessage] = useState("")
    const navigate = useNavigate()

    function selectResume(files) {
        const file = files[0]
        if (!file) return
        if (files.length !== 1 || !/\.(pdf|docx)$/i.test(file.name) || file.size === 0 || file.size > MAX_FILE_SIZE) {
            setResumeFile(null)
            setMessage("Choose one non-empty PDF or DOCX file up to 5 MB.")
            return
        }
        setResumeFile(file)
        setMessage("")
    }

    async function submit(event) {
        event.preventDefault()
        if (!jobDescription.trim()) return setMessage("Enter the job description.")
        if (fileMode && !resumeFile) return setMessage("Choose a résumé or write a summary.")
        if (!fileMode && !selfDescription.trim()) return setMessage("Describe your experience or use a résumé file.")

        setPending(true)
        setMessage("")
        try {
            const plan = await generateReport({
                jobDescription: jobDescription.trim(),
                selfDescription: fileMode ? "" : selfDescription.trim(),
                resumeFile: fileMode ? resumeFile : null
            })
            navigate(`/interview/${plan._id}`)
        } catch (err) {
            setMessage(err.response?.data?.message || "We couldn't create your plan right now. Your entries are still here. Please try again later.")
        } finally {
            setPending(false)
        }
    }

    if (viewingPlans) return <PlanHistory loading={loading} error={error} reports={reports} />

    return (
        <>
            <header className="page-heading">
                <h1>Create an interview plan</h1>
                <p>Add the job description and your experience to get résumé feedback, practice questions and a study plan.</p>
            </header>
            <form className="plan-form" onSubmit={submit} aria-busy={pending}>
                <fieldset disabled={pending}>
                    <div>
                        <div className="field-heading">
                            <label htmlFor="jobDescription">Job description</label>
                            <span className="counter">{jobDescription.length} / {JOB_LIMIT.toLocaleString("en-US")}</span>
                        </div>
                        <textarea id="jobDescription" name="jobDescription" required maxLength={JOB_LIMIT}
                            value={jobDescription} onChange={event => setJobDescription(event.target.value)}
                            placeholder="Paste the role and requirements" />
                    </div>
                    <div>
                        <div className="field-heading">
                            <label htmlFor={fileMode ? "resume" : "selfDescription"}>
                                {fileMode ? "Your résumé" : "Your experience"}
                            </label>
                            <button type="button" className="text-action" onClick={() => {
                                setFileMode(!fileMode)
                                setMessage("")
                            }}>
                                {fileMode ? "Write a summary" : "Use a résumé file"}
                            </button>
                        </div>
                        {fileMode ? (
                            <div className="resume-input" onDragOver={event => event.preventDefault()}
                                onDrop={event => {
                                    event.preventDefault()
                                    if (!pending) selectResume(event.dataTransfer.files)
                                }}>
                                <span id="resume-help">Drop one PDF or DOCX here, up to 5 MB</span>
                                <label className="text-action">
                                    {resumeFile ? "Replace file" : "Choose file"}
                                    <input type="file" id="resume" name="resume" accept=".pdf,.docx"
                                        aria-describedby="resume-help resume-name" onChange={event => {
                                            selectResume(event.target.files)
                                            event.target.value = ""
                                        }} />
                                </label>
                                <span id="resume-name" role="status">{resumeFile?.name}</span>
                                {resumeFile && <button type="button" className="text-action" onClick={() => {
                                    setResumeFile(null)
                                    setMessage("")
                                }}>Remove résumé</button>}
                            </div>
                        ) : (
                            <textarea id="selfDescription" name="selfDescription" maxLength={10000} required
                                value={selfDescription} onChange={event => setSelfDescription(event.target.value)}
                                placeholder="Describe a project, your skills and your role" />
                        )}
                    </div>
                </fieldset>
                <p className="notice">Groq processes your job description and profile text. Your plan and résumé draft
                    are saved to your account. <Link to="/privacy">How your data is used</Link></p>
                {message && <p role="alert">{message}</p>}
                <button className="button" disabled={pending}>
                    {pending ? "Creating your plan…" : "Create interview plan"}
                </button>
            </form>
        </>
    )
}

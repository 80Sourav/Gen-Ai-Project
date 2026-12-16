import { Link } from "react-router"

const pages = {
    privacy: {
        title: "Privacy",
        items: [
            ["Your account", "ResumeLens stores your username, email and a password hash. A cookie keeps you signed in for up to a day."],
            ["When you create a plan", "The server extracts text from your file in memory. It sends the job description and profile text, including GitHub repository paths found in PDF links, to Groq for analysis. Remove sensitive information first. Groq’s data policies apply to its processing."],
            ["Saved plans", "The app stores your plan and generated résumé draft, which may include contact details. It does not save the original file or a separate copy of the input text. Open a plan and choose Delete plan to remove the saved plan and draft."]
        ]
    },
    terms: {
        title: "Terms of use",
        items: [
            ["Your information", "Only submit content you have permission to share. Do not upload confidential company information or someone else’s personal data."],
            ["Using the results", "AI suggestions and scores are estimates. Check every claim in your draft before applying. A score cannot predict a hiring decision."]
        ]
    },
    help: {
        title: "Help",
        items: [
            ["Create a plan", "Paste a job description and write a short summary or select Use a résumé file. Upload one unlocked, text-based PDF or DOCX of up to 5 MB. For scanned documents, write a summary instead."],
            ["Review your draft", "Open My plans, choose a role and select Résumé. Check the details before downloading the PDF."],
            ["If analysis fails", "Shorten long submissions, check that you can select the text in your PDF and try again. If the service is busy, wait before retrying."]
        ]
    },
    missing: { title: "Page not found", items: [] }
}

export default function Info({ page }) {
    const { title, items } = pages[page]
    return (
        <section className="info">
            <h1>{title}</h1>
            {items.map(([heading, body]) => (
                <article key={heading}><h2>{heading}</h2><p>{body}</p></article>
            ))}
            {page === "privacy" && <a href="https://groq.com/privacy-policy">Groq privacy policy</a>}
            <Link to="/">Return to ResumeLens</Link>
        </section>
    )
}

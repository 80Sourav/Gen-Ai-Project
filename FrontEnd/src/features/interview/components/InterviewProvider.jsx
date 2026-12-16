import { useState } from "react"
import { InterviewContext } from "../interview.context"

export default function InterviewProvider({ children }) {
    const [report, setReport] = useState(null)
    const [reports, setReports] = useState(null)

    return (
        <InterviewContext.Provider value={{ report, setReport, reports, setReports }}>
            {children}
        </InterviewContext.Provider>
    )
}

import { useState } from "react"
import { Link, Navigate } from "react-router"
import { useAuth } from "../hooks/useAuth"
import "../auth.form.scss"

export default function AuthForm({ registering = false }) {
    const { user, handleLogin, handleRegister } = useAuth()
    const [pending, setPending] = useState(false)
    const [error, setError] = useState("")
    const title = registering ? "Create an account" : "Sign in"

    if (user) return <Navigate to="/" replace />

    async function submit(event) {
        event.preventDefault()
        const fields = Object.fromEntries(new FormData(event.currentTarget))
        setError("")
        setPending(true)
        try {
            if (registering) await handleRegister(fields)
            else await handleLogin(fields)
        } catch (err) {
            if ([400, 409, 429].includes(err.response?.status) && err.response.data?.message) {
                setError(err.response.data.message)
            } else if (err.response?.status === 400) {
                setError(registering
                    ? "Check your username and email. They may already be in use."
                    : "Check your email and password and try again.")
            } else {
                setError("We couldn't connect to your account. Please try again.")
            }
        } finally {
            setPending(false)
        }
    }

    return (
        <section className="auth-form">
            <header className="page-heading">
                <h1>{title}</h1>
                <p>{registering ? "Get started with your first interview plan." : "Continue to your interview plans."}</p>
            </header>
            <form method="post" onSubmit={submit} aria-busy={pending}>
                {registering && (
                    <label>
                        Username
                        <input name="username" maxLength={60} autoComplete="username" pattern=".*\S.*" required />
                    </label>
                )}
                <label>
                    Email
                    <input type="email" name="email" autoComplete="email" required />
                </label>
                <label>
                    Password{registering && " (at least 8 characters)"}
                    <input type="password" name="password" minLength={registering ? 8 : undefined}
                        autoComplete={registering ? "new-password" : "current-password"} required />
                </label>
                {error && <p role="alert">{error}</p>}
                <button className="button" disabled={pending}>
                    {pending ? "Please wait…" : title}
                </button>
            </form>
            {registering
                ? <p>Already have an account? <Link to="/login">Sign in</Link></p>
                : <p>New to ResumeLens? <Link to="/register">Create account</Link></p>}
        </section>
    )
}

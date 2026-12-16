import { useState } from "react"
import { Link, Outlet, useLocation, useSearchParams } from "react-router"
import { useAuth } from "../features/auth/hooks/useAuth"

export default function PageLayout() {
    const { user, loading, handleLogout } = useAuth()
    const { pathname } = useLocation()
    const [params] = useSearchParams()
    const [signingOut, setSigningOut] = useState(false)
    const [error, setError] = useState("")
    const onHome = pathname === "/"
    const viewingPlans = onHome && params.get("view") === "plans"

    async function signOut() {
        setSigningOut(true)
        setError("")
        try {
            await handleLogout()
        } catch {
            setError("We couldn't sign you out. Please try again.")
        } finally {
            setSigningOut(false)
        }
    }

    return (
        <>
            <header className="site-header">
                <div className="container">
                    <Link className="brand" to="/">ResumeLens <span>AI</span></Link>
                    {user && (
                        <nav aria-label="Main">
                            {(!onHome || viewingPlans) && <Link to="/">New plan</Link>}
                            {!viewingPlans && <Link to="/?view=plans">My plans</Link>}
                            <button type="button" onClick={signOut} disabled={signingOut}>
                                {signingOut ? "Signing out…" : "Sign out"}
                            </button>
                        </nav>
                    )}
                </div>
            </header>
            <main className="container">
                {error && <p role="alert">{error}</p>}
                {loading ? <p role="status">Checking your session…</p> : <Outlet />}
            </main>
            <footer className="site-footer">
                <div className="container">
                    <Link to="/privacy">Privacy</Link>
                    <Link to="/terms">Terms</Link>
                    <Link to="/help">Help</Link>
                    <a href="https://github.com/80Sourav" target="_blank" rel="noreferrer">@80Sourav</a>
                </div>
            </footer>
        </>
    )
}

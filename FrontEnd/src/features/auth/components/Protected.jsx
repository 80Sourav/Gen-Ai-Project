import { Navigate } from "react-router"
import { useAuth } from "../hooks/useAuth"

export default function Protected({ children }) {
    const { user, loading } = useAuth()
    if (loading) return <p role="status">Checking your session…</p>
    return user ? children : <Navigate to="/login" replace />
}

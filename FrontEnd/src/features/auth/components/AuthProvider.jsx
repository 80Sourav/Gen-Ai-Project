import { useEffect, useState } from "react"
import { AuthContext } from "../auth.context"
import { getMe } from "../services/auth.api"

export default function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    // Restore the session once, even when multiple screens use the same auth hook.
    useEffect(() => {
        let active = true
        async function restoreSession() {
            try {
                const data = await getMe()
                if (active) setUser(data.user)
            } catch {
                if (active) setUser(null)
            } finally {
                if (active) setLoading(false)
            }
        }

        function endSession() { setUser(null) }
        window.addEventListener("session-expired", endSession)
        restoreSession()
        return () => {
            active = false
            window.removeEventListener("session-expired", endSession)
        }
    }, [])

    return (
        <AuthContext.Provider value={{ user, setUser, loading }}>
            {children}
        </AuthContext.Provider>
    )
}

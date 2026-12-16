import { useContext } from "react"
import { AuthContext } from "../auth.context"
import { login, register, logout, getMe } from "../services/auth.api"

export const useAuth = () => {
    const { user, setUser, loading } = useContext(AuthContext)

    async function startSession(data) {
        // Login and registration can set the session cookie and return only a message.
        const account = data.user ?? (await getMe()).user
        if (!account) throw new Error("Could not load your account.")
        setUser(account)
    }

    async function handleLogin(credentials) {
        await startSession(await login(credentials))
    }

    async function handleRegister(details) {
        await startSession(await register(details))
    }

    async function handleLogout() {
        await logout()
        setUser(null)
    }

    return { user, loading, handleRegister, handleLogin, handleLogout }
}

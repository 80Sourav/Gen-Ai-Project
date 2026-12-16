import axios from "axios"

// Vite proxies /api in development. Express hosts both the UI and API in production.
const api = axios.create({ timeout: 80000, withCredentials: true })

api.interceptors.response.use(response => response, error => {
    if (error.response?.status === 401 && error.config.url !== "/api/auth/get-me") {
        window.dispatchEvent(new Event("session-expired"))
    }
    return Promise.reject(error)
})

export default api

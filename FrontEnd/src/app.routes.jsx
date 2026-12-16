import { createBrowserRouter, Outlet } from "react-router"
import Info from "./components/Info"
import PageLayout from "./components/PageLayout"
import Login from "./features/auth/pages/Login"
import Register from "./features/auth/pages/Register"
import Protected from "./features/auth/components/Protected"
import InterviewProvider from "./features/interview/components/InterviewProvider"
import Home from "./features/interview/pages/Home"
import Interview from "./features/interview/pages/Interview"

export const router = createBrowserRouter([
    {
        element: <PageLayout />,
        children: [
            { path: "/privacy", element: <Info page="privacy" /> },
            { path: "/terms", element: <Info page="terms" /> },
            { path: "/help", element: <Info page="help" /> },
            { path: "*", element: <Info page="missing" /> },
            { path: "/login", element: <Login /> },
            { path: "/register", element: <Register /> },
            {
                element: (
                    <Protected>
                        <InterviewProvider>
                            <Outlet />
                        </InterviewProvider>
                    </Protected>
                ),
                children: [
                    { path: "/", element: <Home /> },
                    { path: "/interview/:interviewId", element: <Interview /> }
                ]
            }
        ]
    }
])

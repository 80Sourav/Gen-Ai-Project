# ResumeLens AI

ResumeLens AI is a work in progress for job seekers who want feedback on a résumé for a specific role. The goal is to help applicants see which skills their résumé demonstrates, where it needs stronger examples, and what to practice before an interview.

**Current status:** The React screens and account API are in place. The Express server currently mounts only `/api/auth`. AI feedback, saved reports, and PDF export are still in development.

## What the review will look like

For example, a candidate applying for a backend internship might write “Built a music app.” If the candidate also describes implementing upload permissions, the planned review could suggest a more specific bullet.

> Restricted audio uploads to artists and let both artists and listeners browse the catalog.

The aim is to surface work the applicant has actually done, without inventing experience or performance metrics.

## What is in the repository

| Area | Implemented | Next step |
| --- | --- | --- |
| Accounts | Registration, login, logout, and current-user lookup. Passwords are hashed with bcryptjs and logged-out tokens are blocked. | Align the sign-in and registration responses with the React client and test the complete session flow. |
| Résumé input | A form collects a job description, a short self-description, and a PDF or DOCX file. | Validate uploads on the server and extract the text. |
| Feedback | A report screen has sections for a match score, skill gaps, technical and behavioral questions, and a preparation plan. | Generate feedback from the supplied material and connect the screen to the report API. |
| Saved reports and export | The client includes requests for report history and PDF downloads. | Implement storage, access checks, and PDF generation on the server. |

## Run locally

Use a local test account and sample data while the application is under development. You will need Node.js, npm, and a running MongoDB instance.

### 1. Clone the project

```sh
git clone https://github.com/80Sourav/Gen-Ai-Project.git
cd Gen-Ai-Project
```

### 2. Configure the backend

Create `BackEnd/.env` with these variables. Replace the placeholder with a random secret and keep this file out of Git.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/resumelens
JWT_SECRET=replace_with_a_random_local_secret
```

From the project root, start the API at `http://localhost:3000`.

```sh
cd BackEnd
npm install
node server.js
```

### 3. Start the frontend

Open a second terminal in the project root.

```sh
cd FrontEnd
npm install
npm run dev -- --port 5173 --strictPort
```

Open [the registration page](http://localhost:5173/register). The server allows the frontend origin `http://localhost:5173`. The client already calls `/api/interview`, so requests for reports will return 404 until those routes are implemented.

## Account API

The server uses a cookie named `token`. Keep cookies enabled when trying the routes in an API client.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account with `username`, `email`, and `password`. |
| POST | `/api/auth/login` | Sign in with `email` and `password`. |
| GET | `/api/auth/get-me` | Retrieve the current account using the session cookie. |
| GET | `/api/auth/logout` | Invalidate the token and clear the cookie. |

## Code guide

- [Frontend routes](FrontEnd/src/app.routes.jsx) connect the registration, login, home, and report pages.
- [Report client](FrontEnd/src/features/interview/services/interview.api.js) defines the requests for analysis, history, and export.
- [Express app](BackEnd/src/app.js) configures middleware and registers the account routes.
- [Account controller](BackEnd/src/controllers/auth.controller.js) handles authentication and session management.

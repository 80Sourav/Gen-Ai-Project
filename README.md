# 📄 ResumeLens AI — Résumé Review & Interview Preparation

[**Try the live app**](https://resumelensai-636v.onrender.com/register) · [Sign in](https://resumelensai-636v.onrender.com/login) · [How your data is used](https://resumelensai-636v.onrender.com/privacy)

**ResumeLens AI** helps job seekers decide what to highlight on their résumé and what to practise before an interview. Paste a job description and upload a résumé or write a short profile. The app compares your experience with the role and creates a preparation plan you can revisit.

## 🎓 A backend internship example

A student built a housing portal with Node.js and Express. An internship asks for both technologies and Docker, which the student hasn’t used yet. Here’s how the app can help.

| What the report covers | What the student can do next |
| --- | --- |
| Relevant experience | Explain how they tested the portal and fixed a bug that let users submit empty forms. |
| A skill gap | Learn to run the portal in Docker and explain how it works. |
| A technical question | Practise answering “How would you validate input in Express?” |
| A behavioural question | Prepare a real example of a difficult bug and how they solved it. |

<details>
<summary><strong>Try this example without uploading a personal résumé</strong></summary>

Sign in and paste these fictional details into the two fields. Choose **Create interview plan** to see the results.

**Job description**

> We’re hiring a backend intern to build and test REST APIs using Node.js, Express and MongoDB. The team uses Docker for local development.

**Your experience**

> I built an API for a student housing portal using Node.js, Express and MongoDB. I added input validation, tested the endpoints in Postman and fixed a bug that allowed empty requests to be saved.

</details>

The report also includes a match score based on the text provided. Treat it as an estimate. It cannot predict a hiring decision. Review the draft for accuracy before applying.

## ✨ Features

- 📄 **Résumé input** — Upload a text-based PDF or DOCX, or type a summary of your experience.
- 🎯 **Role comparison** — See an estimated match score, the reasons behind it and skills to prioritise.
- ✍️ **Résumé feedback** — Get specific writing suggestions, preview a tailored draft and download it as a PDF.
- 💬 **Interview practice** — Explore technical and behavioural questions, what each question tests and sample answers.
- 📅 **Study plan** — Break preparation into daily topics and tasks.
- 🔐 **Personal workspace** — Sign in to revisit or delete saved reports and drafts under **My plans**.

## 🛠️ Tech Stack

ResumeLens AI uses the **MERN stack** and the **Groq API**. The live app runs on Render.

| Frontend | Backend | Database, AI & Tools |
| --- | --- | --- |
| React.js | Node.js & Express.js | MongoDB & Mongoose |
| React Router | JWT & bcryptjs | Groq API |
| Axios | Multer & Zod | PDFKit & unpdf |
| Vite & Sass | REST APIs | Docker & Render |

## 🏗️ Architecture

**React → Express REST API → Controllers and services → MongoDB**

1. React sends the job description and profile to Express. For an upload, the server extracts the text in memory.
2. The server sends the text to Groq and checks the returned report for required fields, valid scores and complete answers. If the report fails validation, the server can retry once.
3. MongoDB stores the validated report under the signed-in user's account. The API checks ownership when someone opens, downloads or deletes a plan.
4. PDFKit creates the downloadable résumé from the saved draft. Downloading it again requires no additional AI call.

## 📁 Project Structure

<details>
<summary>Explore the frontend, backend and tests</summary>

- [**FrontEnd/**](FrontEnd/) — React application
  - [`src/components/`](FrontEnd/src/components/) — Shared layout, help and privacy pages
  - [`src/features/auth/`](FrontEnd/src/features/auth/) — Registration, sign-in and session handling
  - [`src/features/interview/`](FrontEnd/src/features/interview/) — Plan creation, history, feedback and résumé preview
- [**BackEnd/**](BackEnd/) — Express application
  - [`server.js`](BackEnd/server.js) — Startup checks and database connection
  - [`src/controllers/`](BackEnd/src/controllers/) — Account and report operations
  - [`src/services/`](BackEnd/src/services/) — Document extraction, AI analysis, validation and PDF generation
  - [`src/models/`](BackEnd/src/models/) — User, session blacklist and report schemas
  - [`test/`](BackEnd/test/) — Document, report and account access tests
- [**Dockerfile**](Dockerfile) — Builds the frontend and runs both parts as one web service

</details>

## ⚙️ Installation

<details>
<summary>Run the application locally</summary>

Use Node.js 24, npm, MongoDB and a [Groq API key](https://console.groq.com/keys). The React client and Express server run on separate ports in development.

### 1. Clone the repository

```sh
git clone https://github.com/80Sourav/ResumeLensAi.git
cd ResumeLensAi
```

### 2. Start the backend

From the repository root, run the following in PowerShell. Skip the copy step if you already have a local `.env` file.

```powershell
cd BackEnd
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copy the generated value into `JWT_SECRET` inside `BackEnd/.env`. Set `GROQ_API_KEY` and point `MONGO_URI` to your database. On macOS or Linux, use `cp .env.example .env` to copy the example file. Keep secrets outside Git.

```sh
npm start
```

### 3. Start the frontend

Open a second terminal at the repository root.

```sh
cd FrontEnd
npm ci
npm run dev
```

Open [registration](http://localhost:5173/register). Vite forwards requests under `/api` to port 3000. If you change the development backend port, update the proxy in `FrontEnd/vite.config.js`.

</details>

## 🚀 Deployment

<details>
<summary>Configure one web service, set environment variables and verify the deployment</summary>

Use the repository root as the build context for a Docker web service with HTTPS. The [Dockerfile](Dockerfile) builds React in a separate stage, installs production dependencies and starts Express as a non-root user. Express serves both the React frontend and API at the same address.

For a Node host without Docker, select Node 24 and run these commands from the repository root.

| Setting | Value |
| --- | --- |
| Build | `npm ci --prefix FrontEnd --include=dev && npm run build --prefix FrontEnd && npm ci --prefix BackEnd --omit=dev` |
| Start | `node BackEnd/server.js` |
| Health check | `/healthz` |

Set these variables in the host's environment or secret manager. Do not put them in the React build.

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` (already set in Docker) |
| `APP_ORIGIN` | Exact public HTTPS origin such as `https://resumelensai-636v.onrender.com`, without a trailing slash or path |
| `MONGO_URI` | MongoDB connection string including the app database name |
| `JWT_SECRET` | A fresh random value of at least 32 characters, shared by all app instances |
| `GROQ_API_KEY` | Server-side Groq key |
| `GROQ_MODEL` | Optional. Defaults to `openai/gpt-oss-20b`. Use a model supporting [strict structured output](https://console.groq.com/docs/structured-outputs). |
| `PORT` | Use the port provided by the host, default 3000 |
| `TRUST_PROXY_HOPS` | Set to the verified number of trusted reverse proxies. Leave at 0 for direct connections. |

Allow the service to reach MongoDB and the Groq API. Configure database network access for your host and use a database user restricted to the app database. Allow at least 80 seconds for analysis and enough request space for a 5 MiB upload plus multipart headers. Rate limits use process memory and reset on restart. Use a shared limiter before scaling across instances.

### Verify the deployment

1. Check that `GET /healthz` returns HTTP 200 and `ready` is true. This checks database readiness.
2. From the backend directory with production secrets configured, run `npm run check:ai`. This sends one synthetic profile to Groq, consumes API quota and validates the response without saving it.
3. Register a test account and create a plan using a short profile. Reload the plan URL, review the questions and download the résumé.
4. Test a text-based PDF or DOCX. Sign out and confirm a different account cannot view the plan. Delete test plans after review.

</details>

## 🔐 Data Handling & Limits

- The server processes one PDF or DOCX up to 5 MiB in memory. PDFs must contain selectable text and have at most 15 pages. DOCX extraction reads the main document body. Image-only scans and password-protected files require a written summary.
- Job descriptions have a 5,000-character limit. Written summaries allow 10,000 characters and extracted résumé text allows 20,000.
- The job description and profile text go to Groq. MongoDB stores the generated plan and draft, which may contain personal details. The app discards the original file and does not store a separate copy of the input.
- Passwords are hashed with bcrypt. Sessions use an HTTP-only cookie that expires after one day. Production cookies require HTTPS.
- Review the privacy and terms pages for your specific hosting, retention and contact arrangements before accepting public signups.

<details>
<summary><strong>Résumé formatting and links</strong></summary>

The Résumé tab and PDF use a single-column template with a centered heading, ruled sections, grouped skills and distinct project titles. The PDF uses US Letter pages with an embedded Tinos serif font. Longer drafts continue on a second page when needed. Line breaks in the responsive preview vary by screen size.

New analyses can store separate education dates, locations, technology lists and repository links. Only GitHub repository paths present in the supplied profile text or linked in a PDF are eligible for project links. Check that the model associated each link with the right project. DOCX uploads need visible repository URLs.

Older saved plans download in the same template using the information already stored. Generate a new plan to populate the additional fields. Uploads supply content for this template. The app does not retain the source document or reproduce arbitrary uploaded designs.

</details>

## 🔌 API

<details>
<summary>View the authentication, report and PDF endpoints</summary>

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account and start a session |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/get-me` | Restore the current account |
| POST | `/api/auth/logout` | Invalidate the session and clear the cookie |
| POST | `/api/interview/` | Send `jobDescription` and either `selfDescription` or a multipart `resume` file |
| GET | `/api/interview/` | List the current user's plan summaries |
| GET | `/api/interview/report/:id` | Retrieve one plan |
| DELETE | `/api/interview/report/:id` | Delete a plan and its draft |
| POST | `/api/interview/resume/pdf/:id` | Download a PDF from the saved draft without another AI call |

</details>

## 🧪 Tests

The tests cover résumé extraction, PDF downloads, AI response validation and access to saved plans across two accounts. A [sample report](BackEnd/test/sample.cjs) lets the tests run without sending a real résumé to Groq.

<details>
<summary>Run the test suite</summary>

Run `npm run lint` and `npm run build` in `FrontEnd`. Run `npm test` in `BackEnd` after installing development dependencies. The automated tests stub the Groq endpoint. To include the two-account integration test, provide a local MongoDB test server. The test creates and removes a randomly named database. Do not use a production connection.

```powershell
$env:TEST_MONGO_URI="mongodb://127.0.0.1:27017/test"
npm test
```

</details>

## 💡 Possible Improvements

- Compare two résumé drafts for the same role to see which feedback has been addressed.
- Let users edit the résumé draft in the browser before exporting it.
- Add a progress checklist to each day's study tasks.

## 👨‍💻 Developer

[**80Sourav**](https://github.com/80Sourav)

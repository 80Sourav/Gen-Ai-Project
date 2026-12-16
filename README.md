# ResumeLens AI

Compare a résumé or short profile with a job description. ResumeLens AI generates an estimated match score with supporting reasons, skill gaps, targeted writing suggestions, interview questions with sample answers, a day-by-day study plan and a tailored résumé draft.

Use **My plans** to revisit a report, preview the draft, download a PDF or delete a plan. Scores are estimates. Verify every claim before applying.

## Résumé downloads

The Résumé tab and PDF use a single-column template with a centered heading, ruled sections, grouped skills and distinct project titles. The PDF uses US Letter pages with an embedded Tinos serif font. Longer drafts continue on a second page when needed. Line breaks in the responsive preview vary by screen size.

New analyses can store separate education dates, locations, technology lists and repository links. Only GitHub repository paths present in the supplied profile text or linked in a PDF are eligible for project links. Check that the model associated each link with the right project. DOCX uploads need visible repository URLs.

Older saved plans download in the same template using the information already stored. Generate a new plan to populate the additional fields. Uploads supply content for this template. The app does not retain the source document or reproduce arbitrary uploaded designs.

## Run locally

Use Node.js 24, npm, MongoDB and a [Groq API key](https://console.groq.com/keys). The React client and Express server run on separate ports in development. In production, Express serves both on one HTTPS origin.

From the repository root, run the following in PowerShell.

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

In a second terminal at the repository root, start Vite.

```sh
cd FrontEnd
npm ci
npm run dev
```

Open [registration](http://localhost:5173/register). Vite forwards requests under `/api` to port 3000. If you change the development backend port, update the proxy in `FrontEnd/vite.config.js`.

## Deploy one web service

Use the repository root as the build context. Choose a Docker web service that terminates HTTPS and builds the included [Dockerfile](Dockerfile). It builds React in a separate stage, installs production dependencies and starts Express as a non-root user. No separate frontend service is needed.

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
| `APP_ORIGIN` | Exact public HTTPS origin such as `https://resumelens.example.com`, without a trailing slash or path |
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

## Data handling and limits

- The server processes one PDF or DOCX up to 5 MiB in memory. PDFs must contain selectable text and have at most 15 pages. DOCX extraction reads the main document body. Image-only scans and password-protected files require a written summary.
- Job descriptions have a 5,000-character limit. Written summaries allow 10,000 characters and extracted résumé text allows 20,000.
- The job description and profile text go to Groq. MongoDB stores the generated plan and draft, which may contain personal details. The app discards the original file and does not store a separate copy of the input.
- Passwords are hashed with bcrypt. Sessions use an HTTP-only cookie that expires after one day. Production cookies require HTTPS.
- Review the privacy and terms pages for your specific hosting, retention and contact arrangements before accepting public signups.

## API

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

## Tests

Run `npm run lint` and `npm run build` in `FrontEnd`. Run `npm test` in `BackEnd` after installing development dependencies. The automated tests stub the Groq endpoint. To include the two-account integration test, provide a local MongoDB test server. The test creates and removes a randomly named database. Do not use a production connection.

```powershell
$env:TEST_MONGO_URI="mongodb://127.0.0.1:27017/test"
npm test
```

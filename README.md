# PlacePrep AI

PlacePrep AI is a Next.js placement-preparation app designed for Vercel. It
includes company-specific roadmaps, weekly DSA practice, technical and HR mock
interviews, an offline flashcard revision mode, and a progress dashboard.
Gemini requests run in server-side API routes; user progress is stored in Neon
Postgres.

## Run locally

Requirements: Node.js 20.9 or newer.

```powershell
npm install
Copy-Item .env.example .env.local
```

For a fully connected workspace, set `DATABASE_URL` to a Neon connection
string and `GEMINI_API_KEY` to a Gemini API key in `.env.local`. Both are
optional for local demos. Without either value, the app uses clearly labeled
sample content and stores demo progress in the current browser.

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The database tables and
indexes are created automatically when the first API request reaches the
database.

## Run tests

```powershell
npm test
npm run test:coverage
```

The coverage command enforces full coverage for request validation, DSA
recommendations, flashcards, and mock-interview response parsing.

The top bar identifies local demo mode. Demo roadmaps, practice questions,
interview feedback, and progress stay in browser storage and are not synced
between browsers. Demo feedback is heuristic sample content, not an AI
evaluation. When the services are configured, database and Gemini errors are
shown on the feature that encountered them.

## Deploy to Vercel

1. Push this project to a Git provider and import it into Vercel. Vercel detects
   the Next.js app automatically; no Streamlit runtime or custom build command
   is needed.
2. Create or connect a Neon Postgres database.
3. In the Vercel project settings, add `DATABASE_URL` and `GEMINI_API_KEY` for
   the environments you use. `GEMINI_MODEL` is optional and defaults to
   `gemini-2.5-flash`.
4. Deploy. The database schema is initialized on the first API request.

For a demo-only deployment, you can skip steps 2 and 3. Vercel will serve the
app in local demo mode, with progress isolated to each visitor's browser.

Keep API keys in Vercel environment variables. Never add real secrets to
`.env.example` or commit `.env.local`.

## Data and privacy

The previous local SQLite database at `data/placeprep.db` is not used by the
Vercel app and is not automatically copied to Neon. To import its existing
users, progress, and sessions, set `DATABASE_URL` in your shell and run
`npm run migrate:sqlite` once (requires Node.js 22.18 or newer). The importer
keeps the SQLite file unchanged and refuses to run twice. Keep the file as a
backup until you confirm the imported data.

The app currently uses a candidate name as the profile key and does not provide
sign-in; do not use it to store sensitive personal information or expose
private candidate data. Flashcard mastery is stored separately in the current
browser and is not synced to Neon.

## Project structure

- `app/` — Next.js pages and server API routes
- `components/` — shared app shell and browser-side preferences
- `data/companies.json` — company, role, interview-round, and topic catalogue
- `lib/db.ts` — Neon Postgres schema and database access
- `lib/gemini.ts` — server-side Gemini API client
- `.env.example` — required deployment environment variables

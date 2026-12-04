# AttachMatch

Tailor your resume to any Kenyan attachment/internship posting with AI — gated behind an M-Pesa paywall.

A student builds a base resume profile once, pastes a job description, and gets an AI-tailored resume (ATS-optimized toward ≥85% keyword coverage of the job description, with original vs tailored match scores, missing keywords and a cover letter) they can edit and download as PDFs. The first tailor is a free trial; after that it's a KES 2,600/month subscription via M-Pesa STK Push.

## CV workspace

Open **Base CV** to build a CV or import a text-based PDF, DOCX, or TXT file up
to 5 MB. Files are read in the browser. Choosing **Create editable draft**
sends the visible text to OpenAI for extraction, then you review the draft
before saving it to your profile. Scanned PDFs need a text version.

The live preview updates as you edit. **ATS feedback** shows a CV checklist
and estimated keyword coverage for a pasted job description. Use that posting
to create an application and generate a role-specific CV and cover letter.
Saved CVs and tailored documents can be downloaded as PDFs.

## Tech Stack

| Layer    | Tech                                                        |
| -------- | ----------------------------------------------------------- |
| Frontend | React (Vite) + TypeScript + Tailwind CSS v4                 |
| Backend  | Node.js + Express + TypeScript (run with `tsx`)             |
| Database | PostgreSQL via Prisma ORM                                   |
| AI       | OpenAI Responses API (`gpt-6-luna`)      |
| Auth     | JWT in an httpOnly cookie                                   |
| Payments | Safaricom M-Pesa Daraja API (STK Push, sandbox first)       |
| PDF      | `@react-pdf/renderer` (server-side, streams the resume PDF) |

## Project Structure

```
attachmatch/
├── package.json        # npm workspaces root + convenience scripts
├── client/             # React + Vite frontend (port 5173, proxies /api -> :4000)
└── server/             # Express + TypeScript backend (port 4000)
```

## Prerequisites

- Node.js 24 LTS (run `nvm use` if you use nvm) and npm 11+
- A PostgreSQL database running locally (or a hosted connection string)
- API credentials (see `server/.env.example` for where each one comes from):
  - [OpenAI API project key](https://platform.openai.com/api-keys)
  - Safaricom Daraja sandbox app (consumer key/secret, shortcode, passkey)

## Setup

```bash
# 1. Install all dependencies (client + server via workspaces)
npm ci

# 2. Configure environment
cp server/.env.example server/.env
#    ...fill in JWT_SECRET, OPENAI_API_KEY, GOOGLE_CLIENT_ID and the MPESA_* values

# 3. Start a database — pick ONE:
#    a) Project-local PostgreSQL cluster (no sudo needed, runs on :5433):
npm run db:init --workspace=server    # one-time: creates cluster + attachmatch db
npm run db:start --workspace=server   # every session
#    b) Or use your own PostgreSQL: create an `attachmatch` database and set
#       DATABASE_URL in server/.env accordingly.

# 4. Create the database schema + generate the client
npm run prisma:migrate --workspace=server   # npx prisma migrate dev
npm run prisma:generate --workspace=server  # npx prisma generate

# 5. Run both apps (two terminals)
npm run dev:server   # Express on http://localhost:4000
npm run dev:client   # Vite on http://localhost:5173
```

### Google sign-in

The login and signup pages show a **Continue with Google** button when `GOOGLE_CLIENT_ID` is set.

1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth client ID** with application type **Web application**.
3. Under **Authorized JavaScript origins**, add `http://localhost:5173` (and your production origin later).
4. Paste the client ID into `server/.env` as `GOOGLE_CLIENT_ID` and restart the server.

The server verifies Google's ID token; it never trusts the frontend's email/name. Existing email/password accounts with the same verified Google email are linked on first Google sign-in.

> **Prisma 7 note:** this project uses the new `prisma-client` generator with a
> required `output` path (`server/generated/prisma`, gitignored), the
> `@prisma/adapter-pg` driver adapter, and `prisma.config.ts` for the
> datasource URL. Run `prisma:generate` after every migration — `migrate dev`
> does not regenerate the client automatically in v7.
>
> **Verify your DB setup** any time with:
> `npx tsx scripts/db-smoke.ts` (from `server/`) — it round-trips all four
> models and cleans up after itself.

The Vite dev server proxies `/api/*` to the Express server, so the frontend
calls the API same-origin and the JWT cookie works without CORS hassle.

## Production

### Render with Supabase Postgres

1. Create a dedicated Supabase project for AttachMatch. Choose a European region
   close to the Render service in Frankfurt. Disable the Data API for this
   project because AttachMatch reads and writes through its Express server.
2. In Supabase, open **Connect**, select **Session pooler**, and copy the
   connection string on port `5432`. Replace the password placeholder with
   the database password, URL-encoding any reserved characters. Set the URL's
   `sslmode` query parameter to `require`. Keep this connection string in
   server-side configuration.
3. Open the [AttachMatch Render Blueprint](https://render.com/deploy?repo=https://github.com/ralph4112/attachmatch).
   Enter the connection string as `DATABASE_URL` and your OpenAI API key as
   `OPENAI_API_KEY`. For an existing Render service, update the values
   in its **Environment** settings and redeploy. AttachMatch defaults to
   `gpt-6-luna`. Use `OPENAI_MODEL` to select another Responses API model
   that supports Structured Outputs.

Render generates the JWT secret and runs the existing Prisma migrations against
Supabase before the server starts. Check `/api/health` on the deployed URL to
confirm that the server can reach the database.

For Google sign-in, configure `GOOGLE_CLIENT_ID` and add the live URL to the
authorized origins in Google Cloud. To test payments, set the Daraja sandbox
credentials in Render and use the live URL plus `/api/payments/callback` for
`MPESA_CALLBACK_URL`.

### Manual deployment


One Node process serves both `/api` and the React app (`client/dist`). Deploy
from the **repo root** with env vars only — no extra build tooling on the host.

| Step | Command |
| ---- | ------- |
| Build | `npm run build` |
| Start | `npm start` |

`npm start` generates the Prisma client (gitignored), applies migrations, then
boots Express. Set `NODE_ENV=production` so auth cookies are `Secure`.

On Render / Railway / Fly:

1. Root directory: `attachmatch` (or the repo root if this project is the repo).
2. Build command: `npm ci && npm run build`
3. Start command: `npm start` (or leave default — `Procfile` is `web: npm start`)
4. Add a PostgreSQL addon and paste its URL into `DATABASE_URL`.
5. Copy every key from `server/.env.example` into the host's env. Use a **new**
   `JWT_SECRET`, `PAYWALL_DISABLED=false`, and your production OpenAI / Google /
   M-Pesa values. `PORT` is set by the host — do not hardcode it.
6. Point your domain at the service. After HTTPS is live, add
   `https://your-domain` to the Google OAuth client's Authorized JavaScript
   origins, and set `MPESA_CALLBACK_URL=https://your-domain/api/payments/callback`.

Local production check (Postgres already running):

```bash
NODE_ENV=production npm run build && npm start
# http://localhost:4000  — UI and API on the same origin
```

### Frontend on Vercel (API hosted separately)

The UI is a static Vite app. Vercel cannot run the Express API or Prisma database layer — you still
need the **server** on Render/Railway (or similar). The Vercel build talks to that
API via `VITE_API_URL`.

1. Deploy the **server** first and note its HTTPS URL (e.g. `https://attachmatch-api.onrender.com`).
2. Import the **attachmatch** repo into [Vercel](https://vercel.com) (not the parent labs repo).
   - Framework: Other (vercel.json sets the build)
   - Root directory: leave empty (must be the `attachmatch` folder — `shared/` is outside `client/`)
3. Environment variable (Production, set **before** the first build):
   - `VITE_API_URL` = `https://your-api.onrender.com` (no trailing slash)
4. Deploy. You’ll get `https://something.vercel.app`.
5. On the **API** host, set `FRONTEND_ORIGIN=https://something.vercel.app` and
   `NODE_ENV=production`, then restart.
6. Google Cloud → OAuth client → Authorized JavaScript origins: add the Vercel URL.

Redeploy the Vercel project after changing `VITE_API_URL` — that value is baked in at build time.


### M-Pesa callback in local development

Daraja must be able to reach `POST /api/payments/callback` over the public
internet. Expose your local server and put the public URL in `server/.env`:

```bash
ngrok http 4000
# MPESA_CALLBACK_URL="https://<your-subdomain>.ngrok.io/api/payments/callback"
```

## Conventions

- TypeScript everywhere, `strict: true` on both sides.
- Never commit `.env` — only `.env.example` (gitignored).
- All monetary amounts are KES stored as **numbers**, never strings.
- Every API error returns `{ "error": "message" }` with an appropriate HTTP status code.
- Auth uses a JWT in an httpOnly cookie; the frontend keeps a lightweight
  `AuthContext` hydrated from `GET /api/auth/me`.

## Verification

Run `npm run check` with `DATABASE_URL` set to a migrated test PostgreSQL database.
It builds the frontend, type-checks both workspaces, and tests the API against
PostgreSQL. Tests simulate OpenAI and M-Pesa, so they need no provider credentials.
GitHub Actions runs the checks and scans the lockfile for high or critical npm
advisories on pull requests and pushes to `main`.

The lockfile pins a patched Effect release for Prisma. `npm ci` installs it,
but some npm versions report the override as invalid in `npm ls` due to an
[npm workspace issue](https://github.com/npm/cli/issues/9514).

M-Pesa notifications trigger a server-side Daraja status query. If verification
is temporarily unavailable, the payment stays pending and the callback returns
HTTP 503. A confirmed payment extends the subscription once, even if Daraja
delivers the notification again.

## Build Progress

- [x] 1. Monorepo scaffold (client + server, workspaces, README)
- [x] 2. Prisma schema + migrations + Postgres connection
- [x] 3. Auth endpoints + JWT middleware
- [x] 4. Profile endpoints + profile page
- [x] 5. Application CRUD + history/new/detail pages
- [x] 6. OpenAI tailoring endpoint + Tailor UI
- [x] 7. M-Pesa STK Push end-to-end (callback + polling)
- [x] 8. PDF generation + download
- [x] 9. Error handling, loading states, validation polish

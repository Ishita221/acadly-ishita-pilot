# Acadly

**Your Academic Life, Simplified.** Developed by **Ishita Srimali**.

Acadly is a React/Vite student workspace backed by Express, MongoDB and Redis/Valkey. It includes real university circular imports, study records, adaptive plans, academic source management, a server-side Gemini assistant and incident-based security review. The interface uses a lavender/plum and ivory visual system.

## Current status

The application runs locally with a real MongoDB development database. Gemini was successfully tested against `gemini-3.1-flash-lite` using the owner's server-side key. The official AKTU circular listing was fetched successfully and 100 real circular records were imported. The app's signed-in interface and assistant were checked in the browser.

**The limited free pilot is live at https://acadly-ishita-srimali.onrender.com.** The Singapore Render web service and private realtime cache connect to the Acadly-Ishita Atlas cluster using a database-scoped user. Public registration, saved study data, context-aware Gemini replies, chat persistence, and authenticated API access have been checked. Support for 2,000 simultaneously active students has not been verified on cloud infrastructure. Do not represent this pilot as an independently audited or capacity-certified production service.

## Local setup

Requires Node.js 22.12+; Node.js 24 is recommended. Git is useful for deployment. No globally installed MongoDB service is necessary for development.

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Open http://127.0.0.1:5173. The API is at http://127.0.0.1:4000. If `.env` already exists, edit it instead of overwriting it. Never share its contents or commit it.

`DEV_MONGO=true` launches a local MongoDB binary and retains data in `.data/mongo`. The first run may download the binary. Development automatically generates a chat encryption key in `.data/chat-encryption.key` if the environment does not provide one. Preserve that key to retain access to encrypted development chats. The directory is excluded from source archives and Git.

If your Windows environment uses system-managed HTTPS certificates, Node.js 24 supports `NODE_OPTIONS=--use-system-ca`. Keep certificate verification enabled.

The normal application opens the real account flow. Create an account to save data on the server. The isolated browser-only demonstration is disabled by default; set `VITE_ALLOW_DEMO=true` only when intentionally testing it. Real accounts never receive fabricated study logs. Development sample notices are removed after a successful official import when `HIDE_SAMPLE_NOTICES=true`.

## Working features

- Academic onboarding, sign-in, logout/session revocation, profile editing and protected routes.
- Server-side bcrypt hashing, JWT sessions in HttpOnly cookies, validation and strict ownership checks.
- Subjects, topic status, dated study logs, notes, duration, editing and deletion.
- Paginated study history, full-history aggregate analytics and streaming CSV export with formula-escape protection.
- University notices with search, categories, priority, read/unread state, bookmarks, official links, audience matching and saved action checklists.
- Routine and catch-up plans derived from subjects and study history, bounded by the student's time budget and optional exam date. These are transparent scheduling rules, not an AI assessment of mastery.
- Staff-approved source excerpts with original official links; selected source metadata appears with assistant answers.
- Real Gemini conversation, academic context and encrypted conversation storage. Images in model Markdown are disabled; raw HTML is not executed.
- Email verification and password recovery endpoints and screens; Resend must be configured for real email delivery. Verification is required for AI access in production.
- Content-free live event invalidations via server-sent events; personal updates are scoped to the account. Redis pub/sub distributes events across backend replicas. Reconnecting clients reload authoritative records.
- Separate notification-admin and security-review privileges. Security review requires password reauthentication, an incident ID and a reason; access attempts are logged.

## AKTU integration

`server/services/aktu.js` reads the public circular listing linked from https://aktu.ac.in/circulars.html:

https://erp.aktu.ac.in/Webpages/Public/Circular/frmCircularForWebsite.aspx

The source uses anonymous ASP.NET cookie detection. The adapter follows a bounded number of same-origin HTTPS redirects and handles only the anonymous cookies needed to load that public page. It checks the source's robots response, bounds response size and parses at most the latest 100 records. It does not sign in, bypass a CAPTCHA or access private university records.

Publication dates, departments, titles and document paths come from the source. Attachment URLs are upgraded to the official HTTPS origin; a representative official PDF was checked successfully. No PDF contents, audience restrictions, deadlines or document requirements are guessed. Category assignment uses title keywords and falls back to `General`; staff can review it. Reviewed records are preserved during subsequent imports.

Set `AKTU_SYNC_ENABLED=true`. The default is **one source check per hour**, not an official real-time feed. New imports are pushed to open student sessions. The source status endpoint reports the actual last successful import. If access policy changes, the page structure changes or the source becomes unavailable, the importer keeps prior records and reports the failure instead of substituting samples. Recheck the source's applicable terms and permission before institutional rollout.

## Secrets and AI configuration

Set `GEMINI_API_KEY` only on the backend. The model is configurable through `GEMINI_MODEL`; the model tested here was `gemini-3.1-flash-lite`. Model availability and provider quotas belong to the configured Google project.

The assistant sends Google the current message, recent conversation, academic profile, bounded subject/topic context, recent study records, relevant action lists and up to three staff-approved excerpts. Do not put unnecessary sensitive information in a prompt. The student-facing assistant discloses this processing and the restricted security-review policy.

`AI_DAILY_LIMIT` defaults to 30 requests per user; `AI_GLOBAL_RPM` defaults to 60 provider requests per minute. These are protective defaults, **not evidence that the Google project can serve 2,000 concurrent AI requests**. Align both quotas with the actual purchased provider capacity and cost controls.

Official references: https://ai.google.dev/api/generate-content and https://aistudio.google.com/docs/api-key.

## Chat encryption and privileged review

Chat history is encrypted before database writes using AES-256-GCM with a random nonce and account-bound authenticated data. `CHAT_ENCRYPTION_KEY` must be a base64-encoded 32-byte key in production. `CHAT_ENCRYPTION_KEY_ID` identifies the active key. `CHAT_DECRYPTION_KEYS` can contain a JSON mapping of historical IDs to base64 keys.

This is **server-managed encryption, not end-to-end encryption**. The server can decrypt for the student's own session, provider requests and an authorized security review. It protects stored chat content from a database-only disclosure; it does not protect against a compromised application server holding its decryption key.

Ordinary `admin` accounts manage notices and sources. `security` accounts can perform incident reviews; `owner` accounts have both functions. Privileged roles can only be assigned by a trusted operator, not registration/profile requests. Review endpoints require the reviewer's current password, a documented reason and an incident ID. The application creates the audit entry before returning decrypted content. It has no audit-update/delete endpoint. Database operators can still change database records; external tamper-resistant audit retention remains an operational requirement.

Before importing an older plaintext database, run the encryption migration. Back up encryption keys separately from database backups; losing the keys loses access to chats. Retain historical keys while old records or retained backups depend on them. Use a managed secrets service/KMS and an approved retention policy for production.

## Administrative setup

Set `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_ROLE` (`admin`, `security` or `owner`), then run:

```powershell
npm run seed:admin
```

The command refuses to overwrite an existing account. It does not print credentials. Promote an existing account only through a deliberate trusted operator action. Use strong unique privileged passwords and require MFA at the hosting/database control planes. Additional application-level MFA for privileged reviewers is a recommended rollout gate.

## Deploy under Ishita's name

The working pilot URL is `https://acadly-ishita-srimali.onrender.com` for the `acadly-ishita-srimali` service. Free hosting may take 50 seconds or more to wake after inactivity.

The free-pilot Render configuration serves the built React app and API from one origin, so a separate Vercel deployment is optional. It runs:

```text
Build: npm ci --include=dev && npm run build
Start: npm start
```

Set these production secrets/settings:

- `MONGODB_URI`: a MongoDB Atlas connection string with a least-privilege application database user and an approved network access rule. Production connections require TLS.
- `REDIS_URL`: managed Redis/Valkey for distributed rate limiting and event fan-out. Use TLS for external connections or the provider's protected internal network.
- `JWT_SECRET`: a strong random secret shared across replicas.
- `CHAT_ENCRYPTION_KEY`, key ID, and any required historical keys.
- `GEMINI_API_KEY` and the tested/approved model.
- `RESEND_API_KEY`, `EMAIL_FROM`: a verified transactional-email sender with sufficient delivery quota.
- `PUBLIC_APP_URL`, `CLIENT_ORIGIN`: the exact HTTPS app origin, without a trailing slash. `RENDER_EXTERNAL_URL` is also recognized. Set `CROSS_SITE_COOKIE=false` for the same-origin deployment.

The blueprint uses free web and private Key Value instances in Singapore, with runtime database preparation (`AUTO_PREPARE_DATABASE=true`) because free Render services do not support pre-deploy commands. It caps initial registration at 100 accounts, AI at 10 requests per student per day, and 10 provider requests per minute. This is **not a sizing recommendation or guarantee for 2,000 simultaneous users**. Do not provision paid instances without reviewing the exact provider price and owner-approved budget. Review Render's scale settings and Atlas connection/storage budgets together; each API replica has its own MongoDB connection pool. Redis state must be shared by all replicas.

`vercel.json` remains available for a separate frontend deployment and contains an explicit backend-host placeholder. Do not deploy that placeholder unchanged. The same-origin Render setup does not use it.

No production secret is required in the browser bundle. Do not configure a `VITE_*` variable with a private API key.

## Tests and release gates

```powershell
npm run build
npm test
npm audit --omit=dev --audit-level=high
npm run test:load
```

The integration suite covers authentication, ownership, profile matching, notice state, admin roles, encrypted chat/tamper rejection, restricted security reviews, incident audit creation, pagination/full-history totals/CSV escaping, planning, approved sources, email-token hashing/single-use/reset revocation, the university parser and personal live-event isolation.

The load script creates an isolated local MongoDB and synthetic accounts. It never points at production, reads production records or calls Gemini. Configure `LOAD_REGISTERED`, `LOAD_CONCURRENCY` and `LOAD_SECONDS`. Maximum local concurrency is 2,000, but the default is a 100-user smoke check to avoid exhausting a developer machine. The recorded local baseline used 3,000 accounts and 100 virtual users: 2,136 successful requests, 0 errors, p95 686 ms. It excluded Redis, public TLS/networking, Gemini and login bursts; it does not certify cloud capacity.

Before a public rollout targeting 2,000 active students, complete these gates:

- Provision owner-approved paid capacity, shared Redis and managed Atlas storage/connection limits.
- Run sustained staging tests at the actual 2,000-user activity pattern, including login bursts, writes, live connections and reconnects; record p95/p99, error rate, CPU, memory and database queue time.
- Confirm Gemini rate/token quotas, realistic per-student limits and billing alerts.
- Verify email-domain ownership, verification/recovery delivery, quotas and abuse controls.
- Enable monitoring, alerts, database backups and a successful restore drill with encryption-key recovery.
- Review privileged MFA, edge abuse/DDoS protection, audit retention and incident procedures.
- Publish clear privacy, retention, AI-processing and incident-review disclosures approved by the owner/institution. No legal-compliance certification is implied.
- Complete an independent security review and production smoke test. Do not substitute a localhost test for these gates.

GitHub Actions configuration runs the build, integration tests and production-dependency audit. It has not been run on GitHub until the source is pushed to a connected repository.

## Free pilot limits

### Free UX and account improvements

The interface includes a layered plum dashboard, a floating learning illustration, ambient scroll parallax, scroll reveals, responsive onboarding steps, and reduced-motion support. Settings provides an authenticated streaming personal-data export and optional desktop alerts while the application remains open. Desktop alerts are not background Web Push.

Students can generate a one-use recovery code after confirming their current password. Only its hash is stored. Replacing a code invalidates the old code, and password recovery consumes it atomically and revokes existing sessions. Save the code privately; it is not retrievable later. This provides recovery without requiring an email sender. Email verification still needs a configured mail provider.

`MONITOR_URL=https://your-app.example npm run monitor` performs a read-only health/latency check and exits nonzero on failure. Run it from an operator-controlled monitoring system. This CLI is not an activated external uptime-alert service. Personal exports are not a replacement for consistent full-database backups or restore drills.

Academic sources can be scoped to AKTU course, exact branch name, year of study and semester. This supports all profiles without claiming that every AKTU syllabus has already been verified or imported.

The official AKTU server currently times out when contacted from Render Singapore. On an empty feed, the app can load 100 actual circular records packaged in `server/data/aktu-snapshot.json`, fetched directly from the permitted official source on November 14, 2026. The notification screen explicitly shows the snapshot fetch time and identifies it as a dated copy, not live synchronization. Failed source requests retry after five minutes while the service is awake. A successful live import supersedes this fallback; reviewed notices are preserved. Update the snapshot through the official adapter when needed, never by inventing notices or publication dates.

The owner selected a limited free pilot. `PILOT_MODE=true` makes the testing status explicit in the interface. Email verification and delivery of password-recovery messages are optional during this pilot; email addresses are not treated as verified identity. AI still requires a signed-in account and is rate-limited, with a small fixed pilot enrollment cap. For a public production rollout, disable pilot mode and configure verification/recovery email delivery.

Free Render services can sleep or hit shared workspace usage limits, so there is no always-on or real-time availability guarantee. Source imports run only while the process is awake. Atlas free storage is limited and does not include the production backup/restore setup required by the release gates. Do not rely on this pilot for critical records. Monitor storage and export/back up records before increasing enrollment. No paid upgrade is authorized by the pilot selection.

# SkillBridge

SkillBridge connects professional portfolios, demonstrated skills, verified credentials, genuine jobs and freelance work. The app supports Nigeria-first profile defaults and NGN pricing.

## Run the full application

Requires Node.js 24+ and a host with persistent disk. Optional PDF text extraction uses Poppler's `pdftotext` binary.

```sh
npm ci
npm run build
npm run serve
```

The launcher starts the Next.js server, fetches the checksum-pinned local Qwen2.5 model when needed, starts an internal inference server, and refreshes official employer listings on startup and every six hours. The app listens on port 3000 by default. Users access AI through the application without installing a model. For development, run `npm run dev` and optionally run `npm run ai` separately with the AI settings from `.env.example`. For administration, create a regular account then run `npm run admin:grant -- <account-email>` against the application's data directory.

The production server requires a canonical HTTPS origin in `PUBLIC_APP_URL` for signed provider callbacks and shareable credential URLs. Use a single application host for SQLite with a persistent data directory and backups. A dedicated model host is supported through an OpenAI-compatible `AI_BASE_URL`. Put a remote model behind private networking or authenticated HTTPS. Without a model, interviews use documented turn-based rules and career guidance uses profile evidence.

## Vercel preview

The Vercel build serves a read-only catalog using a snapshot of official employer listings. Refresh the snapshot with `npm run sync:jobs -- --snapshot` before deploying an updated catalog. User writes and payment callbacks return 503 in this mode. The preview uses Vercel Deployment Protection. Production use on Vercel needs a persistent database adapter, private file storage and a reachable AI service. Ephemeral function storage is unsuitable for accounts and resumes.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The Playwright suite uses an isolated SQLite database and Chromium. Set `CHROMIUM_PATH` if Chromium is installed elsewhere. It exercises registration and code recovery, session invalidation, public profile consent, resume authorization, quiz scoring and QR verification, interview submission, job applications, talent search, proposals, contracts, messaging, admin access, and payment webhook signature rejection.

## Data and providers

- The schema in `lib/schema.sql` defines relational keys, constraints, indexes and storage. SQLite access is authorized by the application. It does not provide PostgreSQL RLS.
- Employer jobs come from official Greenhouse boards. The sync records verification timestamps and deactivates listings that are removed from a successfully fetched board. Imported application links open the official listing without recording a SkillBridge application.
- OAuth is enabled only when Google or LinkedIn client credentials and `PUBLIC_APP_URL` are set. The callback is `/api/oauth/<provider>`. Account recovery works with a one-time recovery code. Transactional email is not configured.
- Paystack supports one-time NGN plan checkout when configured. Register `/api/paystack/webhook` with Paystack. The backend checks the signature and re-verifies amount, reference, currency and status with Paystack before activating a plan. Marketplace escrow, payouts and Stripe are outside this implementation.
- The uploaded resume backend can use project-scoped private Vercel Blob when `BLOB_READ_WRITE_TOKEN` is present on a full-stack host. Resume files are private and limited to supported file signatures and 5 MB. PDF text extraction is optional and never publishes anything. Add a managed malware scanner before accepting production uploads at scale.
- Interviews use consent-based browser transcription and speech playback where supported. Submitted transcripts are persisted; SkillBridge does not store audio. Written, practical and interview assessments route to a human reviewer. No untrusted code is executed.

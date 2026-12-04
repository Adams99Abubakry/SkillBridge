# SkillBridge

SkillBridge connects role-based skills assessments, professional portfolios, verifiable credentials, job discovery, and freelance work. It starts with Nigeria-first profiles and NGN pricing.

## Run the full app

Requires Node.js 24+. A standalone host needs persistent disk. Optional PDF extraction uses Poppler's `pdftotext` binary.

```sh
npm ci
npm run build
npm run serve
```

The launcher starts Next.js, checks official job feeds every 15 minutes, and starts a local Qwen2.5 inference service. The model downloads with a pinned checksum. Users access AI through the application. A separate OpenAI-compatible `AI_BASE_URL` and `AI_MODEL` can host inference instead. Without an AI host, interview practice uses answer-dependent follow-ups and the career assistant uses profile-based guidance.

## Vercel deployment

Vercel uses the existing private Blob store for this pilot. An application-encrypted SQLite snapshot holds relational state. Writes conditionally replace the object using its ETag. Separate state paths isolate production and preview. Private resume files have separate object keys and authorization checks. Keep the server-side `SKILLBRIDGE_STATE_KEY` available for backups and restores. Losing it makes the stored database unreadable.

Vercel Cron checks official opportunity feeds daily. Job and marketplace visits can start a background refresh once the previous check is at least 15 minutes old. Direct projects and verified-employer listings appear as soon as they are published. External coverage depends on the approved sources in `lib/job-feeds.ts` and when each employer publishes changes. To regenerate the catalog snapshot, run `npm run sync:jobs -- --snapshot`.

The hosted store is scoped to pilot traffic and has a 32 MB database limit. Higher write concurrency, larger datasets, PostgreSQL RLS, and automated backups require a managed relational database. The hosted deployment uses browser speech services and profile-based interview and career guidance until it has an AI endpoint.

## Accounts and roles

Register with a password, save the one-use recovery code, and select a target field on your profile. Assessments require an account. The catalog is assigned by career field, with randomized quiz questions and varied case scenarios. Written, practical and interview assessments require human review. The career profile and job filters influence job ranking. Verified credentials reflect completed assessments, while declared profile skills remain separate.

On the standalone host, an operator can grant the initial admin role with `npm run admin:grant -- <account-email>`. Hosted admin bootstrap requires an operator with access to the deployment state.

## Provider details

- Google and LinkedIn buttons appear when client credentials are configured. Provider callbacks use `/api/oauth/<provider>`. Email/password and recovery codes work independently. Transactional email has no connected provider.
- Paystack can support verified one-time NGN plan payments when configured. The webhook re-verifies amount, reference, status and currency. Escrow, payouts and Stripe are outside this implementation.
- Resumes are private, limited to 5 MB, and verified by file signature. The app never publishes extracted material. Scale-up requires a managed file scanner.
- Speech recognition requires consent. The app saves submitted text and leaves audio processing to the browser. The interview can also be completed entirely by typing.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` to verify the app. Tests run against isolated data and Chromium, configured with `CHROMIUM_PATH` if necessary.

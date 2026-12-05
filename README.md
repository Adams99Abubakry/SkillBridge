# SkillBridge

SkillBridge connects role-based skills assessments, professional portfolios, verifiable credentials, job discovery, and freelance work. It starts with Nigeria-first profiles and NGN pricing.

## Run the full app

Requires Node.js 24+. A standalone host needs persistent disk. Optional PDF extraction uses Poppler's `pdftotext` binary.

```sh
npm ci
npm run build
npm run serve
```

The launcher starts Next.js, checks official job feeds every 15 minutes, and starts a local Qwen2.5 inference service. The model downloads with a pinned checksum. Users access AI through the application. A separate OpenAI-compatible `AI_BASE_URL` and `AI_MODEL` can host inference instead. The separate career assistant uses profile-based guidance when no generative model host is configured.

## Vercel deployment

Vercel uses the existing private Blob store for this pilot. An application-encrypted SQLite snapshot holds relational state. Writes conditionally replace the object using its ETag. Separate state paths isolate production and preview. Private resume files have separate object keys and authorization checks. Keep the server-side `SKILLBRIDGE_STATE_KEY` available for backups and restores. Losing it makes the stored database unreadable.

Vercel Cron checks official opportunity feeds daily. Job and marketplace visits can start a background refresh once the previous check is at least 15 minutes old. Direct projects and verified-employer listings appear as soon as they are published. External coverage depends on the approved sources in `lib/job-feeds.ts` and when each employer publishes changes. To regenerate the catalog snapshot, run `npm run sync:jobs -- --snapshot`.

The hosted store is scoped to pilot traffic and has a 32 MB database limit. Higher write concurrency, larger datasets, PostgreSQL RLS, and automated backups require a managed relational database. Voice assessments use a credential-free MobileBERT model for semantic answer evaluation. The server downloads the pinned ONNX weights and verifies their checksum. No model provider receives the transcripts. For offline server use, set `SKILLBRIDGE_INTERVIEW_MODEL_DIR` to a directory containing `model.onnx`, `tokenizer.json`, and `tokenizer_config.json` from the revision pinned in `lib/interview-model.ts`.

## Accounts and roles

Register with a password, save the one-use recovery code, and select a target field on your profile. Assessments require an account. Assessments are spoken interviews assigned by career field. The interviewer uses semantic evidence checks to decide whether to ask a follow-up. A human reviewer makes the final credential decision. The career profile and job filters influence job ranking. Verified credentials reflect completed assessments, while declared profile skills remain separate.

On the standalone host, an operator can grant the initial admin role with `npm run admin:grant -- <account-email>`. Hosted admin bootstrap requires an operator with access to the deployment state.

## Provider details

- Google and LinkedIn buttons appear when client credentials are configured. Provider callbacks use `/api/oauth/<provider>`. Email/password and recovery codes work independently. Transactional email has no connected provider.
- Paystack can support verified one-time NGN plan payments when configured. The webhook re-verifies amount, reference, status and currency. Escrow, payouts and Stripe are outside this implementation.
- Resumes are private, limited to 5 MB, and verified by file signature. The app never publishes extracted material. Scale-up requires a managed file scanner.
- Speech recognition requires consent. The app saves submitted text and leaves audio processing to the browser. Use a browser with Speech Recognition and speech synthesis support, such as a current Chrome or Edge installation, with microphone access. Captions are optional and read-only. The software track includes a JavaScript code exercise executed in a memory- and time-limited QuickJS sandbox inside a dedicated browser worker. Code is shared for review only when the candidate selects the attachment option.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` to verify the app. Tests run against isolated data and Chromium, configured with `CHROMIUM_PATH` if necessary.

## Application eligibility and identity badges

Members unlock applications after a completed assessment receives a final score of 80% or higher. The application endpoint and the redirect to an official employer site both check eligibility. Browsing and saving jobs remain open.

Identity verification is separate from assessment eligibility. Members use **Identity verification** in the workspace to provide a government photo ID and two camera captures. An admin reviewer checks the document, profile name, face match, and requested head turn. The **Verified User** badge appears on public profiles when the photo ID is approved. A separate Face Verified badge follows face approval.

Assign a trusted administrator before accepting identity submissions. The admin CLI can operate on either standalone storage or the hosted snapshot when run with the authorized storage environment and the intended `VERCEL_ENV`. Reviewer access is limited to pending, unexpired submissions. Hosted images are encrypted and stored as private objects with a 14-day expiry. Review decisions, name changes, and withdrawals remove evidence access and schedule image deletion. The review process is a human photo comparison and does not provide certified liveness.

For instant verification, configure a Didit user-verification workflow with photo ID, selfie liveness and face matching. Set `DIDIT_API_KEY`, `DIDIT_WORKFLOW_ID`, and the app's canonical `PUBLIC_APP_URL`. For real-time updates, send `status.updated` webhooks to `/api/identity/didit` and set `DIDIT_WEBHOOK_SECRET`. The app also checks the authenticated provider API after the user returns and never trusts the status in the redirect URL. The Verified User badge requires an approved document with the matching profile name. The Face Verified badge additionally requires approved liveness and face-match checks. The app stores the session reference and result, while the provider handles the images.

## Transactional email with Brevo

1. In Brevo settings, open **Senders, Domains & Dedicated IPs → Senders → Add a sender**. Set the name to **SkillBridge** and verify an email address you control. Brevo may substitute a managed From address when the sender uses a free mailbox domain.
2. In **SMTP & API → API Keys**, generate a key for SkillBridge. In **Vercel → SkillBridge → Settings → Environment Variables**, set these Production variables:

   | Variable | Value |
   | --- | --- |
   | `BREVO_API_KEY` | The Brevo API key, stored as sensitive |
   | `BREVO_SENDER_EMAIL` | The exact email address listed under verified senders |
   | `EMAIL_CODE_SECRET` | A separate random secret, stored as sensitive. Generate one with `openssl rand -hex 32` if the project has no existing value. |

3. Verify that `PUBLIC_APP_URL` is the public HTTPS SkillBridge address. Deploy again after saving the variables.
4. Open registration, enter an inbox you control, and select **Create account**. Look for the branded email, then enter its six-digit code. Verification starts automatically when the sixth digit is entered. Brevo shows the delivery result under **Transactional → Logs**.

Users can verify an existing account address and manage optional alerts and reminders under **Notifications**. Verified addresses receive password-change and reset notices. Email recovery codes and saved recovery codes both work on the recovery page. The existing daily Vercel job queues reminders for pending milestones due today or tomorrow in Lagos time and dispatches queued mail. It uses the existing `CRON_SECRET`.

The email HTML is generated in `lib/brevo.ts` and the logo is served at `/email-logo.png`.

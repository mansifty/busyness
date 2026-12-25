# Busyness

Busyness is a private, paid senior business analyst and growth strategist for growing
companies. It turns one month of real numbers into a boardroom-ready review: which
products lose money after all costs, corrected KPIs, a 14-day action plan, a marketing
engine, and a read-only client link.

- **Stack:** Bun + TypeScript server, React 19 frontend, SQLite (encrypted at rest),
  optional AI providers (Gemini / OpenAI), optional Stripe, Resend email, Bland AI
  outbound calling, Google Sheet sync.
- **Access model:** paid only. Growth Diagnostic $497 one-time (7 days). Boardroom
  Partner $997/month (30 days). Bank transfer + OTP unlock, or Stripe.

## Quick start (local)

1. Install Bun: https://bun.sh
2. Copy env file: `cp .env.example .env.local`
3. Set at least `APP_ENCRYPTION_KEY` (run `openssl rand -base64 32`).
4. Install deps: `bun install`
5. Build frontend: `bun run build`
6. Start server: `bun run start` (or `bun run dev` to build + start)
7. Open http://127.0.0.1:3000

## Scripts

- `bun run build` — build frontend into `public/`
- `bun run start` — run server
- `bun run dev` — build then run
- `bun run typecheck` — TypeScript check
- `bun test` — unit tests (financial formulas)
- `./scripts/backup.sh` — back up the SQLite database

## Environment

See `.env.example`. In production (`NODE_ENV=production`) you must set
`ADMIN_UNLOCK_CODE` and provide bank/payment details. The app refuses to start
without the encryption key.

## AgentMail agent inbox

AgentMail gives Busyness its own email inbox. When `AGENTMAIL_API_KEY` is set, the
report, alert, membership and OTP emails send from that inbox, and the agent answers
inbound replies. Set `AGENTMAIL_WEBHOOK_SECRET` (the `whsec_...` signing secret from
AgentMail) and point an AgentMail webhook for `message.received` at
`${APP_URL}/api/webhooks/agentmail`. Set `AGENTMAIL_INBOX` to reuse an existing inbox.

## Google Sheet sync

To keep all client records in your own Google Sheet, follow
`integrations/google-sheet/README.md`. Paste `integrations/google-sheet/Code.gs` into
an Apps Script project, set the `SHEET_KEY` script property, and deploy with
"Who has access: Anyone". Then set `GOOGLE_SHEET_WEBHOOK_URL` and `GOOGLE_SHEET_KEY`
in `.env.local`.

## Security notes

- Business data is encrypted at rest with AES-256-GCM, scoped per owner.
- Password reset tokens are single-use and atomic.
- Share links can be revoked and regenerated.
- Account deletion cancels live Stripe subscriptions first.
- Admin and payment events are written to an `audit_log` table.
- CSV exports guard against formula injection.

## Launch checklist

- [ ] Set production env vars (`NODE_ENV=production`, `APP_URL`, bank details, email)
- [ ] Verify Resend domain and `EMAIL_FROM`
- [ ] Run `bun run typecheck && bun test && bun run build`
- [ ] Back up the database: `./scripts/backup.sh`
- [ ] Deploy (Dockerfile / render.yaml included)
- [ ] Test OTP email, payment unlock, share link, account deletion end-to-end

## License

MIT
EOF
echo done
Configuration

Add the environment variables from `.env.example` to a local `.env` file or your deployment platform. Important keys:

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` — Supabase project values.
- `RESEND_API_KEY` and `EMAIL_FROM` — required to send emails, including login codes, via Resend.
- `DELIVERY_API_KEY` and `DELIVERY_WEBHOOK_SECRET` — delivery provider credentials.
- `SENTRY_DSN` — optional, set to enable Sentry error reporting.
 - `EMAIL_WEBHOOK_SECRET` — optional, used to verify inbound email webhook signatures.
 - `SUPABASE_SERVICE_ROLE_KEY` — optional server-side Supabase key for webhook-driven DB updates (keep secret).

Resend

1. Create a Resend account, verify your domain under Domains, and create an API key with `Sending access`.
2. Set `RESEND_API_KEY` and `EMAIL_FROM` (an address on that domain) in your environment.
3. In local dev, the app calls `/api/send-seller-email` from the client after submitting a seller application. The endpoint uses `RESEND_API_KEY` and `EMAIL_FROM` to send mail.

Sentry

1. Install Sentry SDK locally if you want client-side error reporting:

```
npm install @sentry/browser
```

2. Set `SENTRY_DSN` in your environment. The app dynamically imports `@sentry/browser` and initializes it when `SENTRY_DSN` is present.

Local testing

- Start dev server: `npm install && npm run dev`
- Submit a seller application to exercise the upload flow and the `/api/send-seller-email` endpoint.

Notes

- The repo includes a placeholder `src/lib/sentry.ts` that dynamically imports the Sentry SDK if `SENTRY_DSN` is set.
- If you prefer to avoid installing the Sentry package today, leave `SENTRY_DSN` empty and the app will skip initialization.
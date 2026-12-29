# HackAugie 2026–2027 Website

Public website for HackAugie. It shares event information and handles participant sign-up.

The site plan, sitemap, registration fields, tech stack, milestones and open questions are in **[PLAN.md](./PLAN.md)**.

## Run it locally

You need Node.js 24 and Java 25 or newer (for the Firestore emulator). No Google account is needed.

```sh
npm install
cp .env.example .env.local
npm run emulator   # in one terminal
npm run dev        # in another
```

| Command | Does |
|---|---|
| `npm test` | Starts the emulator and runs all tests. Stop `npm run emulator` first; both use port 8080 |
| `npm run test:e2e` | Fills in the form in a real browser. Run `npx playwright install chromium` once first. Also uses port 8080 |
| `npm run typecheck` | Checks types |
| `npm run build` | Production build |

## Backend

- `POST /api/apply` takes the form as JSON plus a `turnstileToken`. The fields are in `src/server/validation/application.ts`. Turnstile tokens work once, so the form must get a new one after any error.
- `GET /api/schools?q=` suggests schools from [MLH's list](https://github.com/MLH/mlh-policies/blob/main/schools.csv), saved in `src/server/schools.json`.
- `POST /api/tasks/resend-emails` retries unsent confirmation emails. Cloud Scheduler calls it every hour.
- `GET /api/health` returns `{"ok":true}`.
- Settings are listed in `.env.example`.

## Deployment

Merging to `main` deploys to Cloud Run. Setup steps are in [DEPLOY.md](./DEPLOY.md).

## Container

```sh
docker build -t hackaugie-web .
docker run --rm -p 8080:8080 hackaugie-web
```

This is the image for the Cloud Run `web` service. It holds no settings or keys; Cloud Run supplies them. Saving an application needs Firestore, so use `npm run dev` for local work on the form.

# HackAugie 2026–2027 Website — Plan

The site has two jobs:

1. **Share information.** Tell students what HackAugie is, when and where it happens, who can come, and what to expect.
2. **Sign people up.** Collect registrations from participants, and later from mentors, judges, volunteers and sponsors, in a form organizers can actually manage.

Everything below follows from those two jobs. Sections marked **❓ Decision** need input from the organizing team.

## Stack at a glance

| Layer | Choice |
|---|---|
| **Hosting / runtime** | **Google Cloud Run.** The whole site (pages + backend) runs as containers on Cloud Run: a public `web` service and a separate `admin` service |
| **Language** | **TypeScript everywhere**: frontend and backend, on **Node.js** (LTS) |
| **Frontend** | React components + Tailwind, inside **Next.js** (§4a) |
| **Backend** | TypeScript server routes inside the same framework (Next.js route handlers), running in the same Cloud Run container. No separate API server (§4b) |
| **Database** | **Firestore** (Native mode), accessed from the server with the official Node.js client; **Zod** schemas define the data (§4c) |
| **Email** | **Resend** (automated emails); **Cloudflare Email Routing** (team inbox) |
| **Admin access** | Google **Identity-Aware Proxy** in front of the `admin` Cloud Run service |
| **CI/CD** | **GitHub Actions** → Artifact Registry → Cloud Run |
| **Domain / DNS** | Registered at **GoDaddy**; DNS at **Cloudflare** |

## 0. Decisions so far (updated 2026-12-28)

| Topic | Decision |
|---|---|
| Eligibility | Open to students from other schools, not only Augustana |
| Capacity | No cap and no waitlist |
| MLH | MLH member event. The MLH Code of Conduct, MLH data-sharing checkboxes and MLH trust badge are required |
| Cloud | **Google Cloud (GCP)**. A credit grant from Google is **being requested** (not yet received). The GCP project is not created yet |
| Hosting | **Google Cloud Run** runs everything: the public site, its backend and the admin app, as containers (see §4) |
| Backend language | **TypeScript on Node.js**, the same language as the frontend (see §4b) |
| Sign-up | A form on the site that writes to a GCP database (see §4) |
| Database | **Firestore**, chosen over Cloud SQL to save money: Cloud SQL bills around the clock, while Firestore bills per use and should fit in its free tier (see §4c) |
| Email | **Resend** free tier (3,000/month, 100/day), sending from the club domain. Decision emails go out in daily batches |
| Team inbox | **Cloudflare Email Routing** (free): `hello@` etc. forward to organizers' inboxes; replies sent as `hello@` through Gmail "Send mail as" using Resend SMTP |
| Domain / DNS | **`hackaugie.com`**, registered at **GoDaddy** (being transferred to the project lead's account). DNS moves to **Cloudflare** by changing the nameservers (needed for Email Routing; see `DEPLOY.md`) |
| Frontend framework | **Next.js**, chosen 2026-12-28 as the default in §4a |
| Age | The form asks for age (MLH requires it) and accepts ages 13–99. ❓ The policy for under-18s is still undecided |
| Photo release | An answer is required; "no" doesn't stop anyone applying |
| Repeat applications | The first one is kept, and the applicant sees the same thank-you response |
| Repo/org admin | The project lead controls the GitHub org |

### Key dates (from the HackAugie 2027 Timeline spreadsheet; weeks start on Sunday)

| When | Milestone |
|---|---|
| Oct 25 – Nov 7, 2026 | Branding |
| Nov 1 – Nov 14 | Date + venue decided |
| Nov 22 | MLH |
| **Nov 8 – Jan 2** | **Main website + application form built** |
| Dec 6 | Media posting timeline; mentor outreach begins |
| **Jan 3, 2027** | **Website live, registration opens** |
| Jan 31 – Feb 20 | Applicant review |
| Mar 14 – Mar 28 | Applications close |
| Apr 11 | Setup, live media |
| **Week of Apr 25, 2027** | **Event day** (exact date TBD) |
| May | Sponsor thank-you, recap post/video, debrief |

The "Applicant review" step means sign-up is an **application** that organizers accept or reject, not first-come registration. **Confirmed:** organizers accept or reject each applicant, and the site sends acceptance and rejection emails.

---

## 1. Audiences

| Audience | What they need from the site |
|---|---|
| Prospective participants (students) | What, when, where, eligibility, cost (free?), how to sign up, what to bring |
| Registered participants | Schedule, rules, team formation, Discord/Slack link, updates, day-of logistics |
| Mentors / judges / volunteers | What they'd do, time commitment, sign-up |
| Sponsors | Why sponsor, tiers, contact |
| Organizers (internal) | An easy way to edit content and view or export registrations |

## 2. Sitemap

```
/                 Home: hero, date/location, primary "Apply" button, short pitch
/about            What a hackathon is, who it's for, beginner-friendly messaging
/schedule         Event timeline (published as it firms up)
/tracks           Themes / prize categories (optional, can live on /about at first)
/faq              Eligibility, cost, teams, food, overnight, accessibility, what to bring
/apply            Hacker application form
/apply/thanks     Confirmation and next steps (join Discord, add to calendar)
/get-involved     Mentor / judge / volunteer sign-up
/sponsors         Sponsor logos and a link to the sponsorship packet / contact
/code-of-conduct  Required for any hackathon (adapt the MLH Code of Conduct)
/contact          Email plus socials
```

Phase 1 needs only **Home, FAQ, Apply, Code of Conduct**. Everything else can follow.

## 3. Registration: what to collect

Keep the form short. Each extra field costs sign-ups.

**Required**
- Full name
- School email (to verify eligibility)
- School / university
- Year (First-year, Sophomore, Junior, Senior, Grad, Other)
- Major
- Programming experience level (None / Beginner / Intermediate / Advanced)
- T-shirt size
- Dietary restrictions or allergies
- Code of Conduct agreement (checkbox)
- Photo/media release (checkbox)

**Optional**
- Pronouns
- Do you have a team? Teammates' names
- What are you hoping to build or learn?
- Accessibility needs
- How did you hear about HackAugie?
- GitHub / LinkedIn / portfolio
- Emergency contact (only if the event runs overnight; may be needed for school policy)

**Required for MLH events**
- Agreement to the MLH Code of Conduct
- Agreement to share application data with MLH (MLH Privacy Policy and Contest Terms)
- Optional opt-in to MLH emails
- Age, phone number, country of residence and level of study, which [MLH requires member events to collect](https://guide.mlh.com/general-information/managing-registrations/registrations)

Open to other schools, no cap, no waitlist (decided). ❓ **Decision:** Is there an age minimum (18+)? Do you need to collect anything about travel?

**Privacy:** Collect only what's needed, state on the form how the data is used, and delete it after the event.

## 4. Technical approach

### Recommendation

- **Site:** TypeScript + React components, using **Next.js** (see §4a). It runs as a container on Cloud Run, and content (FAQ, schedule, sponsors) lives in Markdown/JSON files that non-developers can edit through GitHub's web editor.
- **Hosting:** **Google Cloud Run** for everything. No Vercel, Netlify, GitHub Pages or Firebase Functions.
- **Backend:** TypeScript on Node.js, inside the same framework and container as the site (see §4b).
- **Styling:** Tailwind CSS, or plain CSS with a small set of design tokens (colors, fonts) using Augustana-adjacent branding.
- **Domain:** `hackaugie.com`.

### Google Cloud architecture

```
GitHub (main / PRs)
   │  GitHub Actions: build container → Artifact Registry → deploy
   ▼                 (keyless auth via Workload Identity Federation)
Cloud Run "web" ──── public site + POST /api/apply ──► Firestore
   │                                                       ▲
   │ custom domain (Firebase Hosting rewrite               │
   │  or Cloud Run domain mapping)                         │
Cloud Run "admin" ── behind Identity-Aware Proxy ──────────┘
                     (organizer Google accounts only)
Secret Manager ───── email-provider API key
Resend ───────────── confirmation + decision emails
```

| Job | Service | Notes |
|---|---|---|
| Site + form API | **Cloud Run** (`web` service) | One container. Scales to zero when idle. Keep the minimum at 0 instances to stay in the free tier; an always-on instance avoids slow first loads but costs roughly $10/month. Cap the maximum at about 5 to limit surprise costs |
| Organizer review | **Cloud Run** (`admin` service) + **Identity-Aware Proxy** | IAP limits access to a list of organizer Google accounts, so the app needs no login code. Lists, filters, sets accepted/rejected, exports CSV |
| Database | **Firestore** (Native mode) | No server to run and no idle cost. Cloud Run signs in with its service account, so there is no database password. Scheduled backups and delete protection on. See §4c |
| Container images | **Artifact Registry** | Add a cleanup policy that deletes old images, so storage stays small |
| PR previews | Cloud Run **revision tags** | Each PR is deployed as a tagged revision that gets its own URL and no live traffic |
| Custom domain + CDN | **Firebase Hosting** rewrite to Cloud Run *(recommended)*, or Cloud Run domain mapping | Firebase Hosting gives free SSL and caches the static pages |
| Secrets | **Secret Manager** | Email API key; never committed to the repo |
| Email | **Resend** (decided), sending from the club's own domain | GCP has no built-in transactional email service. See §4d |
| Cost safety | **Billing budget alerts** | Start with a $10 alert (§10); any charge near that means something is misconfigured |

**Estimated cost:** about $0–2/month for Google Cloud at our size (hundreds of applications), down from about $15–30/month with Cloud SQL. Cloud Run and Firestore should both stay within their free tiers; backups, the preview database and stored container images may add a few cents. The domain (about $10–15/year) is separate.

**The credit is no longer a blocker:** the project can launch without it. A billing account is still required. If the credit arrives, it covers any small charges and optional extras such as an always-on instance.

**Credit checklist (once granted):** Confirm the amount, the **expiry date** (it must cover the event in April and the cleanup in May), which billing account it's applied to (a club-owned one, with at least two organizers as owners), and whether it excludes any services.

**Fallback:** If the form isn't ready by Jan 3, `/apply` can link to a Tally form temporarily.

**Possible later addition:** "Log in with MLH" (MyMLH), so applicants sign in with their MLH account, which pre-fills their profile. It requires MLH OAuth approval.

### 4a. Frontend framework: Next.js

**Decided 2026-12-28: Next.js.** The comparison below is kept for reference.

The design team's vision for the site decides between two frameworks. Everything else in this plan (GCP, Cloud Run, Firestore, Resend, Cloudflare, the IAP-protected admin) is the same either way.

| | **Option 1: Astro + React components** | **Option 2: Next.js** |
|---|---|---|
| Choose it when the design is… | Rich but **self-contained**: an animated or 3D hero, scroll-triggered section reveals, animated SVG/Lottie, page transitions | **One connected experience**: a single 3D scene or scroll story spanning the whole page, elements morphing between sections, shared animation state |
| How the visuals are built | Static HTML pages; the animated parts are React components (GSAP, Motion, React Three Fiber, Lottie). Page transitions use Astro's built-in View Transitions | The whole page is React, so any component can coordinate with any other |
| Phone performance | Better: only the animated parts load JavaScript | Needs care: more JavaScript ships by default |
| Later app features (applicant sign-in, RSVP, check-in) | Possible, but awkward as they grow | Natural fit |
| Familiarity for contributors | Less known | Most widely known React framework |

**Default:** If the design team has no strong preference, or the site will also get app features (sign-in, RSVP, check-in), choose **Next.js**. If the design is mostly a fast, polished information site with a few animated showpieces, choose **Astro**.

**How to decide:** The design team shares 2–3 reference sites and a rough sketch of the Home page. Web and design leads pick the framework together by **M0b (Nov 29)**. The skeleton (M1) starts after that.

**Rules for visuals (either option):**
- Respect `prefers-reduced-motion`: turn off or simplify animations for visitors who ask for less motion.
- Performance budget: the Home page should score 90+ on Lighthouse mobile performance and become usable within about 3 seconds on a mid-range phone over 4G. Load heavy 3D or video only after the main content.
- Every animation must leave the content readable and the "Apply" button usable, including with JavaScript turned off for content pages.
- Provide a static fallback image for 3D/WebGL scenes on devices that can't run them.

### 4b. Backend (TypeScript on Node.js)

The backend is written in **TypeScript** and runs on **Node.js** (current LTS) inside the Cloud Run containers. It's the same language as the frontend, so anyone on the web team can work on either side, and types are shared between the form and the database.

**Where it lives:** in the same project as the pages, not in a separate API server.
- **Next.js:** route handlers in `src/app/api/*/route.ts` and server actions.

| Concern | Tool |
|---|---|
| Database access | **`@google-cloud/firestore`**, the official Node.js client, used only on the server |
| Input validation | **Zod**: one schema validates the form in the browser and again on the server, and defines the TypeScript types for stored documents |
| Email | **Resend** Node SDK, with email templates written as React components (**React Email**) |
| Spam protection | Cloudflare **Turnstile** (free) on the application form, plus per-IP rate limiting |
| Secrets | Read from environment variables, which Cloud Run fills from **Secret Manager** |
| Logging | Structured JSON logs to stdout, which **Cloud Logging** collects automatically |
| Tests | **Vitest** for unit tests; **Playwright** for end-to-end tests of the application flow |

**Main backend routes (first version)**

| Route | Service | Does |
|---|---|---|
| `POST /api/apply` | `web` | Validates the application, saves it, sends the "application received" email |
| `POST /api/tasks/resend-emails` | `web` | Retries unsent confirmation emails. Called every hour by Cloud Scheduler; nobody else can use it |
| `GET /api/health` | `web`, `admin` | Health check for Cloud Run |
| `GET /admin/applications` | `admin` | List and filter applications |
| `POST /admin/applications/:id/decision` | `admin` | Set accepted or rejected, records the reviewer from IAP |
| `POST /admin/emails/send-decisions` | `admin` | Sends pending decision emails, up to 100/day (Resend free tier) |
| `GET /admin/export.csv` | `admin` | CSV export, including the MLH data-sharing export |

**Why not a separate backend** (e.g. Python/FastAPI, Go or a standalone Express API): it would mean a second language, a second service to deploy and duplicated validation, for a backend that is a handful of routes. If something heavy is needed later, it can be added as its own Cloud Run service without changing the rest.

### 4c. Database details (Firestore)

- **Why Firestore over Cloud SQL:** cost. A Cloud SQL instance runs, and bills, around the clock. Firestore has no idle charge, and its free tier (1 GiB stored, 50,000 reads and 20,000 writes per day) is far more than hundreds of applications need.
- **What we give up:** no SQL, joins or built-in text search, and the database doesn't enforce columns or types. At this size the `admin` app can load all applications and search or filter them in memory (one read per application). Zod checks every document before it is written.
- **Setup:** one Firestore database in **Native mode**, in the same region as Cloud Run (`us-central1`). **The location can't be changed later.** Turn on delete protection and daily scheduled backups (backups aren't in the free tier, but cost cents at this size).
- **Access:** only the server talks to Firestore, using the Cloud Run service account; there is no password to store. The browser never connects directly, and Firestore security rules **deny all** client access.
- **One application per email:** Firestore has no unique columns, so the document ID is a SHA-256 hash of the trimmed, lowercased email. Saving with `create()` fails if that ID already exists, even if two submissions arrive at once.
- **Decisions:** set status and reviewer in a transaction, so two organizers can't silently overwrite each other.
- **Schema changes:** no migration step in deploys. New fields are optional or have defaults in the Zod schema; larger changes use a one-off script kept in the repo. Any composite indexes live in `firestore.indexes.json` and are deployed by the workflow.
- **Environments:** production uses the `(default)` database, which gets the free tier. PR previews use a separate `preview` database (no free tier, but cents at most) under **their own service account with access to that database only**. PR previews must never touch real applicant data.
- **Local development and tests:** the **Firestore emulator** (needs Java; no Google account or cost).
- **Ad-hoc queries:** organizers with access can browse and filter in the Firestore page of the Google Cloud console. For heavier analysis, use the CSV export in a spreadsheet. The `admin` app remains the normal review tool.

**Draft `applications` collection** (one document per applicant)

| Field | Type | Notes |
|---|---|---|
| *(document ID)* | string | SHA-256 hash of the normalized email |
| `createdAt`, `updatedAt` | timestamp | |
| `firstName`, `lastName` | string | |
| `email` | string | Trimmed and lowercased |
| `school`, `major` | string | |
| `levelOfStudy` | string (fixed list) | MLH list (high school, undergraduate, graduate, …) |
| `graduationYear` | number | |
| `country` | string | MLH requires country of residence |
| `age` | number | Required by MLH (age, not date of birth). The form accepts 13–99; the under-18 policy is undecided |
| `phone` | string | Required by MLH |
| `experience` | string (fixed list) | none / beginner / intermediate / advanced |
| `shirtSize` | string (fixed list) | |
| `dietary`, `accessibility` | string or null | |
| `hasTeam`, `teammates` | boolean, string or null | |
| `goals`, `heardAbout`, `links` | string or null | |
| `cocAgreedAt`, `mlhShareAgreedAt` | timestamp | When each required agreement was given |
| `mlhEmailOptIn`, `mediaRelease` | boolean | |
| `status` | string (fixed list) | `submitted` → `accepted` / `rejected` / `withdrawn`; later `checked_in` |
| `reviewedBy`, `reviewedAt`, `reviewNotes` | string, timestamp, string (or null) | Organizer from IAP identity |

A small `emailLog` collection records each confirmation or decision email. Its document ID is the application ID plus the email type (e.g. `<id>_accepted`), created as `pending` before sending and marked `sent` afterwards. An hourly job retries confirmation emails that are still `pending`. Retries reuse that ID as Resend's idempotency key, so nobody gets emailed twice.

### 4d. Email

Two separate needs:

**1. Automated emails from the site** (application received, accepted, rejected, reminders)

| Provider | Free tier | Paid | Notes |
|---|---|---|---|
| **Resend** *(chosen)* | 3,000/month, **100/day** | ~$20/month | Simple API, good Node/TypeScript support, easy domain setup |
| Postmark | 100/month (testing) | ~$15/month | Best deliverability; account approval required |
| Brevo | 300/day | Paid plans | Also does newsletters |
| Mailgun | ~100/day | Paid plans | Mature, more complex |
| Amazon SES | Pay per use (~$0.10/1,000) | — | Cheapest, but it's AWS |

The 100/day limit matters on decision day. The admin app sends decisions in batches of up to 100/day, and the `emailLog` collection prevents duplicates. If a faster send is needed, pay for one month of Resend (~$20) around Feb 20.

**2. A team inbox** (e.g. `hello@` / `team@` on the domain, for sponsors and questions)

- **Cloudflare Email Routing** *(chosen)*: free forwarding to organizers' existing inboxes. Requires the domain's DNS to be on Cloudflare.
- **Zoho Mail** (free plan for a few users) or **Google Workspace** (~$7/user/month): a real shared mailbox.

**Domain setup:** Send automated mail from a subdomain (e.g. `mail.hackaugie.com`) with `noreply@` as the sender and `hello@` as the reply-to. Add SPF, DKIM and DMARC DNS records, which the provider gives you; university mail filters are strict without them. The domain is registered at **GoDaddy**; its nameservers point to Cloudflare, so DNS, email forwarding and the Resend records live in one place.

### Other integrations
- **Email updates:** Mailchimp / Buttondown free tier, or emails sent from the application database.
- **Calendar:** "Add to calendar" `.ics` link on Home and on the /apply/thanks page.
- **Analytics:** a privacy-friendly option (Plausible, or GoatCounter, which is free) to see where sign-ups come from.
- **Community:** Discord invite link shown after registration.

## 5. Project structure (proposed)

```
website/
├── src/
│   ├── app/              # one folder per route
│   ├── layouts/          # shared page shell (nav, footer, <head>)
│   ├── components/       # Hero, FAQItem, ScheduleTable, SponsorGrid, …
│   ├── app/api/          # backend routes
│   ├── server/           # backend logic: db/ (Firestore client, Zod schemas, queries), email/, validation/
│   ├── content/          # Markdown/JSON that organizers edit
│   │   ├── faq.md
│   │   ├── schedule.json
│   │   └── sponsors.json
│   └── styles/
├── admin/                # admin review area, deployed as the separate Cloud Run "admin" service
├── public/               # images, logo, favicon, sponsor logos
├── firestore.rules       # denies all direct browser access
├── firestore.indexes.json # composite indexes, if any are needed
├── Dockerfile            # container for the Cloud Run "web" service
├── .github/workflows/    # CI checks, PR preview deploys, production deploy to Cloud Run
├── PLAN.md
└── README.md             # how to run locally and how to edit content
```

## 6. Design notes

- Mobile first: most students will open the link from Instagram or a group chat.
- One obvious call to action ("Apply") above the fold on every page.
- Show the date, location and "free" in the hero.
- Use beginner-friendly language. Many students have never been to a hackathon.
- Meet WCAG AA contrast, use semantic HTML, label every form field, and make everything usable by keyboard.
- Support a dark mode if the brand allows it.
- Visual effects follow the rules in §4a (reduced motion, performance budget, fallbacks).

## 7. Milestones

| # | Target | Milestone | Contents |
|---|---|---|---|
| M0 | Nov 22 | Decisions + GCP setup | GCP project + billing account created, credit requested, domain bought, date/venue, logo |
| M0b | Nov 29 | Framework choice | Design team shares references + Home sketch; Astro or Next.js chosen (§4a) |
| M1 | Dec 6 | Skeleton | Project in the chosen framework, layout, nav/footer, Dockerfile, CI, deploy to Cloud Run, PR previews |
| M2 | Dec 13 | Content | Home, About, FAQ, Code of Conduct, Sponsors, Get Involved (placeholder copy is fine) |
| M3 | Dec 27 | Application form | `/apply` → Firestore, confirmation email, `admin` service behind IAP, CSV export |
| M4 | **Jan 3** | **Launch** | Site live on the real domain, applications open |
| M5 | Mar | Pre-event | Schedule, tracks/prizes, accepted-hacker info page, Discord |
| M6 | Apr 25 | Event & after | Live schedule, judging info, then winners/gallery and recap |

## 8. Open questions for the team

1. **Google credit** (nice to have, no longer blocking): Request submitted? When is a decision expected? Once granted: amount, expiry date, billing account, excluded services.
2. **GCP owners:** Who besides the project lead gets owner access to the GCP project?
3. **Domain name:** Decided: `hackaugie.com`. It is being transferred to the project lead's GoDaddy account, which blocks the nameserver change and email setup.
4. **Frontend framework:** Decided: Next.js (§4a).
5. **Inbox addresses:** Which addresses (`hello@`, `sponsors@`, …) and which organizers each forwards to?
6. Exact event date, venue, and whether it's overnight. The timeline puts this decision at Nov 1–14.
7. Age minimum (18+, or are minors allowed with a waiver?).
8. Travel reimbursement or buses for students from other schools? This affects the FAQ and possibly the form.
9. Branding (scheduled for Oct 25 – Nov 7): logo, colors, fonts.
10. Who reviews applications and needs access to applicant data?
11. Do mentors, judges and volunteers sign up through the site, and from when? Mentor outreach starts Dec 6.

## 9. Next steps

1. Create the GCP project and billing account (see §10), request the credit, and pick a domain.
2. Design team shares references and a Home sketch (Next.js is chosen).
3. Scaffold the project in Next.js with a Dockerfile and CI (M1).
4. Wire up GitHub Actions → Cloud Run deploys, then build content pages and the application form (M2–M3) ahead of the Jan 3 launch.

## 10. GCP project setup checklist

1. Create a **club Google account** (not a personal one) to own the project.
2. In the Google Cloud console, create a project (e.g. `hackaugie-2027`) and a **billing account**. A card is required even while usage is free; the credit is applied to this billing account once granted.
3. Add at least one other organizer as **Owner**.
4. Set a **budget alert** (e.g. $10) on the billing account.
5. Pick a region: `us-central1` recommended.
6. Create the **Firestore** database: Native mode, ID `(default)`, same region (permanent), delete protection on, daily backups scheduled.
7. Share the **project ID** and region so the deploy workflow can be configured. The workflow setup (Artifact Registry, Workload Identity Federation, service accounts) can then be scripted.

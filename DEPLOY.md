# Deploying the site

Every merge to `main` runs the checks, then deploys to Cloud Run. Until the setup below is done, only the checks run.

## Set up once

1. **Create the Google Cloud project and billing account**, with a budget alert (`PLAN.md` §10, steps 1–4). The script does steps 5–7.
2. **Run the setup script** as a project owner. The easiest place is [Cloud Shell](https://shell.cloud.google.com), which is already signed in:
   ```sh
   git clone https://github.com/HackAugie-2026-2027/website.git && cd website
   bash scripts/setup-gcp.sh YOUR_PROJECT_ID
   ```
   It uses `us-central1`. The database location can't be changed later.
3. **Create a Turnstile widget** in the Cloudflare dashboard. Under hostnames, add the `run.app` address the script printed, and `hackaugie.com`. The domain's DNS doesn't have to be on Cloudflare for this.
4. **Save the Turnstile secret key** in Google Cloud: Security > Secret Manager > `turnstile-secret-key` > New version. Never put it in GitHub, a chat or an email.
5. **Add the variables in GitHub:** Settings > Secrets and variables > Actions > Variables.
   - `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`: printed by the script
   - `TURNSTILE_SITE_KEY`: from the widget. It is public
6. **Deploy:** Actions > Deploy > Run workflow. Later merges deploy by themselves.

## Turn on email

1. In Resend, add the sending subdomain `mail.hackaugie.com` and create the DNS records it shows.
2. Save the Resend API key as a new version of the `resend-api-key` secret.
3. Add the GitHub variables `EMAIL_FROM` (`HackAugie <noreply@mail.hackaugie.com>`) and `EMAIL_REPLY_TO` (an inbox someone reads).
4. Run the Deploy workflow again.

Try to do this before opening applications. Anyone who applies earlier gets their confirmation within about an hour of email starting to work.

## Emails that didn't send

A Cloud Scheduler job retries unsent confirmation emails every hour, up to 50 at a time. To run it now: Cloud Scheduler > `resend-emails` > Force run.

If an email may have gone out but we never got an answer, it is retried for 23 hours, while Resend still blocks duplicates. After that its `status` in the `emailLog` collection becomes `unconfirmed` and it is left alone. Look for it in Resend's email list. If it isn't there, set `status` to `pending` and `unconfirmedSince` to null, and the next run sends it.

## DNS, with the domain at GoDaddy

`hackaugie.com` stays registered at GoDaddy. Its DNS moves to Cloudflare, because the team inbox (Email Routing) needs it:

1. Add the domain to a free Cloudflare account. Check that it copied every existing DNS record, especially any for email.
2. If DNSSEC is on at GoDaddy, turn it off first. Leaving it on can take the domain offline during the move.
3. In GoDaddy, replace the domain's nameservers with the two Cloudflare gives you. This can take up to a day or two.
4. From then on, edit DNS records in Cloudflare, not GoDaddy.

Connecting the domain to the site comes after the first deploy. Recheck `TRUSTED_PROXY_HOPS` then: if a proxy sits in front of Cloud Run, the wrong value makes all visitors share one rate limit.

## Undo a bad deploy

In Cloud Run, open `web` > Revisions > Manage traffic, and send 100% to the previous revision. New deploys won't go live until traffic is set back to the latest revision, so fix `main`, deploy, then switch it back.

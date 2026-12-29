#!/usr/bin/env bash
# Prepares a Google Cloud project for the site. Run once by a project owner;
# running it again is safe. Easiest in Cloud Shell (shell.cloud.google.com):
#
#   bash scripts/setup-gcp.sh PROJECT_ID [REGION]
#
# Creates no keys: GitHub signs in with short-lived tokens.
set -euo pipefail

PROJECT="${1:?Usage: setup-gcp.sh PROJECT_ID [REGION]}"
REGION="${2:-us-central1}"
# HackAugie-2026-2027/website. The ID can't be taken over the way a name can.
REPO_ID=1404879052

RUNTIME="web-runtime@$PROJECT.iam.gserviceaccount.com"
DEPLOYER="github-deployer@$PROJECT.iam.gserviceaccount.com"

gc() { gcloud --project="$PROJECT" --quiet "$@"; }
exists() { gc "$@" >/dev/null 2>&1; }
step() { printf '\n== %s\n' "$*"; }
# New service accounts can take a few seconds to become usable.
retry() {
  local try
  for try in 1 2 3 4 5; do
    "$@" >/dev/null && return
    sleep 5
  done
  echo "Failed: $*" >&2
  return 1
}

NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"

step "Turning on services"
gc services enable run.googleapis.com firestore.googleapis.com \
  firebaserules.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iam.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com \
  cloudscheduler.googleapis.com

step "Database (its location, $REGION, is permanent)"
exists firestore databases describe --database='(default)' ||
  gc firestore databases create --database='(default)' --location="$REGION" \
    --type=firestore-native --delete-protection
if [ -z "$(gc firestore backups schedules list --database='(default)' --format='value(name)')" ]; then
  gc firestore backups schedules create --database='(default)' \
    --recurrence=daily --retention=7d
fi

step "Database rules (deny all browser access)"
RULES_API="https://firebaserules.googleapis.com/v1/projects/$PROJECT"
rules_call() {
  curl -sS --fail-with-body -H "Authorization: Bearer $(gcloud auth print-access-token)" \
    -H "x-goog-user-project: $PROJECT" -H 'Content-Type: application/json' "$@"
}
RULESET="$(rules_call "$RULES_API/rulesets" -d '{"source":{"files":[{"name":"firestore.rules","content":"rules_version = '"'2'"'; service cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if false; } } }"}]}}' |
  sed -n 's/^ *"name": *"\(projects[^"]*\)".*/\1/p' | head -n 1)"
[ -n "$RULESET" ] || { echo "Could not create the database rules" >&2; exit 1; }
RELEASE="{\"name\":\"projects/$PROJECT/releases/cloud.firestore\",\"rulesetName\":\"$RULESET\"}"
if rules_call "$RULES_API/releases/cloud.firestore" >/dev/null 2>&1; then
  rules_call -X PATCH "$RULES_API/releases/cloud.firestore" -d "{\"release\":$RELEASE}" >/dev/null
else
  rules_call "$RULES_API/releases" -d "$RELEASE" >/dev/null
fi

step "Container images"
exists artifacts repositories describe web --location="$REGION" ||
  gc artifacts repositories create web --location="$REGION" --repository-format=docker
POLICY="$(mktemp)"
trap 'rm -f "$POLICY"' EXIT
cat >"$POLICY" <<'JSON'
[
  {"name": "delete-old", "action": {"type": "Delete"}, "condition": {"olderThan": "14d"}},
  {"name": "keep-recent", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 5}}
]
JSON
gc artifacts repositories set-cleanup-policies web --location="$REGION" \
  --policy="$POLICY" --no-dry-run >/dev/null

step "Service accounts"
for name in web-runtime github-deployer email-retry; do
  exists iam service-accounts describe "$name@$PROJECT.iam.gserviceaccount.com" ||
    gc iam service-accounts create "$name"
done
retry gc projects add-iam-policy-binding "$PROJECT" --condition=None \
  --member="serviceAccount:$RUNTIME" --role=roles/datastore.user

step "Secrets (empty until you add the keys)"
for secret in turnstile-secret-key resend-api-key; do
  exists secrets describe "$secret" ||
    gc secrets create "$secret" --replication-policy=automatic
  retry gc secrets add-iam-policy-binding "$secret" \
    --member="serviceAccount:$RUNTIME" --role=roles/secretmanager.secretAccessor
done

step "Cloud Run service (a Google sample page until the first deploy)"
exists run services describe web --region="$REGION" ||
  gc run deploy web --region="$REGION" --allow-unauthenticated \
    --image=us-docker.pkg.dev/cloudrun/container/hello \
    --service-account="$RUNTIME" --max-instances=5

step "Letting GitHub deploy, from this repo's main branch only"
exists iam workload-identity-pools describe github --location=global ||
  gc iam workload-identity-pools create github --location=global
exists iam workload-identity-pools providers describe website \
  --location=global --workload-identity-pool=github ||
  gc iam workload-identity-pools providers create-oidc website \
    --location=global --workload-identity-pool=github \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping=google.subject=assertion.sub,attribute.repository_id=assertion.repository_id \
    --attribute-condition="assertion.repository_id == '$REPO_ID' && assertion.ref == 'refs/heads/main'"
POOL="projects/$NUMBER/locations/global/workloadIdentityPools/github"
retry gc iam service-accounts add-iam-policy-binding "$DEPLOYER" \
  --member="principalSet://iam.googleapis.com/$POOL/attribute.repository_id/$REPO_ID" \
  --role=roles/iam.workloadIdentityUser
# The deployer can update this one service and its images, nothing else.
retry gc run services add-iam-policy-binding web --region="$REGION" \
  --member="serviceAccount:$DEPLOYER" --role=roles/run.developer
retry gc artifacts repositories add-iam-policy-binding web --location="$REGION" \
  --member="serviceAccount:$DEPLOYER" --role=roles/artifactregistry.writer
retry gc iam service-accounts add-iam-policy-binding "$RUNTIME" \
  --member="serviceAccount:$DEPLOYER" --role=roles/iam.serviceAccountUser

URL="$(gc run services describe web --region="$REGION" --format='value(status.url)')"
step "Hourly retry of unsent emails"
exists scheduler jobs describe resend-emails --location="$REGION" ||
  retry gc scheduler jobs create http resend-emails --location="$REGION" \
    --schedule="15 * * * *" --http-method=POST --attempt-deadline=300s \
    --uri="$URL/api/tasks/resend-emails" \
    --oidc-service-account-email="email-retry@$PROJECT.iam.gserviceaccount.com" \
    --oidc-token-audience=hackaugie-web-tasks

cat <<DONE

Done. The site's address for now: $URL

Next, add these in GitHub (Settings > Secrets and variables > Actions >
Variables). None of them is secret:

  GCP_PROJECT_ID    $PROJECT
  GCP_REGION        $REGION
  GCP_WIF_PROVIDER  $POOL/providers/website

DEPLOY.md has the remaining steps.
DONE

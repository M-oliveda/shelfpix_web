#!/usr/bin/env bash
# One-time Google Cloud setup for one hosted environment (MASTERPLAN §9, D14). Run by the owner
# with their own gcloud login, never by CI. Idempotent: every step checks before it creates, so
# re-running it is safe.
#
#   scripts/gcp-setup.sh <develop|production>
#
# Creates what the deploy workflows expect to exist: the APIs, the `shelfpix-web-runtime` service
# account, and this repository's Workload Identity binding on the environment's deployer. Images
# live on Docker Hub (public), so there is no Artifact Registry repository. Cloud Run services are
# created by their first `gcloud run deploy`. For production it also maps the custom domain, which
# needs the service, so re-run it after the first production deploy.
#
# The Workload Identity pool `github-pool`, its provider `github-provider` and the
# `cicd-deployer-<suffix>` service accounts are shared with the owner's other repositories and
# already exist; this script only adds a binding for this repository.

set -euo pipefail

REGION="${GCP_REGION:-us-central1}"
REPOSITORY="M-oliveda/shelfpix_web"
RUNTIME_SA_ID="shelfpix-web-runtime"
DOMAIN="shelfpix.moliveda.dev"
PRODUCTION_SERVICE="shelfpix-web-production"

usage() {
    echo "Usage: $0 <develop|production>" >&2
    exit 64
}

[ "$#" -eq 1 ] || usage
ENV="$1"
case "$ENV" in
    develop) suffix=dev ;;
    production) suffix=prod ;;
    *) usage ;;
esac
PROJECT_ID="moliveda-gcloudprojects-${suffix}"
DEPLOYER_SA="cicd-deployer-${suffix}@${PROJECT_ID}.iam.gserviceaccount.com"

echo "==> ${ENV}: project ${PROJECT_ID}, region ${REGION}"

echo "==> Enabling APIs"
gcloud services enable run.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
    --project "$PROJECT_ID"

# No project roles: the app calls no Google APIs, and Cloud Run writes its logs on the platform's
# behalf. The deployer can act as it through its project-level roles/iam.serviceAccountUser.
echo "==> Runtime service account ${RUNTIME_SA_ID}"
if gcloud iam service-accounts describe "${RUNTIME_SA_ID}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --project "$PROJECT_ID" > /dev/null 2>&1; then
    echo "Already exists."
else
    gcloud iam service-accounts create "$RUNTIME_SA_ID" --project "$PROJECT_ID" \
        --display-name "Shelfpix web Cloud Run runtime" \
        --description "Runtime identity for the shelfpix-web Cloud Run services. No project roles."
fi

# Lets GitHub Actions runs from this repository (and only this one) impersonate the deployer.
# The deployer already holds roles/run.admin and roles/iam.serviceAccountUser on the project.
echo "==> Workload Identity binding for ${REPOSITORY} on ${DEPLOYER_SA}"
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format 'value(projectNumber)')"
PROVIDER="projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github-pool/providers/github-provider"
PRINCIPAL="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github-pool/attribute.repository/${REPOSITORY}"
if gcloud iam service-accounts get-iam-policy "$DEPLOYER_SA" --project "$PROJECT_ID" \
    --flatten 'bindings[].members' --filter 'bindings.role=roles/iam.workloadIdentityUser' \
    --format 'value(bindings.members)' | grep -Fxq "$PRINCIPAL"; then
    echo "Already bound."
else
    gcloud iam service-accounts add-iam-policy-binding "$DEPLOYER_SA" --project "$PROJECT_ID" \
        --role roles/iam.workloadIdentityUser --member "$PRINCIPAL" > /dev/null
    echo "Bound."
fi

# Cloud Run domain mapping is a beta feature available in us-central1. The account running this
# must be a verified owner of moliveda.dev (`gcloud domains list-user-verified`).
if [ "$ENV" = "production" ]; then
    echo "==> Domain mapping ${DOMAIN}"
    if ! gcloud run services describe "$PRODUCTION_SERVICE" --project "$PROJECT_ID" \
        --region "$REGION" > /dev/null 2>&1; then
        echo "${PRODUCTION_SERVICE} does not exist yet: re-run this script after the first production deploy."
    else
        if gcloud beta run domain-mappings describe --domain "$DOMAIN" --project "$PROJECT_ID" \
            --region "$REGION" > /dev/null 2>&1; then
            echo "Already exists."
        else
            gcloud beta run domain-mappings create --service "$PRODUCTION_SERVICE" \
                --domain "$DOMAIN" --project "$PROJECT_ID" --region "$REGION"
        fi
        echo "DNS records to add at the registrar:"
        gcloud beta run domain-mappings describe --domain "$DOMAIN" --project "$PROJECT_ID" \
            --region "$REGION" --format 'yaml(status.resourceRecords)'
    fi
fi

echo "==> Done: ${ENV}"
echo "GitHub Environment '${ENV}' variables:"
echo "  GCP_PROJECT_ID=${PROJECT_ID}"
echo "  GCP_REGION=${REGION}"
echo "  GCP_WORKLOAD_IDENTITY_PROVIDER=${PROVIDER}"
echo "  GCP_SERVICE_ACCOUNT=${DEPLOYER_SA}"

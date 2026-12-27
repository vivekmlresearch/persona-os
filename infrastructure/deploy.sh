#!/bin/sh
set -eu
gcloud run deploy persona-os --source . --project "${1:?project required}" --region "${2:?region required}" \
  --no-allow-unauthenticated --min-instances 0 --max-instances 3 --concurrency 16 --timeout 60

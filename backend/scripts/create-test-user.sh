#!/usr/bin/env bash
# Creates (or resets) a confirmed Cognito user for the Maestro e2e tests,
# without a verification email. Uses your AWS CLI sign-in, so run it on your
# own machine, after `pnpm cdk deploy`:
#
#   ./scripts/create-test-user.sh <user-pool-id> <email> <password>
#
# Then save the same email and password as the E2E_TEST_EMAIL and
# E2E_TEST_PASSWORD repository secrets on GitHub.
set -euo pipefail

if [ "$#" -ne 3 ]; then
  echo "Usage: $0 <user-pool-id> <email> <password>" >&2
  exit 1
fi
POOL_ID="$1"
EMAIL="$2"
PASSWORD="$3"
REGION="us-east-2"

# An admin-created account skips the sign-up email. SUPPRESS stops Cognito
# sending its "you've been invited" email; email_verified lets the test user
# reset its password by email if ever needed
if aws cognito-idp admin-get-user --region "$REGION" --user-pool-id "$POOL_ID" --username "$EMAIL" >/dev/null 2>&1; then
  echo "User exists; resetting its password."
else
  aws cognito-idp admin-create-user \
    --region "$REGION" \
    --user-pool-id "$POOL_ID" \
    --username "$EMAIL" \
    --user-attributes Name=email,Value="$EMAIL" Name=email_verified,Value=true \
    --message-action SUPPRESS >/dev/null
  echo "Created $EMAIL."
fi

# --permanent skips the "choose a new password" step admin-created users
# otherwise get on first sign-in
aws cognito-idp admin-set-user-password \
  --region "$REGION" \
  --user-pool-id "$POOL_ID" \
  --username "$EMAIL" \
  --password "$PASSWORD" \
  --permanent
echo "Password set. $EMAIL can sign in."

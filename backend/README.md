# K-Pod backend (AWS CDK)

Everything K-Pod runs in AWS, written as code with the AWS CDK (Cloud
Development Kit). `pnpm cdk deploy` turns `lib/backend-stack.ts` into real
AWS resources in **us-west-2 (Oregon)**.

## What's in it

```
phone ──sign in──▶ Cognito user pool      (accounts: email + password)
  │
  └──HTTPS + access token──▶ API Gateway  (checks the token: JWT authorizer)
                                  │
                                  ▼
                              Lambda      (lambda/sync/handler.ts)
                                  │
                                  ▼
                              DynamoDB    (one item per person per category)
```

| Route | What it does |
| --- | --- |
| `GET /sync` | Returns every saved document for the signed-in person |
| `PUT /sync/{category}` | Saves one document (`subscriptions`, `queue`, `history`, `played`, `settings`). Newer copy wins; an older one gets `409` with the stored copy |
| `DELETE /me` | Deletes the person's data, then their Cognito account |

The app never holds AWS keys. Its only credential is the person's own
Cognito access token, and the Lambda only touches data under that token's
user id (`sub`).

## Commands

* `pnpm install`  install dependencies
* `pnpm build`  type-check
* `pnpm test`  unit tests (handler logic with a fake DynamoDB, plus checks on the generated CloudFormation)
* `pnpm cdk synth`  print the CloudFormation template
* `pnpm cdk diff`  compare with what's deployed
* `pnpm cdk deploy`  **changes the real AWS account.** Prints `UserPoolId`, `UserPoolClientId` and `SyncApiUrl` for the app's `.env` and EAS environment variables
* `./scripts/create-test-user.sh <pool-id> <email> <password>`  make the confirmed test user the e2e tests sign in with

## Things that are on purpose

* The user pool and the table have **deletion protection** and are
  **retained** if the stack is deleted, so people's accounts and data can't
  disappear with one command.
* The table keeps **35 days of point-in-time backups**.
* The API is **throttled** (25 requests/second, burst 50) as a cost guard.
* Cognito sends emails from its shared address, **limited to 50 a day**.
  Switch to Amazon SES (`UserPoolEmail.withSES`) before that matters.

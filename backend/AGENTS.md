# AGENTS.md

This is an AWS CDK app written in TypeScript. The app entry point is the file in
`bin/` that creates the `App`; the stack is defined in `lib/` (the `*-stack.ts`
file). `cdk.json` tells the CDK Toolkit how to run the app.

## Read the construct library docs before writing code

AWS CDK service documentation ships inside the aws-cdk-lib package. After you
install dependencies with `pnpm install` (so `node_modules/aws-cdk-lib` exists)
and before you write your CDK constructs, find the service READMEs once:

```bash
find node_modules/aws-cdk-lib -name README.md
```

For each AWS service you use in this app, read that service's module README (for
example, `node_modules/aws-cdk-lib/aws-s3/README.md`) first and follow its
documented construct usage and patterns. Not every service has a README; a
missing one is not an error. Read the relevant READMEs before writing the
constructs for each service.

Before reading a service README, list its section headings with
`grep -n '^#' node_modules/aws-cdk-lib/<module>/README.md`, then read only the
sections for the constructs you use, for example with
`sed -n '<start>,<end>p' node_modules/aws-cdk-lib/<module>/README.md`. Do not
read a whole README into context or re-read a section you have already read.

## Check your work

- `pnpm build` — type-check the project.
- `pnpm test` — run the jest unit tests.
- `pnpm cdk synth` — synthesize the CloudFormation template.
- `pnpm cdk diff` — compare against the deployed stack.
- `pnpm cdk deploy` changes a real AWS account. Ask the user first.
- Merging to main deploys `BackendStack` automatically when `backend/**`
  changes (`.github/workflows/deploy-backend.yml`), so treat a backend PR's
  merge as a deploy. `GitHubDeployStack` holds the role that workflow uses;
  CI never deploys it.

## More resources

- [AWS CDK Reference](https://docs.aws.amazon.com/cdk/api/)

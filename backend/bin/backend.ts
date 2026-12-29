#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { BackendStack } from '../lib/backend-stack';
import { GitHubDeployStack } from '../lib/github-deploy-stack';

const account = process.env.CDK_DEFAULT_ACCOUNT;
const region = 'us-east-2';

const app = new cdk.App();

new BackendStack(app, 'BackendStack', {
  // Pin the stack to one account and region, so the code (not the terminal's settings) decides where it deploys.
  env: { account, region },
});

// Lets GitHub Actions deploy BackendStack after merges to main. Deployed by
// hand once; see lib/github-deploy-stack.ts
new GitHubDeployStack(app, 'GitHubDeployStack', {
  env: { account, region },
});

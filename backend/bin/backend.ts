#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { BackendStack } from '../lib/backend-stack';

const account = process.env.CDK_DEFAULT_ACCOUNT;
const region = 'us-east-2';

const app = new cdk.App();

// Set in cdk.json's "context" (not a secret: it's in every Firebase token).
// Can be overridden for one run with `pnpm cdk deploy -c firebaseProjectId=...`
const firebaseProjectId = app.node.tryGetContext('firebaseProjectId');
if (typeof firebaseProjectId !== 'string' || firebaseProjectId.length === 0) {
  throw new Error(
    'Set "firebaseProjectId" in backend/cdk.json context (the app\'s EXPO_PUBLIC_FIREBASE_PROJECT_ID).',
  );
}

new BackendStack(app, 'BackendStack', {
  // Pin the stack to one account and region, so the code (not the terminal's settings) decides where it deploys.
  env: { account, region },
  firebaseProjectId,
});

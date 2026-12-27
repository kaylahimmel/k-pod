import * as path from 'path';
import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';

const BACKEND_ROOT = path.join(__dirname, '..');

/**
 * K-Pod's accounts and cloud sync backend.
 *
 * In plain words:
 *   phone → Cognito (signs the person in, hands back a short-lived token)
 *   phone → API Gateway (checks that token)
 *         → Lambda function (reads or writes the person's documents)
 *         → DynamoDB table (stores them)
 *
 * The app never holds AWS keys. Its only "key" is the person's own Cognito
 * access token, which expires after an hour and only unlocks their own data.
 */
export class BackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // The user pool is Cognito's list of accounts: email, password (stored
    // hashed by AWS, never by us) and whether the email has been confirmed
    const userPool = new cognito.UserPool(this, 'UserPool', {
      // Lite covers email + password sign-in; 10,000 monthly active users free
      featurePlan: cognito.FeaturePlan.LITE,
      selfSignUpEnabled: true,
      // People sign in with their email; Cognito makes the hidden username a UUID
      signInAliases: { email: true },
      signInCaseSensitive: false, // Kayla@x.com and kayla@x.com are the same person
      autoVerify: { email: true }, // Sign-up sends a 6-digit code to confirm the email
      userVerification: {
        emailSubject: 'Your K-Pod verification code',
        emailBody: 'Welcome to K-Pod! Your verification code is {####}',
        emailStyle: cognito.VerificationEmailStyle.CODE,
      },
      standardAttributes: { email: { required: true, mutable: true } },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireDigits: true,
        requireUppercase: false,
        requireSymbols: false,
      },
      // "Forgot password" emails a code; there's no phone number to fall back on
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      // Sent from Cognito's shared address (50 emails a day). Switch to Amazon
      // SES (UserPoolEmail.withSES) before that limit matters
      email: cognito.UserPoolEmail.withCognito(),
      deletionProtection: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // The app's "client" registration with the pool. No client secret: a
    // secret inside an app on people's phones wouldn't stay secret
    const appClient = userPool.addClient('AppClient', {
      authFlows: {
        // SRP (Secure Remote Password): Amplify proves it knows the password
        // without ever sending the password itself
        userSrp: true,
      },
      generateSecret: false,
      // "Incorrect email or password" either way, so nobody can probe which
      // emails have accounts
      preventUserExistenceErrors: true,
      accessTokenValidity: cdk.Duration.hours(1),
      idTokenValidity: cdk.Duration.hours(1),
      // Stay signed in for 90 days without typing the password again
      refreshTokenValidity: cdk.Duration.days(90),
      enableTokenRevocation: true,
    });

    // One table for everything. Each person's documents share a partition key
    // (pk = USER#<firebase uid>) and differ by sort key (sk = DOC#queue, ...),
    // so "everything for this person" is a single Query.
    const table = new dynamodb.TableV2(this, 'SyncTable', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      // On-demand billing (the TableV2 default): pay per request, nothing when idle
      billing: dynamodb.Billing.onDemand(),
      // Keeps 35 days of restorable backups, in case a bug overwrites data
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      // People's data must survive a mistaken `cdk destroy` or a renamed construct
      deletionProtection: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const syncFunction = new NodejsFunction(this, 'SyncFunction', {
      entry: path.join(BACKEND_ROOT, 'lambda', 'sync', 'handler.ts'),
      // Without these, the bundler walks up to the app's folder and picks up
      // its Expo tsconfig. backend/ is its own project with its own lock file
      projectRoot: BACKEND_ROOT,
      depsLockFilePath: path.join(BACKEND_ROOT, 'pnpm-lock.yaml'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64, // Cheaper than x86 for the same work
      memorySize: 256,
      timeout: cdk.Duration.seconds(10),
      environment: { TABLE_NAME: table.tableName, USER_POOL_ID: userPool.userPoolId },
      logGroup: new logs.LogGroup(this, 'SyncFunctionLogs', {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      }),
      bundling: {
        minify: true,
        sourceMap: true,
        tsconfig: path.join(BACKEND_ROOT, 'tsconfig.json'),
        // The AWS SDK (v3) is already installed in Lambda's Node.js runtime,
        // so it's left out of the bundle (CDK's default for Node 18 and up).
        // That's why the runtime is pinned to 24 rather than NODEJS_LATEST
      },
    });
    // Least privilege: the function can read and write this one table only
    table.grantReadWriteData(syncFunction);
    // DELETE /me removes the account itself after its data (see the handler)
    userPool.grant(syncFunction, 'cognito-idp:AdminDeleteUser');

    // API Gateway checks each request's Cognito access token (signature,
    // expiry, and that this app client issued it) and rejects bad ones with a
    // 401 before the Lambda runs, so they cost almost nothing
    const authorizer = new HttpUserPoolAuthorizer('CognitoAuthorizer', userPool, {
      userPoolClients: [appClient],
    });

    const api = new apigwv2.HttpApi(this, 'SyncApi', {
      description: 'K-Pod cloud sync',
      defaultAuthorizer: authorizer,
      // Created below instead, so it can have throttling
      createDefaultStage: false,
    });

    new apigwv2.HttpStage(this, 'DefaultStage', {
      httpApi: api,
      autoDeploy: true,
      // A ceiling on requests per second across everyone, so a bug in the app
      // (or someone hammering the URL) can't run up a surprise bill
      throttle: { rateLimit: 25, burstLimit: 50 },
    });

    const integration = new HttpLambdaIntegration('SyncIntegration', syncFunction);
    api.addRoutes({ path: '/sync', methods: [apigwv2.HttpMethod.GET], integration });
    api.addRoutes({ path: '/sync/{category}', methods: [apigwv2.HttpMethod.PUT], integration });
    api.addRoutes({ path: '/me', methods: [apigwv2.HttpMethod.DELETE], integration });

    // Printed after `cdk deploy`. These become the app's EXPO_PUBLIC_* values
    new cdk.CfnOutput(this, 'SyncApiUrl', { value: api.apiEndpoint });
    new cdk.CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: appClient.userPoolClientId });
    new cdk.CfnOutput(this, 'SyncTableName', { value: table.tableName });
  }
}

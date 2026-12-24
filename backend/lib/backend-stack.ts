import * as path from 'path';
import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';

const BACKEND_ROOT = path.join(__dirname, '..');

export interface BackendStackProps extends cdk.StackProps {
  /**
   * The Firebase project the app signs people in with (the same value as the
   * app's EXPO_PUBLIC_FIREBASE_PROJECT_ID). API Gateway only lets a request
   * through when it carries a sign-in token that this project issued.
   */
  firebaseProjectId: string;
}

/**
 * K-Pod's cloud sync backend.
 *
 * The request path, in plain words:
 *   phone → API Gateway (checks the Firebase sign-in token)
 *         → Lambda function (reads or writes the person's documents)
 *         → DynamoDB table (stores them)
 *
 * The app never holds AWS keys. Its only "key" is the person's own Firebase
 * sign-in token, which expires after an hour and only unlocks their own data.
 */
export class BackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: BackendStackProps) {
    super(scope, id, props);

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
      environment: { TABLE_NAME: table.tableName },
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

    // Firebase ID tokens are standard JWTs (JSON Web Tokens). API Gateway
    // downloads Google's public keys from the issuer, checks each token's
    // signature, expiry, issuer and audience, and rejects bad ones with a 401
    // before the Lambda runs (so they cost almost nothing).
    const authorizer = new HttpJwtAuthorizer(
      'FirebaseAuthorizer',
      `https://securetoken.google.com/${props.firebaseProjectId}`,
      { jwtAudience: [props.firebaseProjectId] },
    );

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

    // Printed after `cdk deploy`. This URL becomes the app's EXPO_PUBLIC_SYNC_API_URL
    new cdk.CfnOutput(this, 'SyncApiUrl', { value: api.apiEndpoint });
    new cdk.CfnOutput(this, 'SyncTableName', { value: table.tableName });
  }
}

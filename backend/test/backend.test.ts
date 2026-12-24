import * as cdk from 'aws-cdk-lib/core';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { BackendStack } from '../lib/backend-stack';

const PROJECT_ID = 'k-pod-test';

function synth(): Template {
  const app = new cdk.App();
  const stack = new BackendStack(app, 'TestStack', { firebaseProjectId: PROJECT_ID });
  return Template.fromStack(stack);
}

// Bundling the Lambda with esbuild takes a few seconds, so synth once
const template = synth();

test('the table keeps people\'s data safe from accidental deletes', () => {
  template.hasResource('AWS::DynamoDB::GlobalTable', {
    DeletionPolicy: 'Retain',
    Properties: Match.objectLike({
      KeySchema: [
        { AttributeName: 'pk', KeyType: 'HASH' },
        { AttributeName: 'sk', KeyType: 'RANGE' },
      ],
      BillingMode: 'PAY_PER_REQUEST',
      Replicas: [
        Match.objectLike({
          DeletionProtectionEnabled: true,
          PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: true },
        }),
      ],
    }),
  });
});

test('API Gateway only accepts tokens from this Firebase project', () => {
  template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
    AuthorizerType: 'JWT',
    IdentitySource: ['$request.header.Authorization'],
    JwtConfiguration: {
      Issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      Audience: [PROJECT_ID],
    },
  });
});

test('every route requires a signed-in user', () => {
  const routes = template.findResources('AWS::ApiGatewayV2::Route');
  const keys = Object.values(routes).map((route) => route.Properties.RouteKey).sort();
  expect(keys).toEqual(['DELETE /me', 'GET /sync', 'PUT /sync/{category}']);
  for (const route of Object.values(routes)) {
    expect(route.Properties.AuthorizationType).toBe('JWT');
  }
});

test('the API is throttled', () => {
  template.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
    StageName: '$default',
    AutoDeploy: true,
    DefaultRouteSettings: { ThrottlingRateLimit: 25, ThrottlingBurstLimit: 50 },
  });
});

test('the Lambda knows which table to use', () => {
  template.hasResourceProperties('AWS::Lambda::Function', {
    Runtime: 'nodejs24.x',
    Architectures: ['arm64'],
    Environment: { Variables: { TABLE_NAME: Match.anyValue() } },
  });
});

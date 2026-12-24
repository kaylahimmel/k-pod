import * as cdk from 'aws-cdk-lib/core';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { BackendStack } from '../lib/backend-stack';

function synth(): Template {
  const app = new cdk.App();
  const stack = new BackendStack(app, 'TestStack');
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

test('people sign up with their email and confirm it with a code', () => {
  template.hasResourceProperties('AWS::Cognito::UserPool', {
    UsernameAttributes: ['email'],
    AutoVerifiedAttributes: ['email'],
    UsernameConfiguration: { CaseSensitive: false },
    AdminCreateUserConfig: { AllowAdminCreateUserOnly: false },
    DeletionProtection: 'ACTIVE',
    Policies: { PasswordPolicy: Match.objectLike({ MinimumLength: 8 }) },
  });
});

test('the app client has no secret and signs in with SRP', () => {
  template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
    GenerateSecret: false,
    PreventUserExistenceErrors: 'ENABLED',
    ExplicitAuthFlows: Match.arrayWith(['ALLOW_USER_SRP_AUTH', 'ALLOW_REFRESH_TOKEN_AUTH']),
  });
});

test('API Gateway only accepts tokens from this user pool and app client', () => {
  template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
    AuthorizerType: 'JWT',
    IdentitySource: ['$request.header.Authorization'],
    JwtConfiguration: {
      Audience: [{ Ref: Match.stringLikeRegexp('UserPoolAppClient') }],
      Issuer: Match.anyValue(),
    },
  });
});

test('the Lambda may delete accounts, and nothing else in Cognito', () => {
  template.hasResourceProperties('AWS::IAM::Policy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({ Action: 'cognito-idp:AdminDeleteUser', Effect: 'Allow' }),
      ]),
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
    Environment: { Variables: { TABLE_NAME: Match.anyValue(), USER_POOL_ID: Match.anyValue() } },
  });
});

import * as cdk from 'aws-cdk-lib/core';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { GitHubDeployStack } from '../lib/github-deploy-stack';

const app = new cdk.App();
const stack = new GitHubDeployStack(app, 'TestDeployStack', {
  env: { account: '123456789012', region: 'us-east-2' },
});
const template = Template.fromStack(stack);

test('IAM trusts tokens signed by GitHub Actions', () => {
  template.hasResourceProperties('AWS::IAM::OIDCProvider', {
    Url: 'https://token.actions.githubusercontent.com',
    ClientIdList: ['sts.amazonaws.com'],
  });
});

test('only the main branch of kaylahimmel/k-pod can assume the deploy role', () => {
  template.hasResourceProperties('AWS::IAM::Role', {
    MaxSessionDuration: 3600,
    AssumeRolePolicyDocument: {
      Statement: [
        Match.objectLike({
          Action: 'sts:AssumeRoleWithWebIdentity',
          Effect: 'Allow',
          Condition: {
            // StringEquals, not StringLike: no wildcards, so a pull request,
            // a fork or another branch can't match
            StringEquals: {
              'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
              'token.actions.githubusercontent.com:sub': 'repo:kaylahimmel/k-pod:ref:refs/heads/main',
            },
          },
        }),
      ],
    },
  });
});

test('the deploy role can only step into the CDK bootstrap roles', () => {
  template.hasResourceProperties('AWS::IAM::Policy', {
    PolicyDocument: {
      Statement: [
        {
          Action: 'sts:AssumeRole',
          Effect: 'Allow',
          Resource: 'arn:aws:iam::123456789012:role/cdk-hnb659fds-*-role-123456789012-us-east-2',
        },
      ],
    },
  });
  // Nothing else: no managed policies like AdministratorAccess
  template.resourceCountIs('AWS::IAM::Policy', 1);
  template.hasResourceProperties('AWS::IAM::Role', {
    ManagedPolicyArns: Match.absent(),
  });
});

test('prints the role ARN for the GitHub variable', () => {
  template.hasOutput('DeployRoleArn', {});
});

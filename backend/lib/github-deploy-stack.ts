import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as iam from 'aws-cdk-lib/aws-iam';

/** Where the deploy workflow lives. Only this repo's main branch may deploy */
export const GITHUB_REPO = 'kaylahimmel/k-pod';
export const DEPLOY_BRANCH = 'main';

/**
 * Lets GitHub Actions deploy BackendStack without any stored AWS keys.
 *
 * In plain words:
 *   GitHub hands each workflow run a signed, short-lived "ID badge" (an OIDC
 *   token) that says which repo and branch it came from.
 *   → AWS checks the badge's signature against the identity provider below
 *   → if it says "kaylahimmel/k-pod, main branch", AWS lets the run wear the
 *     GitHubDeployRole for up to an hour
 *   → that role can only step into the roles `cdk bootstrap` already made,
 *     which are the ones that actually run CloudFormation
 *
 * Deploy this stack by hand once (`pnpm cdk deploy GitHubDeployStack`). After
 * that, .github/workflows/deploy-backend.yml deploys BackendStack on its own.
 */
export class GitHubDeployStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Tells IAM (Identity and Access Management) to trust tokens signed by
    // GitHub. An AWS account can only have one provider per URL
    const provider = new iam.OidcProviderNative(this, 'GitHubOidcProvider', {
      url: 'https://token.actions.githubusercontent.com',
      // The "audience" configure-aws-credentials asks GitHub to put in the token
      clientIds: ['sts.amazonaws.com'],
      // Required by CloudFormation, but AWS now checks GitHub's certificate
      // against its own trusted list and ignores these. They're GitHub's
      // published intermediate certificate thumbprints
      thumbprints: [
        '6938fd4d98bab03faadb97b34396831e3780aea1',
        '1c58a3a8518e8759bf075b76b750d4f2df264fcd',
      ],
    });

    const role = new iam.Role(this, 'GitHubDeployRole', {
      description: `Assumed by GitHub Actions on ${GITHUB_REPO}@${DEPLOY_BRANCH} to run cdk deploy`,
      maxSessionDuration: cdk.Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(provider.oidcProviderArn, {
        StringEquals: {
          'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          // "sub" (subject) is who the token is about. A pull request, a fork
          // or another branch gets a different sub, so it can't use this role
          'token.actions.githubusercontent.com:sub': `repo:${GITHUB_REPO}:ref:refs/heads/${DEPLOY_BRANCH}`,
        },
      }),
    });

    // The only thing this role can do: step into the CDK bootstrap roles
    // (deploy, file publishing, image publishing, lookup) in this account and
    // region. It can't read DynamoDB or Cognito itself
    role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: [`arn:aws:iam::${this.account}:role/cdk-hnb659fds-*-role-${this.account}-${this.region}`],
      }),
    );

    new cdk.CfnOutput(this, 'DeployRoleArn', {
      value: role.roleArn,
      description: 'Save as the AWS_DEPLOY_ROLE_ARN repository variable in GitHub',
    });
  }
}

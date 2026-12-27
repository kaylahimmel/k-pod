/**
 * The K-Pod cloud sync API, as one Lambda function behind API Gateway.
 *
 * In plain words: the app keeps a few "documents" per signed-in person
 * (their subscriptions, queue, listening history, played episodes and
 * settings). This function saves and returns those documents. It never
 * decides who the person is on its own: API Gateway has already checked the
 * Cognito sign-in token before the request gets here, and passes along the
 * verified user id (the token's `sub` claim). Every read and write is keyed
 * by that id, so one person can never reach another person's data.
 *
 * Routes (all require a valid Cognito access token in the Authorization header):
 *   GET    /sync               every document the person has saved
 *   PUT    /sync/{category}    save one document (newest copy wins)
 *   DELETE /me                 delete the person's data, then their account
 */
import {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  AdminDeleteUserCommand,
  CognitoIdentityProviderClient,
  UserNotFoundException,
} from '@aws-sdk/client-cognito-identity-provider';
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';

/** The kinds of document the app syncs. Anything else is rejected. */
export const SYNC_CATEGORIES = [
  'subscriptions',
  'queue',
  'history',
  'played',
  'positions',
  'settings',
] as const;
export type SyncCategory = (typeof SYNC_CATEGORIES)[number];

/**
 * Largest request body accepted, in bytes. A DynamoDB item can be at most
 * 400 KB, and the key and timestamps need a little room too.
 */
export const MAX_BODY_BYTES = 350_000;

/**
 * How far ahead of the server's clock a client timestamp may be. A phone
 * whose clock runs fast would otherwise "win" every future conflict.
 */
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export interface SyncDocument {
  data: unknown;
  updatedAt: number; // Milliseconds since 1970, set by the phone that made the change
}

interface StoredItem {
  pk: string;
  sk: string;
  json: string; // The document's data as a JSON string (see putDocument)
  updatedAt: number;
}

const DOC_PREFIX = 'DOC#';
const userKey = (userId: string) => `USER#${userId}`;

export function isSyncCategory(value: string | undefined): value is SyncCategory {
  return SYNC_CATEGORIES.some((category) => category === value);
}

/**
 * Checks a PUT body and returns the document, or an error message for a
 * 400 response. `now` is passed in so tests can fix the clock.
 */
export function parseDocumentBody(
  body: string | undefined,
  isBase64Encoded: boolean,
  now: number,
): { document: SyncDocument } | { error: string; status: number } {
  if (!body) return { error: 'Missing request body.', status: 400 };
  const text = isBase64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body;
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
    return { error: 'Document is too large to sync.', status: 413 };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'Body must be JSON.', status: 400 };
  }
  if (typeof parsed !== 'object' || parsed === null || !('data' in parsed) || !('updatedAt' in parsed)) {
    return { error: 'Body needs "data" and "updatedAt".', status: 400 };
  }

  const { data, updatedAt } = parsed;
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) || updatedAt <= 0) {
    return { error: '"updatedAt" must be a positive number of milliseconds.', status: 400 };
  }
  if (updatedAt > now + MAX_CLOCK_SKEW_MS) {
    return { error: '"updatedAt" is in the future. Check the phone\'s clock.', status: 400 };
  }
  if (data === undefined || data === null) {
    return { error: '"data" is required.', status: 400 };
  }
  return { document: { data, updatedAt } };
}

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export class SyncRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  /** Every document the person has saved, keyed by category. */
  async getAll(userId: string): Promise<Partial<Record<SyncCategory, SyncDocument>>> {
    const documents: Partial<Record<SyncCategory, SyncDocument>> = {};
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'pk = :pk AND begins_with(sk, :doc)',
          ExpressionAttributeValues: { ':pk': userKey(userId), ':doc': DOC_PREFIX },
          ExclusiveStartKey: startKey,
        }),
      );
      for (const item of (page.Items ?? []) as StoredItem[]) {
        const category = item.sk.slice(DOC_PREFIX.length);
        if (isSyncCategory(category)) {
          documents[category] = { data: JSON.parse(item.json), updatedAt: item.updatedAt };
        }
      }
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return documents;
  }

  async get(userId: string, category: SyncCategory): Promise<SyncDocument | null> {
    const result = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: userKey(userId), sk: DOC_PREFIX + category },
      }),
    );
    const item = result.Item as StoredItem | undefined;
    return item ? { data: JSON.parse(item.json), updatedAt: item.updatedAt } : null;
  }

  /**
   * Saves a document unless the stored one is newer.
   *
   * The condition runs inside DynamoDB, so two phones saving at the same
   * moment can't both win: the older write fails and gets a 409. The data is
   * stored as one JSON string rather than a DynamoDB map, because maps can't
   * hold `undefined` or empty sets and the app's data is plain JSON anyway.
   * Returns false when a newer copy was already stored.
   */
  async put(userId: string, category: SyncCategory, document: SyncDocument): Promise<boolean> {
    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            pk: userKey(userId),
            sk: DOC_PREFIX + category,
            json: JSON.stringify(document.data),
            updatedAt: document.updatedAt,
          },
          ConditionExpression: 'attribute_not_exists(pk) OR updatedAt < :updatedAt',
          ExpressionAttributeValues: { ':updatedAt': document.updatedAt },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  /** Deletes every item stored under the person's id. */
  async deleteAll(userId: string): Promise<number> {
    let deleted = 0;
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'pk = :pk',
          ExpressionAttributeValues: { ':pk': userKey(userId) },
          ProjectionExpression: 'pk, sk',
          ExclusiveStartKey: startKey,
        }),
      );
      const keys = (page.Items ?? []).map((item) => ({ pk: item.pk, sk: item.sk }));
      // BatchWrite takes at most 25 requests at a time
      for (let i = 0; i < keys.length; i += 25) {
        let requests: Record<string, { DeleteRequest: { Key: Record<string, unknown> } }[]> = {
          [this.tableName]: keys.slice(i, i + 25).map((Key) => ({ DeleteRequest: { Key } })),
        };
        // DynamoDB may hand back some deletes as "unprocessed" when busy: retry those
        for (let attempt = 0; attempt < 5 && requests[this.tableName]?.length; attempt++) {
          const result = await this.client.send(new BatchWriteCommand({ RequestItems: requests }));
          requests = (result.UnprocessedItems ?? {}) as typeof requests;
          if (requests[this.tableName]?.length) {
            await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** attempt));
          }
        }
        if (requests[this.tableName]?.length) {
          throw new Error('Some items could not be deleted.');
        }
      }
      deleted += keys.length;
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return deleted;
  }
}

/** Removes the sign-in account itself from Cognito. */
export type AccountDeleter = (username: string) => Promise<void>;

export function cognitoAccountDeleter(
  client: CognitoIdentityProviderClient,
  userPoolId: string,
): AccountDeleter {
  return async (username) => {
    try {
      await client.send(new AdminDeleteUserCommand({ UserPoolId: userPoolId, Username: username }));
    } catch (error) {
      // Already gone (say, a retried request): that's the outcome we wanted
      if (!(error instanceof UserNotFoundException)) throw error;
    }
  };
}

export interface RouteDeps {
  repository: SyncRepository;
  deleteAccount: AccountDeleter;
}

/**
 * Routes one request. Kept apart from `handler` so tests can pass in fakes
 * and a fixed clock.
 */
export async function route(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
  { repository, deleteAccount }: RouteDeps,
  now: number = Date.now(),
): Promise<APIGatewayProxyResultV2> {
  // Set by API Gateway's JWT authorizer from a token it has already verified
  const claims = event.requestContext.authorizer?.jwt?.claims;
  const userId = claims?.sub;
  if (typeof userId !== 'string' || userId.length === 0) {
    return json(401, { error: 'Not signed in.' });
  }

  const routeKey = event.routeKey;
  try {
    if (routeKey === 'GET /sync') {
      return json(200, { documents: await repository.getAll(userId) });
    }

    if (routeKey === 'PUT /sync/{category}') {
      const category = event.pathParameters?.category;
      if (!isSyncCategory(category)) {
        return json(404, { error: 'Unknown sync category.' });
      }
      const parsed = parseDocumentBody(event.body, event.isBase64Encoded, now);
      if ('error' in parsed) return json(parsed.status, { error: parsed.error });

      const saved = await repository.put(userId, category, parsed.document);
      if (saved) return json(200, { updatedAt: parsed.document.updatedAt });
      // Another phone saved a newer copy first: send it back so the app can use it
      return json(409, {
        error: 'A newer copy is already saved.',
        document: await repository.get(userId, category),
      });
    }

    if (routeKey === 'DELETE /me') {
      // Data first, then the account. If the data delete fails, the account
      // still exists, so the person can sign in and try again. The other
      // order could leave data behind with no way to sign in and remove it.
      const deleted = await repository.deleteAll(userId);
      // Access tokens carry the pool's username (a UUID for email sign-in)
      const username = typeof claims?.username === 'string' ? claims.username : userId;
      await deleteAccount(username);
      return json(200, { deleted });
    }

    return json(404, { error: 'Not found.' });
  } catch (error) {
    // Logged to CloudWatch for debugging; the app only sees a generic message
    console.error(`[sync] ${routeKey} failed`, error);
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
}

// Created once per Lambda container and reused across requests, which saves
// setting up new connections on every call
let deps: RouteDeps | undefined;

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  if (!deps) {
    const { TABLE_NAME, USER_POOL_ID } = process.env;
    if (!TABLE_NAME || !USER_POOL_ID) throw new Error('TABLE_NAME and USER_POOL_ID must be set');
    deps = {
      repository: new SyncRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), TABLE_NAME),
      deleteAccount: cognitoAccountDeleter(new CognitoIdentityProviderClient({}), USER_POOL_ID),
    };
  }
  return route(event, deps);
}

import { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  MAX_BODY_BYTES,
  MAX_CLOCK_SKEW_MS,
  SyncRepository,
  parseDocumentBody,
  route,
} from '../lambda/sync/handler';

const NOW = 1_800_000_000_000;

/** A fake DynamoDB client: `send` is a jest mock the tests program per command */
function fakeClient() {
  const send = jest.fn();
  const client = { send } as unknown as DynamoDBDocumentClient;
  return { client, send };
}

function makeEvent(
  routeKey: string,
  options: { sub?: string; body?: unknown; category?: string } = {},
): APIGatewayProxyEventV2WithJWTAuthorizer {
  const sub = 'sub' in options ? options.sub : 'user-1';
  const claims = sub === undefined ? {} : { sub, username: `name-${sub}` };
  return {
    routeKey,
    pathParameters: options.category ? { category: options.category } : undefined,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    isBase64Encoded: false,
    requestContext: {
      authorizer: { jwt: { claims, scopes: [] } },
    },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
}

const deleteAccount = jest.fn().mockResolvedValue(undefined);
const deps = (client: DynamoDBDocumentClient) => ({
  repository: new SyncRepository(client, 'T'),
  deleteAccount,
});

beforeEach(() => deleteAccount.mockClear());

const parseBody = (result: unknown) =>
  JSON.parse((result as { body: string }).body);

describe('parseDocumentBody', () => {
  it('accepts data with a timestamp', () => {
    const result = parseDocumentBody(JSON.stringify({ data: [1], updatedAt: NOW }), false, NOW);
    expect(result).toEqual({ document: { data: [1], updatedAt: NOW } });
  });

  it('rejects a timestamp more than five minutes in the future', () => {
    const body = JSON.stringify({ data: [], updatedAt: NOW + MAX_CLOCK_SKEW_MS + 1 });
    expect(parseDocumentBody(body, false, NOW)).toMatchObject({ status: 400 });
  });

  it('rejects a body too big for one DynamoDB item', () => {
    const body = JSON.stringify({ data: 'x'.repeat(MAX_BODY_BYTES), updatedAt: NOW });
    expect(parseDocumentBody(body, false, NOW)).toMatchObject({ status: 413 });
  });

  it.each([
    ['not JSON', '{nope'],
    ['missing data', JSON.stringify({ updatedAt: NOW })],
    ['null data', JSON.stringify({ data: null, updatedAt: NOW })],
    ['string timestamp', JSON.stringify({ data: [], updatedAt: 'today' })],
  ])('rejects %s', (_label, body) => {
    expect(parseDocumentBody(body, false, NOW)).toMatchObject({ status: 400 });
  });

  it('decodes base64 bodies', () => {
    const body = Buffer.from(JSON.stringify({ data: { a: 1 }, updatedAt: NOW })).toString('base64');
    expect(parseDocumentBody(body, true, NOW)).toEqual({
      document: { data: { a: 1 }, updatedAt: NOW },
    });
  });
});

describe('route', () => {
  it('returns 401 when the authorizer passed no user id', async () => {
    const { client, send } = fakeClient();
    const result = await route(makeEvent('GET /sync', { sub: undefined }), deps(client), NOW);
    expect(result).toMatchObject({ statusCode: 401 });
    expect(send).not.toHaveBeenCalled();
  });

  it('GET /sync returns every document for the signed-in user only', async () => {
    const { client, send } = fakeClient();
    send.mockResolvedValueOnce({
      Items: [
        { pk: 'USER#user-1', sk: 'DOC#queue', json: '[{"id":"q1"}]', updatedAt: 5 },
        { pk: 'USER#user-1', sk: 'DOC#settings', json: '{"autoPlayNext":false}', updatedAt: 6 },
      ],
    });
    const result = await route(makeEvent('GET /sync'), deps(client), NOW);

    expect(parseBody(result)).toEqual({
      documents: {
        queue: { data: [{ id: 'q1' }], updatedAt: 5 },
        settings: { data: { autoPlayNext: false }, updatedAt: 6 },
      },
    });
    const query = send.mock.calls[0][0] as QueryCommand;
    expect(query.input.ExpressionAttributeValues).toMatchObject({ ':pk': 'USER#user-1' });
  });

  it('PUT saves under the signed-in user with a newer-wins condition', async () => {
    const { client, send } = fakeClient();
    send.mockResolvedValueOnce({});
    const result = await route(
      makeEvent('PUT /sync/{category}', { category: 'history', body: { data: [], updatedAt: NOW } }),
      deps(client),
      NOW,
    );

    expect(result).toMatchObject({ statusCode: 200 });
    const put = send.mock.calls[0][0] as PutCommand;
    expect(put.input.Item).toEqual({ pk: 'USER#user-1', sk: 'DOC#history', json: '[]', updatedAt: NOW });
    expect(put.input.ConditionExpression).toContain('updatedAt < :updatedAt');
  });

  it('PUT answers 409 with the stored copy when a newer one exists', async () => {
    const { client, send } = fakeClient();
    send
      .mockRejectedValueOnce(new ConditionalCheckFailedException({ message: 'no', $metadata: {} }))
      .mockResolvedValueOnce({ Item: { json: '["newer"]', updatedAt: NOW } });
    const result = await route(
      makeEvent('PUT /sync/{category}', { category: 'queue', body: { data: ['older'], updatedAt: NOW - 1 } }),
      deps(client),
      NOW,
    );

    expect(result).toMatchObject({ statusCode: 409 });
    expect(parseBody(result).document).toEqual({ data: ['newer'], updatedAt: NOW });
    expect(send.mock.calls[1][0]).toBeInstanceOf(GetCommand);
  });

  it('PUT rejects an unknown category', async () => {
    const { client, send } = fakeClient();
    const result = await route(
      makeEvent('PUT /sync/{category}', { category: 'passwords', body: { data: 1, updatedAt: NOW } }),
      deps(client),
      NOW,
    );
    expect(result).toMatchObject({ statusCode: 404 });
    expect(send).not.toHaveBeenCalled();
  });

  it('DELETE /me deletes the data before the account', async () => {
    const { client, send } = fakeClient();
    const order: string[] = [];
    send.mockImplementation(async (command: unknown) => {
      order.push(command instanceof QueryCommand ? 'query' : 'batch');
      return command instanceof QueryCommand ? { Items: [{ pk: 'USER#user-1', sk: 'DOC#queue' }] } : {};
    });
    deleteAccount.mockImplementationOnce(async () => {
      order.push('account');
    });
    await route(makeEvent('DELETE /me'), deps(client), NOW);

    expect(order).toEqual(['query', 'batch', 'account']);
    expect(deleteAccount).toHaveBeenCalledWith('name-user-1');
  });

  it('DELETE /me keeps the account when the data delete fails', async () => {
    const { client, send } = fakeClient();
    send.mockRejectedValueOnce(new Error('throttled'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = await route(makeEvent('DELETE /me'), deps(client), NOW);

    expect(result).toMatchObject({ statusCode: 500 });
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('DELETE /me deletes every item, 25 at a time', async () => {
    const { client, send } = fakeClient();
    const items = Array.from({ length: 30 }, (_, i) => ({ pk: 'USER#user-1', sk: `DOC#${i}` }));
    send
      .mockResolvedValueOnce({ Items: items }) // Query
      .mockResolvedValueOnce({}) // first batch of 25
      .mockResolvedValueOnce({}); // remaining 5
    const result = await route(makeEvent('DELETE /me'), deps(client), NOW);

    expect(parseBody(result)).toEqual({ deleted: 30 });
    const batches = send.mock.calls.slice(1).map(([command]) => command as BatchWriteCommand);
    expect(batches.map((b) => b.input.RequestItems?.T.length)).toEqual([25, 5]);
  });

  it('hides internal errors behind a generic 500', async () => {
    const { client, send } = fakeClient();
    send.mockRejectedValueOnce(new Error('table on fire'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = await route(makeEvent('GET /sync'), deps(client), NOW);
    expect(result).toMatchObject({ statusCode: 500 });
    expect(parseBody(result).error).not.toContain('fire');
  });
});

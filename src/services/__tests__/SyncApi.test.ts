import { SyncApi } from '../SyncApi';

jest.mock('../../config/sync', () => ({
  SYNC_API_URL: 'https://sync.example.com',
  CLOUD_SYNC_ENABLED: true,
}));

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const respond = (status: number, body?: unknown) =>
  mockFetch.mockResolvedValueOnce({
    status,
    text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
  });

describe('SyncApi', () => {
  beforeEach(() => mockFetch.mockReset());

  it('sends the access token and returns the documents', async () => {
    const documents = {
      queue: { data: { items: [], currentIndex: 0 }, updatedAt: 5 },
    };
    respond(200, { documents });

    const result = await SyncApi.getDocuments('token-1');

    expect(result).toEqual({ success: true, data: documents });
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://sync.example.com/sync');
    expect(init).toMatchObject({
      method: 'GET',
      headers: { Authorization: 'token-1' },
    });
  });

  it('PUTs a document as JSON', async () => {
    respond(200, { updatedAt: 9 });
    const result = await SyncApi.putDocument('t', 'history', {
      data: [],
      updatedAt: 9,
    });

    expect(result).toEqual({ success: true, data: { status: 'saved' } });
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://sync.example.com/sync/history');
    expect(init.body).toBe(JSON.stringify({ data: [], updatedAt: 9 }));
    expect(init.headers['Content-Type']).toBe('application/json');
  });

  it('hands back the newer copy on a 409', async () => {
    const newer = { data: ['newer'], updatedAt: 10 };
    respond(409, { error: 'newer', document: newer });
    expect(
      await SyncApi.putDocument('t', 'queue', { data: [], updatedAt: 9 }),
    ).toEqual({
      success: true,
      data: { status: 'conflict', document: newer },
    });
  });

  it('explains an expired sign-in', async () => {
    respond(401, { message: 'Unauthorized' });
    expect(await SyncApi.getDocuments('t')).toEqual({
      success: false,
      error: 'Your sign-in has expired. Please sign in again.',
    });
  });

  it('names the error code when the server refuses a document', async () => {
    respond(400, { error: 'Unknown sync category.' });
    const result = await SyncApi.putDocument('t', 'positions', {
      data: {},
      updatedAt: 1,
    });
    expect(result).toEqual({
      success: false,
      error: expect.stringContaining('error 400'),
    });
  });

  it('reports a network failure without throwing', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(await SyncApi.getDocuments('t')).toEqual({
      success: false,
      error: 'Network error. Please check your connection.',
    });
  });

  it('DELETEs /me for account deletion', async () => {
    respond(200, { deleted: 3 });
    expect(await SyncApi.deleteMe('t')).toEqual({
      success: true,
      data: undefined,
    });
    expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
    expect(mockFetch.mock.calls[0][0]).toBe('https://sync.example.com/me');
  });

  it('says the delete failed on a server error', async () => {
    respond(500, { error: 'boom' });
    expect(await SyncApi.deleteMe('t')).toMatchObject({ success: false });
  });
});

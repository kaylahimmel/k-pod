import { SYNC_API_URL } from '../config/sync';
import {
  ServiceResult,
  SyncCategory,
  SyncDocument,
  SyncDocuments,
} from '../models';

/**
 * The HTTP calls to K-Pod's cloud sync API (API Gateway + Lambda, defined in
 * backend/). Each call takes the person's Cognito access token as an
 * argument rather than fetching it, so AuthService can use deleteMe without
 * the two files importing each other.
 *
 * Every request sends `Authorization: <token>`. API Gateway checks the token
 * before the Lambda runs, and the Lambda only ever touches the data that
 * belongs to the person the token names
 */

// A phone on a weak connection shouldn't leave a request hanging forever
const REQUEST_TIMEOUT_MS = 15_000;

export type PutOutcome =
  | { status: 'saved' }
  // Another phone saved a newer copy first; here it is
  | { status: 'conflict'; document: SyncDocument | null };

async function request(
  token: string,
  method: 'GET' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${SYNC_API_URL}${path}`, {
      method,
      headers: {
        Authorization: token,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // A non-JSON error page; the status code still tells us what happened
    }
    return { status: response.status, json };
  } finally {
    clearTimeout(timeout);
  }
}

function describeFailure(status: number): string {
  if (status === 401) return 'Your sign-in has expired. Please sign in again.';
  if (status === 413) return 'Too much data to sync in one go.';
  if (status === 429)
    return 'The sync service is busy. Please try again shortly.';
  // The code is part of the message so a warning in the logs says what the
  // server answered: a bare "could not reach" once hid a 400 for a category
  // the deployed backend didn't know yet
  return `The sync service couldn't save this (error ${status}). Please try again.`;
}

function networkError(error: unknown): ServiceResult<never> {
  const timedOut = error instanceof Error && error.name === 'AbortError';
  return {
    success: false,
    error: timedOut
      ? 'The sync service took too long to answer.'
      : 'Network error. Please check your connection.',
  };
}

/** Every document the person has saved in the cloud. */
async function getDocuments(
  token: string,
): Promise<ServiceResult<SyncDocuments>> {
  try {
    const { status, json } = await request(token, 'GET', '/sync');
    if (status !== 200)
      return { success: false, error: describeFailure(status) };
    const documents =
      (json as { documents?: SyncDocuments } | null)?.documents ?? {};
    return { success: true, data: documents };
  } catch (error) {
    return networkError(error);
  }
}

/** Saves one document. The server keeps whichever copy is newer. */
async function putDocument(
  token: string,
  category: SyncCategory,
  document: SyncDocument,
): Promise<ServiceResult<PutOutcome>> {
  try {
    const { status, json } = await request(
      token,
      'PUT',
      `/sync/${category}`,
      document,
    );
    if (status === 200) return { success: true, data: { status: 'saved' } };
    if (status === 409) {
      const newer =
        (json as { document?: SyncDocument | null } | null)?.document ?? null;
      return { success: true, data: { status: 'conflict', document: newer } };
    }
    return { success: false, error: describeFailure(status) };
  } catch (error) {
    return networkError(error);
  }
}

/** Deletes the person's cloud data, then their account (server side). */
async function deleteMe(token: string): Promise<ServiceResult<void>> {
  try {
    const { status } = await request(token, 'DELETE', '/me');
    if (status === 200) return { success: true, data: undefined };
    return {
      success: false,
      error:
        status === 401
          ? describeFailure(status)
          : "Your account couldn't be deleted. Please try again.",
    };
  } catch (error) {
    return networkError(error);
  }
}

export const SyncApi = { getDocuments, putDocument, deleteMe };

import { startOperation } from '../app/operations';
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
async function performRequest<T>(path: string, options: { body?: object; csrf?: string; method?: 'POST' | 'PATCH' } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      credentials: 'same-origin', method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: options.body === undefined ? {} : {
        'Content-Type': 'application/json', ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
  } catch { throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.'); }
  if (response.status === 204) return undefined as T;
  let json: { data?: T; error?: { message?: string } };
  try { json = await response.json(); }
  catch { throw new ApiError(response.status, 'The server returned an unreadable response. Try again.'); }
  if (!response.ok) throw new ApiError(response.status, json.error?.message ?? 'Unable to complete the request.');
  if (!json.data) throw new ApiError(response.status, 'The server returned an incomplete response.');
  return json.data;
}

export async function request<T>(path: string, options: { body?: object; csrf?: string; method?: 'POST' | 'PATCH' } = {}): Promise<T> {
  let complete: ReturnType<typeof startOperation>;
  try { complete = options.body === undefined ? undefined : startOperation(path, options.body); }
  catch (error) { throw new ApiError(409, error instanceof Error ? error.message : 'Operation awaiting review.'); }
  try {
    const result = await performRequest<T>(path, options);
    if (options.body !== undefined && !path.startsWith('/auth/') && result === undefined) throw new ApiError(204, 'The server returned an incomplete response. Check saved records before another change.');
    complete?.('done');
    return result;
  } catch (error) {
    const uncertain = !(error instanceof ApiError) || error.status === 0 || error.status >= 500 || (error.status >= 200 && error.status < 300);
    complete?.(uncertain ? 'uncertain' : 'done');
    throw error;
  }
}

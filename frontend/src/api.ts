export interface FieldError { field: string; message: string }
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fieldErrors: FieldError[] = []) {
    super(message);
  }
}

export type RequestApi = <T>(path: string, init?: RequestInit) => Promise<T>;

export async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  const response = await fetch('/api/v1' + path, { ...init, headers });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    const message = problem.message || response.statusText || 'Request failed';
    throw new ApiError(response.status, response.status === 403 ? 'Permission denied. ' + message : message, problem.fieldErrors);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function json(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

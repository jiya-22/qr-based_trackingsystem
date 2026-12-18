const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
export const API_BASE_URL = configuredApiUrl.replace(/\/$/, '');

export type Role = 'ADMIN' | 'DEPARTMENT_HEAD' | 'STAFF';
export type AssetStatus = 'AVAILABLE' | 'ALLOTTED' | 'MAINTENANCE' | 'RETIRED';

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentId: string | null;
};

export type Asset = {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  purchaseDate: string | null;
  cost: string | number | null;
  departmentId: string | null;
  department?: { id: string; name: string } | null;
  room: string | null;
  status: AssetStatus;
  qrCodeRef: string | null;
  createdAt: string;
  updatedAt: string;
};

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export function apiUrl(path: string) {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiRequestError('Could not connect to the 4ARKS service. Check that the API is available.', 0);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string; code?: string } } | null;
    const message = body?.error?.message ?? (response.status === 401
      ? 'Your session has expired. Please sign in again.'
      : `The request failed (${response.status}).`);
    throw new ApiRequestError(message, response.status, body?.error?.code);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function apiJson<T>(path: string, body: unknown, method = 'POST') {
  return apiRequest<T>(path, { method, body: JSON.stringify(body) });
}

export async function downloadApiFile(path: string, filename: string) {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), { credentials: 'include', cache: 'no-store' });
  } catch {
    throw new ApiRequestError('Could not connect to the 4ARKS service. Check that the API is available.', 0);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new ApiRequestError(body?.error?.message ?? `The download failed (${response.status}).`, response.status);
  }

  const objectUrl = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export type HealthResponse = {
  status: 'ok';
  service: string;
  timestamp: string;
};

export async function getApiHealth(): Promise<HealthResponse> {
  const response = await fetch(apiUrl('/health'), { cache: 'no-store' });
  if (!response.ok) throw new Error(`API health check failed (${response.status})`);
  return response.json() as Promise<HealthResponse>;
}

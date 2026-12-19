import type { ApiError, CreateVisitRequest, Visit } from '@field-visits/shared';

// Native apps have no dev proxy, so the API base URL is absolute. `make mobile` sets
// EXPO_PUBLIC_API_URL to the Mac's LAN address; apps/mobile/.env can override it.
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!BASE_URL) throw new Error('EXPO_PUBLIC_API_URL is not set (run `make mobile`)');
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      // Skips ngrok's free-tier browser interstitial; harmless on a LAN address.
      'ngrok-skip-browser-warning': '1',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.error.message ?? `${res.status} ${res.statusText}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  listVisits: () => call<Visit[]>('/api/v1/visits'),
  createVisit: (body: CreateVisitRequest) =>
    call<Visit>('/api/v1/visits', { method: 'POST', body: JSON.stringify(body) }),
  checkIn: (id: number) => call<Visit>(`/api/v1/visits/${id}/check-in`, { method: 'POST' }),
  checkOut: (id: number) => call<Visit>(`/api/v1/visits/${id}/check-out`, { method: 'POST' }),
  deleteVisit: (id: number) => call<void>(`/api/v1/visits/${id}`, { method: 'DELETE' }),
};

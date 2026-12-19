import type { ApiError, CreateVisitRequest, HealthResponse, Visit } from '@field-visits/shared';

// Thin typed client. Same-origin in dev (Vite proxy) and in Docker (nginx proxy).
// The JSON content-type goes only on requests with a body: Fastify rejects a bodyless
// request that claims JSON, and 204 responses have nothing to parse.
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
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
  health: () => call<HealthResponse>('/health'),
  listVisits: () => call<Visit[]>('/api/v1/visits'),
  createVisit: (body: CreateVisitRequest) =>
    call<Visit>('/api/v1/visits', { method: 'POST', body: JSON.stringify(body) }),
  checkIn: (id: number) => call<Visit>(`/api/v1/visits/${id}/check-in`, { method: 'POST' }),
  checkOut: (id: number) => call<Visit>(`/api/v1/visits/${id}/check-out`, { method: 'POST' }),
  deleteVisit: (id: number) => call<void>(`/api/v1/visits/${id}`, { method: 'DELETE' }),
};

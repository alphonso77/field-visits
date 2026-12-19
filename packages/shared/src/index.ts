// Types shared between the API and the web client. Keep this runtime-free.

export interface Visit {
  id: number;
  name: string;
  createdAt: string; // ISO 8601
  /** Set while (and after) the visit has been checked in; null if never. */
  checkedInAt: string | null;
  /** Set on check-out; cleared by the next check-in. Checked in = checkedInAt && !checkedOutAt. */
  checkedOutAt: string | null;
}

export interface CreateVisitRequest {
  name: string;
}

export interface HealthResponse {
  status: 'ok';
  uptimeSeconds: number;
}

export interface ReadyResponse {
  status: 'ok' | 'degraded';
  checks: { database: 'ok' | 'error' };
}

export interface ApiError {
  error: { code: string; message: string };
}

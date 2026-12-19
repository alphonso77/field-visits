import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './db/client.js';

const hasDb = Boolean(process.env.DATABASE_URL);

const config = loadConfig({
  ...process.env,
  NODE_ENV: 'test',
  LOG_LEVEL: 'fatal',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://unused:unused@localhost:1/unused',
});
const db = createDb(config.DATABASE_URL);
const app = buildApp({ config, db });

beforeAll(() => app.ready());
afterAll(() => app.close());

describe('health', () => {
  it('GET /health is ok without a database', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
  });

  it('unknown routes get the error envelope', async () => {
    const res = await app.inject({ method: 'GET', url: '/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});

describe.skipIf(!hasDb)('visits (needs DATABASE_URL)', () => {
  it('rejects an empty name', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/visits', payload: { name: '' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('creates and lists', async () => {
    const name = `test-${Date.now()}`;
    const created = await app.inject({ method: 'POST', url: '/api/v1/visits', payload: { name } });
    expect(created.statusCode).toBe(201);
    const list = await app.inject({ method: 'GET', url: '/api/v1/visits' });
    expect(list.statusCode).toBe(200);
    expect(list.json().some((i: { name: string }) => i.name === name)).toBe(true);
  });

  it('deletes, then 404s, and rejects a bad id', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/visits',
      payload: { name: `del-${Date.now()}` },
    });
    const { id } = created.json();
    const del = await app.inject({ method: 'DELETE', url: `/api/v1/visits/${id}` });
    expect(del.statusCode).toBe(204);
    const again = await app.inject({ method: 'DELETE', url: `/api/v1/visits/${id}` });
    expect(again.statusCode).toBe(404);
    const bad = await app.inject({ method: 'DELETE', url: '/api/v1/visits/abc' });
    expect(bad.statusCode).toBe(400);
  });

  it('checks in and out, rejecting repeats and unknown ids', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/visits',
      payload: { name: `chk-${Date.now()}` },
    });
    const { id } = created.json();
    expect(created.json().checkedInAt).toBeNull();
    const post = (action: string, target: number | string = id) =>
      app.inject({ method: 'POST', url: `/api/v1/visits/${target}/${action}` });

    expect((await post('check-out')).statusCode).toBe(409); // never checked in
    const inRes = await post('check-in');
    expect(inRes.statusCode).toBe(200);
    expect(inRes.json().checkedInAt).not.toBeNull();
    expect(inRes.json().checkedOutAt).toBeNull();
    expect((await post('check-in')).statusCode).toBe(409); // already in
    const outRes = await post('check-out');
    expect(outRes.statusCode).toBe(200);
    expect(outRes.json().checkedOutAt).not.toBeNull();
    expect((await post('check-in')).json().checkedOutAt).toBeNull(); // back in
    expect((await post('check-in', 999999999)).statusCode).toBe(404);
    expect((await post('check-in', 'abc')).statusCode).toBe(400);
    await app.inject({ method: 'DELETE', url: `/api/v1/visits/${id}` });
  });

  // Streams need a real socket: app.inject cannot hold a response open. `connection: close`
  // on each request keeps app.close() from waiting on an idle keep-alive socket.
  it('streams a visits-changed event on connect, after a create and after a delete', async () => {
    const base = await app.listen({ port: 0, host: '127.0.0.1' });
    const signal = AbortSignal.timeout(5000);
    const res = await fetch(`${base}/api/v1/visits/events`, {
      headers: { connection: 'close' },
      signal,
    });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let seen = '';
    const count = () => seen.split('event: visits-changed').length - 1;
    const waitFor = async (n: number) => {
      while (count() < n) {
        const { done, value } = await reader.read();
        if (done) throw new Error('stream ended early');
        seen += decoder.decode(value);
      }
    };

    await waitFor(1); // sent on connect
    const created = await fetch(`${base}/api/v1/visits`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', connection: 'close' },
      body: JSON.stringify({ name: `sse-${Date.now()}` }),
      signal,
    });
    const { id } = (await created.json()) as { id: number };
    await waitFor(2); // sent by the create
    const removed = await fetch(`${base}/api/v1/visits/${id}`, {
      method: 'DELETE',
      headers: { connection: 'close' },
      signal,
    });
    await removed.arrayBuffer();
    await waitFor(3); // sent by the delete
    await reader.cancel();
  });

  it('GET /ready reports the database', async () => {
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json().checks.database).toBe('ok');
  });
});

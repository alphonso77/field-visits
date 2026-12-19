import type { HealthResponse, ReadyResponse } from '@field-visits/shared';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { ZodError } from 'zod';
import type { Config } from './config.js';
import type { createDb } from './db/client.js';
import { createChangeEvents } from './events.js';
import { createVisitSchema, visitIdSchema, visitsService } from './visits/service.js';

export interface AppDeps {
  config: Config;
  db: ReturnType<typeof createDb>;
}

export function buildApp({ config, db }: AppDeps) {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    genReqId: () => crypto.randomUUID(),
  });

  app.register(helmet);
  app.register(cors, { origin: config.CORS_ORIGINS.length ? config.CORS_ORIGINS : false });
  app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } }),
  );

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: err.issues.map((i) => i.message).join('; ') },
      });
    }
    app.log.error(err);
    const e = err as { statusCode?: number; message?: string };
    const status = e.statusCode && e.statusCode >= 400 ? e.statusCode : 500;
    return reply.status(status).send({
      error: {
        code: status === 500 ? 'INTERNAL' : 'REQUEST_ERROR',
        message: status === 500 ? 'Internal error' : (e.message ?? 'Request error'),
      },
    });
  });

  app.get(
    '/health',
    async (): Promise<HealthResponse> => ({
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
    }),
  );

  app.get('/ready', async (_req, reply) => {
    const ok = await db.ping();
    const body: ReadyResponse = {
      status: ok ? 'ok' : 'degraded',
      checks: { database: ok ? 'ok' : 'error' },
    };
    return reply.status(ok ? 200 : 503).send(body);
  });

  const visits = visitsService(db.db);
  const events = createChangeEvents('visits-changed');
  // Server-sent events: one long-lived response per client (see events.ts). The reply is
  // hijacked, so helmet and CORS headers do not apply to this route.
  app.get('/api/v1/visits/events', (req, reply) => {
    reply.hijack();
    events.attach(req.raw, reply.raw);
  });
  app.get('/api/v1/visits', async () => visits.list());
  app.post('/api/v1/visits', async (req, reply) => {
    const created = await visits.create(createVisitSchema.parse(req.body));
    events.publish();
    return reply.status(201).send(created);
  });
  for (const [action, run] of [
    ['check-in', (id: number) => visits.checkIn(id)],
    ['check-out', (id: number) => visits.checkOut(id)],
  ] as const) {
    app.post(`/api/v1/visits/:id/${action}`, async (req, reply) => {
      const { id } = visitIdSchema.parse(req.params);
      const result = await run(id);
      if (result.status === 'not_found') {
        return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } });
      }
      if (result.status === 'conflict') {
        const message = action === 'check-in' ? 'Already checked in' : 'Not checked in';
        return reply.status(409).send({ error: { code: 'CONFLICT', message } });
      }
      events.publish();
      return result.visit;
    });
  }
  app.delete('/api/v1/visits/:id', async (req, reply) => {
    const { id } = visitIdSchema.parse(req.params);
    const removed = await visits.remove(id);
    if (!removed) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } });
    }
    events.publish();
    return reply.status(204).send();
  });

  app.addHook('onClose', async () => {
    events.closeAll(); // open streams would otherwise block shutdown
    await db.close();
  });
  return app;
}

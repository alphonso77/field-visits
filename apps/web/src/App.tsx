import type { Visit } from '@field-visits/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from './api.js';

export function App() {
  const [health, setHealth] = useState<'checking' | 'ok' | 'down'>('checking');
  const [rows, setRows] = useState<Visit[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .health()
      .then(() => setHealth('ok'))
      .catch(() => setHealth('down'));
    api
      .listVisits()
      .then(setRows)
      .catch((e: Error) => setError(e.message));
  }, []);

  // Live updates: the API pushes a `visits-changed` signal over server-sent events;
  // refetch on each one. EventSource reconnects by itself and the API signals on reconnect.
  useEffect(() => {
    const source = new EventSource('/api/v1/visits/events');
    source.addEventListener('visits-changed', () => {
      api
        .listVisits()
        .then((next) =>
          setRows((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
        )
        .catch(() => {});
    });
    return () => source.close();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.createVisit({ name });
      setRows((prev) => [created, ...prev]);
      setName('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onDelete(id: number) {
    setError(null);
    try {
      await api.deleteVisit(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main>
      <h1>field-visits</h1>
      <p>
        API: <strong data-testid="health">{health}</strong>
      </p>
      <form onSubmit={onSubmit}>
        <input
          aria-label="New visit name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New visit"
        />
        <button type="submit" disabled={!name.trim()}>
          Add
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            {row.name} <small>{new Date(row.createdAt).toLocaleString()}</small>{' '}
            <button
              type="button"
              aria-label={`Delete ${row.name}`}
              onClick={() => onDelete(row.id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

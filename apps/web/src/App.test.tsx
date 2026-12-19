import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.js';

// jsdom has no EventSource; this fake lets a test fire the server's change signal.
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  listeners = new Map<string, () => void>();
  closed = false;
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
  addEventListener(type: string, fn: () => void) {
    this.listeners.set(type, fn);
  }
  close() {
    this.closed = true;
  }
}

type Row = {
  id: number;
  name: string;
  createdAt: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
};
const row = (r: Partial<Row> & Pick<Row, 'id' | 'name'>): Row => ({
  createdAt: new Date().toISOString(),
  checkedInAt: null,
  checkedOutAt: null,
  ...r,
});

function stubApi(rows: () => Row[]) {
  vi.stubGlobal('EventSource', FakeEventSource);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const m = url.match(/visits\/(\d+)\/check-(in|out)$/);
      if (m) {
        const r = rows().find((x) => x.id === Number(m[1])) as Row;
        const now = new Date().toISOString();
        return new Response(
          JSON.stringify(
            m[2] === 'in'
              ? { ...r, checkedInAt: now, checkedOutAt: null }
              : { ...r, checkedOutAt: now },
          ),
          { status: 200 },
        );
      }
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      const body = url.endsWith('/health') ? { status: 'ok', uptimeSeconds: 1 } : rows();
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
}

// Testing Library only auto-cleans with Vitest globals on, which this project leaves off.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  FakeEventSource.instances = [];
});

describe('App', () => {
  it('renders the title and reports API health', async () => {
    stubApi(() => []);
    render(<App />);
    expect(screen.getByRole('heading', { name: 'field-visits' })).toBeInTheDocument();
    expect(await screen.findByTestId('health')).toHaveTextContent('ok');
  });

  it('deletes a row through the API', async () => {
    stubApi(() => [row({ id: 7, name: 'to-delete' })]);
    render(<App />);
    const button = await screen.findByRole('button', { name: 'Delete to-delete' });
    await act(async () => button.click());
    expect(screen.queryByText(/to-delete/)).not.toBeInTheDocument();
    const calls = (fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls;
    expect(
      calls.some(([url, init]) => url === '/api/v1/visits/7' && init?.method === 'DELETE'),
    ).toBe(true);
  });

  it('refetches the list when the server signals a change', async () => {
    let rows: Row[] = [];
    stubApi(() => rows);
    render(<App />);
    await screen.findByTestId('health');
    const source = FakeEventSource.instances[0];
    expect(source?.url).toBe('/api/v1/visits/events');

    rows = [row({ id: 1, name: 'pushed-row' })];
    await act(async () => source?.listeners.get('visits-changed')?.());
    expect(await screen.findByText(/pushed-row/)).toBeInTheDocument();
  });

  it('lists checked-in visits at the top and toggles with the button', async () => {
    stubApi(() => [
      row({ id: 1, name: 'acme', checkedInAt: new Date().toISOString() }),
      row({ id: 2, name: 'globex' }),
    ]);
    render(<App />);
    const live = await screen.findByTestId('checked-in');
    expect(live).toHaveTextContent('acme');
    expect(live).not.toHaveTextContent('globex');

    await act(async () => screen.getAllByRole('button', { name: 'Check in' })[0]?.click());
    expect(screen.getByTestId('checked-in')).toHaveTextContent('globex');
    await act(async () => screen.getAllByRole('button', { name: 'Check out' })[0]?.click());
    expect(screen.getByTestId('checked-in')).not.toHaveTextContent('acme');
  });
});

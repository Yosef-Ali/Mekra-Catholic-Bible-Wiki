// @vitest-environment node
/**
 * Real requests, with bodies, through the whole Express app.
 *
 * The routes had unit tests around them but nothing ever sent one a request
 * body, so for months every editor action hung on the dev server unnoticed.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

const state = vi.hoisted(() => ({ rows: [] as any[], fail: false, updates: [] as any[] }));

// A stand-in for the database: every query resolves to state.rows, or throws.
vi.mock('../services/db', () => {
  const result = () => (state.fail ? Promise.reject(new Error('Failed query: select "secret_column" from ...')) : Promise.resolve(state.rows));
  const chain: any = new Proxy(function () {}, {
    get: (_t, p) => {
      if (p === 'then') { const r = result(); return r.then.bind(r); }
      return (...a: any[]) => { if (p === 'set') state.updates.push(a[0]); return chain; };
    },
    apply: () => chain,
  });
  return { db: { select: () => chain, update: () => chain, insert: () => chain, execute: () => result() }, sql: () => result() };
});

let server: http.Server;
let base = '';
const realFetch = globalThis.fetch;

beforeAll(async () => {
  process.env.ADMIN_TOKEN = 'test-token';
  process.env.OLLAMA_API_KEY = 'x';
  const { default: app } = await import('../server/app');
  server = http.createServer(app as any);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { globalThis.fetch = realFetch; server.close(); });
beforeEach(() => { state.rows = []; state.fail = false; state.updates = []; vi.spyOn(console, 'error').mockImplementation(() => {}); });

const send = (method: string, path: string, body?: unknown, token: string | null = 'test-token') =>
  realFetch(base + path, {
    method,
    signal: AbortSignal.timeout(3000),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('requests with a body are answered, not left hanging', () => {
  it.each([
    ['PUT', '/api/chapters/1/1'],
    ['POST', '/api/chapters/search'],
    ['POST', '/api/ai/proofread'],
    ['POST', '/api/ai/ocr'],
    ['POST', '/api/ai/chat'],
    ['PUT', '/api/readings/2026-12-23'],
  ])('%s %s with an empty body is a 400', async (method, path) => {
    expect((await send(method, path, {})).status).toBe(400);
  });

  it('saves a chapter', async () => {
    state.rows = [{ id: 1 }];
    const content = { sections: [{ type: 'prose', verses: [{ verse_number: 1, text: 'ቃል' }] }] };
    const res = await send('PUT', '/api/chapters/1/1', { content });
    expect(res.status).toBe(200);
    expect(state.updates[0].content).toEqual(content);
  });
});

describe('failures are honest', () => {
  it('a missing chapter is 404', async () => {
    expect((await send('GET', '/api/chapters/1/999')).status).toBe(404);
  });
  it.each(['/api/chapters/1/1', '/api/books', '/api/readings/2026-12-23'])('%s is 500 when the database is down, without leaking the query', async (path) => {
    state.fail = true;
    const res = await send('GET', path);
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('secret_column');
  });
  it('malformed JSON is 400', async () => {
    const res = await realFetch(base + '/api/ai/chat-stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops', signal: AbortSignal.timeout(3000) });
    expect(res.status).toBe(400);
  });
});

it('searching every chapter needs the admin token', async () => {
  expect((await send('POST', '/api/chapters/search', { pattern: 'x' }, null)).status).toBe(401);
});

describe('chat stream', () => {
  const ollama = (steps: Array<string | Error>) => {
    globalThis.fetch = vi.fn(async () => new Response(new ReadableStream({
      async start(c) {
        for (const s of steps) {
          await new Promise((r) => setTimeout(r, 15));
          if (s instanceof Error) { c.error(s); return; }
          c.enqueue(new TextEncoder().encode(JSON.stringify({ message: { content: s } }) + '\n'));
        }
        c.enqueue(new TextEncoder().encode('{"done":true}\n')); c.close();
      },
    }))) as any;
  };
  it('delivers the whole answer and closes', async () => {
    ollama(['one ', 'two ', 'three']);
    const text = await (await send('POST', '/api/ai/chat-stream', { message: 'hi' }, null)).text();
    expect(text).toContain('three');
    expect(text).toContain('[DONE]');
  });
  it('reports an answer cut off half-way instead of starting a second one', async () => {
    ollama(['one ', new Error('lost')]);
    const text = await (await send('POST', '/api/ai/chat-stream', { message: 'hi' }, null)).text();
    expect(text).toContain('one');
    expect(text).toContain('"error":"interrupted"');
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });
});

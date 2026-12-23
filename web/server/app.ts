/**
 * The single Express app — one API definition for the whole project.
 *
 * Mounted three ways, all running this same code:
 *   - Vite dev server   → vite.config.ts calls server.middlewares.use(app)
 *   - `npm run server`  → server/index.ts, a plain listener on :3001
 *   - Vercel            → api/router.ts, the whole app as ONE function
 *
 * It is deliberately one function rather than a file per route: Vercel's
 * Hobby plan allows 12 functions per deployment and, outside Next.js, every
 * file under api/ becomes its own function. Splitting this API by route
 * would exceed that cap, and previously meant maintaining the same endpoint
 * twice — once here and once as a Vercel function that silently drifted.
 */
import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import pipelineRouter from './routes/pipeline.js';
import aiRouter from './routes/ai.js';
import wikiRouter from './routes/wiki.js';
import { apiMiddleware } from './middleware.js';
import { guardWrites } from './auth.js';

dotenv.config();

const app = express();

app.use(cors());

// @vercel/node parses JSON bodies itself and consumes the request stream, so
// express.json() would sit waiting for 'data' events that never arrive and
// the function would time out. Only parse when nothing has been parsed yet.
// (The same drain-order bug once bit the Vite middleware on PUT requests.)
const jsonParser = express.json({ limit: '4mb' });
app.use((req, res, next) => {
  if ((req as any).body !== undefined) return next();
  return jsonParser(req, res, next);
});

// Everything that can change data needs the admin token (see server/auth.ts).
// Mounted ahead of every router so no route can be reached around it.
app.use(guardWrites);

// The editor calls this to check a passphrase. guardWrites has already
// rejected the request if the token was missing or wrong.
app.post('/api/admin/verify', (_req, res) => {
  res.json({ success: true });
});

// The extraction pipeline spawns local scripts — from a GET request, with
// arguments taken from the query string. It is a workstation tool and must
// not exist on the public deployment at all.
if (!process.env.VERCEL) {
  app.get('/pipeline', (_req, res) => {
    res.sendFile(path.resolve(process.cwd(), 'pipeline-workflow.html'));
  });
  app.use('/api/pipeline', pipelineRouter);
}

// Routers
app.use('/api/ai', aiRouter);
app.use('/api/wiki', wikiRouter);

// books, chapters, users, readings and health. This is a connect-style
// middleware, which Express mounts directly — it stays the source of truth
// for these routes because it is what the dev server has always served.
app.use(apiMiddleware());

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('API Error:', err);
  if (res.headersSent) return;
  // Bad JSON or an oversized body is the caller's mistake (4xx), not ours.
  const status = err?.status >= 400 && err?.status < 500 ? err.status : 500;
  res.status(status).json({ success: false, error: status === 413 ? 'Request too large' : status < 500 ? 'Bad request' : 'Internal server error' });
});

export default app;

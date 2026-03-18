import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { readFileSync } from 'node:fs'
import burnRateRoute from './routes/burn-rate.js'
import errorsRoute from './routes/errors.js'
import exportRoute from './routes/export.js'
import heatmapRoute from './routes/heatmap.js'
import modelsRoute from './routes/models.js'
import overviewRoute from './routes/overview.js'
import sessionsRoute from './routes/sessions.js'
import timelineRoute from './routes/timeline.js'
import toolsBreakdownRoute from './routes/tools-breakdown.js'
import usersRoute from './routes/users.js'
import pluginsRoute from './routes/plugins.js'
import type { ApiError } from './types.js'

// Cache index.html at startup — the file never changes in production
const indexHtml = readFileSync('./public/index.html', 'utf-8')

const app = new Hono()

// ── Global middleware ──────────────────────────────────────────────────────

app.use('*', logger())

app.use(
  '/api/*',
  cors({
    origin: process.env.CORS_ORIGIN ?? '*',
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  }),
)

// ── API Routes ──────────────────────────────────────────────────────────────

app.route('/api/overview', overviewRoute)
app.route('/api/sessions', sessionsRoute)
app.route('/api/timeline', timelineRoute)
app.route('/api/heatmap', heatmapRoute)
app.route('/api/burn-rate', burnRateRoute)
app.route('/api/errors', errorsRoute)
app.route('/api/export', exportRoute)
app.route('/api/models', modelsRoute)
app.route('/api/tools-breakdown', toolsBreakdownRoute)
app.route('/api/users', usersRoute)
app.route('/api/plugins', pluginsRoute)

// ── Health check ───────────────────────────────────────────────────────────

app.get('/health', (c) => c.json({ status: 'ok' }))

// ── SPA static files (must remain last — catch-all fallback) ────────────────

app.use('*', serveStatic({ root: './public' }))

app.get('*', (c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: `Route not found: ${c.req.path}` } satisfies ApiError, 404)
  }
  return c.html(indexHtml)
})

// ── Global error handler ───────────────────────────────────────────────────

app.onError((err, c) => {
  console.error('[unhandled error]', err)
  const body: ApiError = {
    error: 'Internal server error',
    details: process.env.NODE_ENV !== 'production' ? err.message : undefined,
  }
  return c.json(body, 500)
})

// ── Start server ───────────────────────────────────────────────────────────

const port = Number(process.env.PORT ?? 8080)

serve({ fetch: app.fetch, port }, () => {
  console.log(`cc-analytics API listening on port ${port}`)
})

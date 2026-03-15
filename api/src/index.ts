import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { readFile } from 'node:fs/promises'
import burnRateRoute from './routes/burn-rate.js'
import errorsRoute from './routes/errors.js'
import exportRoute from './routes/export.js'
import heatmapRoute from './routes/heatmap.js'
import modelsRoute from './routes/models.js'
import overviewRoute from './routes/overview.js'
import sessionsRoute from './routes/sessions.js'
import timelineRoute from './routes/timeline.js'
import toolsBreakdownRoute from './routes/tools-breakdown.js'
import type { ApiError } from './types.js'

const app = new Hono()

// ── Global middleware ──────────────────────────────────────────────────────

app.use('*', logger())

app.use(
  '/api/*',
  cors({
    origin: process.env.CORS_ORIGIN ?? '*',
    allowMethods: ['GET', 'OPTIONS'],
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

// ── Health check ───────────────────────────────────────────────────────────

app.get('/health', (c) => c.json({ status: 'ok' }))

// ── SPA static files ────────────────────────────────────────────────────────

app.use('/assets/*', serveStatic({ root: './public' }))
app.use('/favicon.svg', serveStatic({ path: './public/favicon.svg' }))
app.use('/icons.svg', serveStatic({ path: './public/icons.svg' }))

// SPA fallback: serve index.html for all non-API routes (client-side routing)
app.get('*', async (c) => {
  const html = await readFile('./public/index.html', 'utf-8')
  return c.html(html)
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

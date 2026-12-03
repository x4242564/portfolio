import { Hono } from 'hono'
import admin from './routes/admin.ts'
import auth from './routes/auth.ts'
import media from './routes/media.ts'
import work from './routes/work.ts'
import { checkOrigin } from './middleware/origin.ts'
import { loadSession } from './middleware/session.ts'
import { requireUser } from './middleware/require-user.ts'
import { runDailyCleanup } from './services/cleanup.ts'
import type { AppEnv } from './types.ts'

const app = new Hono<AppEnv>()

app.get('/api/health', async (c) => {
    await c.env.DB.prepare('SELECT 1').first()
    return c.json({ ok: true })
})

// Order matters: reject cross-site writes first, then work out who is asking,
// then guard the admin API. Every app.use must come before the routes it covers
app.use('/api/*', checkOrigin)
app.use('/api/*', loadSession)
app.use('/api/admin/*', requireUser)

app.route('/api/auth', auth)
app.route('/api/work', work)
app.route('/api/admin', admin)

// Uploaded images. Outside /api, so the API middleware above doesn't run for them
app.route('/media', media)

// fetch serves every request; scheduled runs on the Cron Trigger in wrangler.jsonc
export default {
    fetch: app.fetch,
    async scheduled(_controller, env, ctx) {
        // waitUntil keeps the Worker alive until the cleanup finishes
        ctx.waitUntil(runDailyCleanup(env))
    },
} satisfies ExportedHandler<Env>

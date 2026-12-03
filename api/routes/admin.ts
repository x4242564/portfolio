import { Hono } from 'hono'
import { countWorkByCategory } from '../db/work.ts'
import type { AppEnv } from '../types.ts'

// Mounted at /api/admin, which worker.ts guards with requireUser. Every route here
// can assume c.var.user is set
const admin = new Hono<AppEnv>()

// Admin data is private, so browsers and caches must never store it
admin.use(async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
})

// GET /api/admin/summary: the numbers on the dashboard
admin.get('/summary', async (c) => {
    return c.json({ work: await countWorkByCategory(c.env.DB) })
})

export default admin

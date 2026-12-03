import { Hono } from 'hono'
import { findPublishedWork, isCategory, listPublishedWork } from '../db/work.ts'
import type { AppEnv } from '../types.ts'

const work = new Hono<AppEnv>()

// Public and the same for everyone, so browsers and the edge can cache it briefly (DESIGN 6, Caching)
work.use(async (c, next) => {
    await next()
    if (c.res.ok) c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=600')
})

// GET /api/work?category=design
work.get('/', async (c) => {
    const category = c.req.query('category') ?? ''
    if (!isCategory(category)) {
        return c.json({ error: { code: 'bad_request', message: 'category must be programming, design, illustration or game' } }, 400)
    }
    return c.json({ items: await listPublishedWork(c.env.DB, category) })
})

// GET /api/work/avision
work.get('/:slug', async (c) => {
    const item = await findPublishedWork(c.env.DB, c.req.param('slug'))
    if (!item) return c.json({ error: { code: 'not_found', message: 'No work with that slug' } }, 404)
    return c.json({ item })
})

export default work

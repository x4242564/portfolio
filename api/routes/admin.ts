import { Hono, type Context } from 'hono'
import {
    countWorkByCategory,
    createWork,
    deleteWork,
    findWorkById,
    listAllWork,
    SlugTakenError,
    updateWork,
} from '../db/work.ts'
import { parseWorkInput } from '../services/work-input.ts'
import type { AppEnv } from '../types.ts'

// Mounted at /api/admin, which worker.ts guards with requireUser. Every route here
// can assume c.var.user is set
const admin = new Hono<AppEnv>()

// Admin data is private, so browsers and caches must never store it
admin.use(async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
})

function badRequest(c: Context<AppEnv>, message: string) {
    return c.json({ error: { code: 'bad_request', message } }, 400)
}

function notFound(c: Context<AppEnv>) {
    return c.json({ error: { code: 'not_found', message: 'No work with that id' } }, 404)
}

function slugTaken(c: Context<AppEnv>) {
    return c.json({ error: { code: 'slug_taken', message: 'Another piece already uses that slug' } }, 409)
}

// The :id path segment as a positive whole number, or null
function parseId(value: string): number | null {
    const id = Number(value)
    return Number.isInteger(id) && id > 0 ? id : null
}

// Malformed JSON becomes null, which parseWorkInput rejects with a clear message
async function readBody(c: Context<AppEnv>) {
    return c.req.json<unknown>().catch(() => null)
}

// GET /api/admin/summary: the numbers on the dashboard
admin.get('/summary', async (c) => {
    return c.json({ work: await countWorkByCategory(c.env.DB) })
})

// GET /api/admin/work: every piece, including hidden ones (Manage Work, the Read in CRUD)
admin.get('/work', async (c) => {
    return c.json({ items: await listAllWork(c.env.DB) })
})

// GET /api/admin/work/:id: one piece for the editor
admin.get('/work/:id', async (c) => {
    const id = parseId(c.req.param('id'))
    const item = id ? await findWorkById(c.env.DB, id) : null
    return item ? c.json({ item }) : notFound(c)
})

// POST /api/admin/work: create (the C in CRUD)
admin.post('/work', async (c) => {
    const parsed = parseWorkInput(await readBody(c))
    if (!parsed.ok) return badRequest(c, parsed.message)
    try {
        return c.json({ item: await createWork(c.env.DB, parsed.value) }, 201)
    } catch (error) {
        if (error instanceof SlugTakenError) return slugTaken(c)
        throw error
    }
})

// PATCH /api/admin/work/:id: update (the U in CRUD). The editor always sends the whole piece
admin.patch('/work/:id', async (c) => {
    const id = parseId(c.req.param('id'))
    if (!id) return notFound(c)
    const parsed = parseWorkInput(await readBody(c))
    if (!parsed.ok) return badRequest(c, parsed.message)
    try {
        const item = await updateWork(c.env.DB, id, parsed.value)
        return item ? c.json({ item }) : notFound(c)
    } catch (error) {
        if (error instanceof SlugTakenError) return slugTaken(c)
        throw error
    }
})

// DELETE /api/admin/work/:id: delete (the D in CRUD)
admin.delete('/work/:id', async (c) => {
    const id = parseId(c.req.param('id'))
    if (!id || !(await deleteWork(c.env.DB, id))) return notFound(c)
    return c.body(null, 204)
})

export default admin

import { Hono, type Context } from 'hono'
import {
    countWorkByCategory,
    createWork,
    deleteWork,
    findWorkById,
    isImageInUse,
    listAllWork,
    SlugTakenError,
    updateWork,
} from '../db/work.ts'
import { deleteUnusedUploads } from '../services/cleanup.ts'
import { MAX_IMAGE_BYTES, mediaKey, newImageKey, sniffImageType } from '../services/images.ts'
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

// Deletes an uploaded image from R2 once no piece uses it. Repo images (/assets/...) are left alone
async function releaseImage(c: Context<AppEnv>, src: string) {
    const key = mediaKey(src)
    if (key && !(await isImageInUse(c.env.DB, src))) await c.env.IMAGES.delete(key)
}

// POST /api/admin/uploads: multipart/form-data with an "image" file. Stores it in R2 and
// returns { src: '/media/<key>' } for the editor to save on the piece
admin.post('/uploads', async (c) => {
    const form = await c.req.formData().catch(() => null)
    const file = form?.get('image')
    if (!(file instanceof File)) return badRequest(c, 'Choose an image to upload')
    if (file.size === 0) return badRequest(c, 'That file is empty')
    if (file.size > MAX_IMAGE_BYTES) {
        return c.json({ error: { code: 'too_large', message: 'Images must be 15 MB or smaller' } }, 413)
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    const type = sniffImageType(bytes)
    if (!type) {
        return c.json({ error: { code: 'unsupported_image', message: 'Images must be PNG, JPEG, WebP or GIF' } }, 415)
    }

    const key = newImageKey(file.name, type.ext)
    await c.env.IMAGES.put(key, bytes, { httpMetadata: { contentType: type.contentType } })
    return c.json({ src: `/media/${key}` }, 201)
})

// DELETE /api/admin/uploads with { src }: the editor dropping an upload it replaced before saving.
// Only deletes /media/ images that no piece uses, so it can't remove anything still shown
admin.delete('/uploads', async (c) => {
    const body = await readBody(c)
    const src = typeof body === 'object' && body !== null ? (body as { src?: unknown }).src : undefined
    if (typeof src !== 'string' || !mediaKey(src)) return badRequest(c, 'src must be a /media/ path')
    await releaseImage(c, src)
    return c.body(null, 204)
})

// POST /api/admin/cleanup: runs the daily unused-upload cleanup now (the dashboard button)
admin.post('/cleanup', async (c) => {
    return c.json(await deleteUnusedUploads(c.env))
})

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
        const before = await findWorkById(c.env.DB, id)
        const item = await updateWork(c.env.DB, id, parsed.value)
        if (!item) return notFound(c)
        // A replaced upload is no longer shown anywhere, so free it
        if (before && before.image.src !== item.image.src) await releaseImage(c, before.image.src)
        return c.json({ item })
    } catch (error) {
        if (error instanceof SlugTakenError) return slugTaken(c)
        throw error
    }
})

// DELETE /api/admin/work/:id: delete (the D in CRUD)
admin.delete('/work/:id', async (c) => {
    const id = parseId(c.req.param('id'))
    const deleted = id ? await deleteWork(c.env.DB, id) : null
    if (!deleted) return notFound(c)
    // Delete removes the piece's uploaded image too (DESIGN 8.1)
    await releaseImage(c, deleted.image.src)
    return c.body(null, 204)
})

export default admin

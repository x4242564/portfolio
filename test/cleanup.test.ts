import { createExecutionContext, createScheduledController, waitOnExecutionContext } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hashPassword } from '../api/services/password.ts'
import { deleteUnusedUploads, UNUSED_UPLOAD_GRACE_MS } from '../api/services/cleanup.ts'
import worker from '../api/worker.ts'

const ORIGIN = 'http://localhost'
const EMAIL = 'cleanup@example.com'
const PASSWORD = 'correct horse battery'
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])

// A moment after every object uploaded during the test counts as old
const AFTER_GRACE = () => Date.now() + UNUSED_UPLOAD_GRACE_MS + 60_000

let cookie = ''

function call(method: string, path: string, body?: unknown) {
    return exports.default.fetch(`${ORIGIN}${path}`, {
        method,
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', Cookie: cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
    })
}

async function put(key: string) {
    await env.IMAGES.put(key, PNG, { httpMetadata: { contentType: 'image/png' } })
}

async function exists(key: string) {
    return (await env.IMAGES.head(key)) !== null
}

// A piece that uses the given image
async function useImage(slug: string, src: string) {
    await env.DB.prepare(
        "INSERT INTO work_item (slug, title, category, purpose, image_src, image_alt) VALUES (?, ?, 'design', 'personal', ?, 'x')",
    )
        .bind(slug, slug, src)
        .run()
}

beforeAll(async () => {
    await env.DB.prepare('INSERT INTO user_account (email, display_name, password_hash) VALUES (?, ?, ?)')
        .bind(EMAIL, 'Cleaner', await hashPassword(PASSWORD))
        .run()
    const response = await exports.default.fetch(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.80' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    })
    cookie = (response.headers.get('Set-Cookie') ?? '').split(';')[0]
})

// Each test starts with an empty bucket and no pieces
beforeEach(async () => {
    const { objects } = await env.IMAGES.list()
    if (objects.length) await env.IMAGES.delete(objects.map((object) => object.key))
    await env.DB.prepare('DELETE FROM work_item').run()
})

describe('deleteUnusedUploads', () => {
    it('deletes old unused uploads and keeps the ones a piece uses', async () => {
        await put('work/used-1.png')
        await put('work/unused-1.png')
        await useImage('uses-it', '/media/work/used-1.png')

        expect(await deleteUnusedUploads(env, AFTER_GRACE())).toEqual({ checked: 2, deleted: 1 })
        expect(await exists('work/used-1.png')).toBe(true)
        expect(await exists('work/unused-1.png')).toBe(false)
    })

    it('keeps an unused upload younger than a day, which may just not be saved yet', async () => {
        await put('work/fresh.png')
        expect((await deleteUnusedUploads(env)).deleted).toBe(0)
        expect(await exists('work/fresh.png')).toBe(true)
    })

    it('only looks under work/, so anything else in the bucket is left alone', async () => {
        await put('other/keep-me.png')
        expect((await deleteUnusedUploads(env, AFTER_GRACE())).checked).toBe(0)
        expect(await exists('other/keep-me.png')).toBe(true)
    })

    it('handles more objects than one R2 list page (1000)', async () => {
        await Promise.all(Array.from({ length: 1005 }, (_, i) => put(`work/bulk-${i}.png`)))
        expect(await deleteUnusedUploads(env, AFTER_GRACE())).toEqual({ checked: 1005, deleted: 1005 })
        expect((await env.IMAGES.list({ prefix: 'work/' })).objects).toHaveLength(0)
        // Writing 1005 objects to the simulated bucket takes longer than the 5 second default
    }, 30_000)
})

describe('daily Cron Trigger', () => {
    it('runs the cleanup when the scheduled handler fires', async () => {
        // The handler uses the real clock, so it can't be moved a day forward here. This checks the
        // wiring instead: the run happens, a fresh unused upload survives it, and expired sessions go
        await put('work/never-saved.png')
        await env.DB.prepare("INSERT INTO session (id_hash, user_id, expires_at) VALUES ('expired', 1, '2000-01-01T00:00:00.000Z')").run()

        const ctx = createExecutionContext()
        await worker.scheduled(createScheduledController({ scheduledTime: Date.now(), cron: '0 9 * * *' }), env, ctx)
        await waitOnExecutionContext(ctx)

        expect(await exists('work/never-saved.png')).toBe(true)
        expect(await env.DB.prepare("SELECT 1 FROM session WHERE id_hash = 'expired'").first()).toBeNull()
    })
})

describe('DELETE /api/admin/uploads', () => {
    it('deletes an upload no piece uses', async () => {
        await put('work/replaced-before-save.png')
        expect((await call('DELETE', '/api/admin/uploads', { src: '/media/work/replaced-before-save.png' })).status).toBe(204)
        expect(await exists('work/replaced-before-save.png')).toBe(false)
    })

    it('keeps an upload a piece uses', async () => {
        await put('work/in-use.png')
        await useImage('in-use', '/media/work/in-use.png')
        expect((await call('DELETE', '/api/admin/uploads', { src: '/media/work/in-use.png' })).status).toBe(204)
        expect(await exists('work/in-use.png')).toBe(true)
    })

    it('rejects anything that is not a /media/ path', async () => {
        expect((await call('DELETE', '/api/admin/uploads', { src: '/assets/designs/nvidia-flyer.png' })).status).toBe(400)
        expect((await call('DELETE', '/api/admin/uploads', {})).status).toBe(400)
    })

    it('needs a login', async () => {
        const response = await exports.default.fetch(`${ORIGIN}/api/admin/uploads`, {
            method: 'DELETE',
            headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
            body: JSON.stringify({ src: '/media/work/x.png' }),
        })
        expect(response.status).toBe(401)
    })
})

describe('POST /api/admin/cleanup', () => {
    it('reports what it checked and deleted, and keeps fresh uploads', async () => {
        await put('work/just-uploaded.png')
        const response = await call('POST', '/api/admin/cleanup', {})
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ checked: 1, deleted: 0 })
    })
})

import { env, exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { hashPassword } from '../api/services/password.ts'

const ORIGIN = 'http://localhost'
const EMAIL = 'uploader@example.com'
const PASSWORD = 'correct horse battery'

// The smallest real files of each kind: the signature bytes plus a little padding
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')

let cookie = ''

// Posts a file the way the editor does: multipart/form-data from this site, logged in
function upload(bytes: Uint8Array, name: string, sessionCookie = cookie, origin = ORIGIN) {
    const form = new FormData()
    form.append('image', new File([bytes], name))
    return exports.default.fetch(`${ORIGIN}/api/admin/uploads`, {
        method: 'POST',
        headers: { Origin: origin, ...(sessionCookie ? { Cookie: sessionCookie } : {}) },
        body: form,
    })
}

async function uploadedSrc(response: Response) {
    return ((await response.json()) as { src: string }).src
}

async function errorCode(response: Response) {
    return ((await response.json()) as { error: { code: string } }).error.code
}

// JSON call to the admin API with the session cookie
function call(method: string, path: string, body?: unknown) {
    return exports.default.fetch(`${ORIGIN}${path}`, {
        method,
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', Cookie: cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
    })
}

function piece(slug: string, src: string) {
    return {
        slug,
        title: slug,
        category: 'design',
        purpose: 'personal',
        createdOn: null,
        summary: '',
        bodyMd: '',
        tools: [],
        image: { src, alt: 'test' },
        links: {},
        extraLinks: [],
        sortOrder: 0,
        published: true,
    }
}

beforeAll(async () => {
    await env.DB.prepare('INSERT INTO user_account (email, display_name, password_hash) VALUES (?, ?, ?)')
        .bind(EMAIL, 'Uploader', await hashPassword(PASSWORD))
        .run()
    const response = await exports.default.fetch(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.70' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    })
    cookie = (response.headers.get('Set-Cookie') ?? '').split(';')[0]
})

describe('POST /api/admin/uploads', () => {
    it('stores a PNG in R2 under a new work/ key and returns its /media path', async () => {
        const response = await upload(PNG, 'My Flyer.png')
        expect(response.status).toBe(201)
        const src = await uploadedSrc(response)
        expect(src).toMatch(/^\/media\/work\/my-flyer-[a-f0-9]{12}\.png$/)

        const object = await env.IMAGES.get(src.slice('/media/'.length))
        expect(object?.httpMetadata?.contentType).toBe('image/png')
    })

    it('never reuses a key, even for the same file', async () => {
        const first = await uploadedSrc(await upload(PNG, 'same.png'))
        const second = await uploadedSrc(await upload(PNG, 'same.png'))
        expect(first).not.toBe(second)
    })

    it('trusts the bytes, not the file name: a JPEG named .png is stored as a JPEG', async () => {
        const src = await uploadedSrc(await upload(JPEG, 'photo.png'))
        expect(src).toMatch(/\.jpg$/)
    })

    it('accepts WebP', async () => {
        expect((await upload(WEBP, 'art.webp')).status).toBe(201)
    })

    it('rejects SVG, even named .png, with 415', async () => {
        const response = await upload(SVG, 'innocent.png')
        expect(response.status).toBe(415)
        expect(await errorCode(response)).toBe('unsupported_image')
    })

    it('rejects a file over 15 MB with 413', async () => {
        const big = new Uint8Array(15 * 1024 * 1024 + 1)
        big.set(PNG)
        expect((await upload(big, 'huge.png')).status).toBe(413)
    })

    it('rejects a request without a file with 400', async () => {
        const response = await exports.default.fetch(`${ORIGIN}/api/admin/uploads`, {
            method: 'POST',
            headers: { Origin: ORIGIN, Cookie: cookie },
            body: new FormData(),
        })
        expect(response.status).toBe(400)
    })

    it('needs a login (401) and a same-site Origin (403)', async () => {
        expect((await upload(PNG, 'x.png', '')).status).toBe(401)
        expect((await upload(PNG, 'x.png', cookie, 'https://evil.example')).status).toBe(403)
    })

    it('only allows multipart on the upload route: other admin writes still need JSON', async () => {
        const form = new FormData()
        form.append('slug', 'x')
        const response = await exports.default.fetch(`${ORIGIN}/api/admin/work`, {
            method: 'POST',
            headers: { Origin: ORIGIN, Cookie: cookie },
            body: form,
        })
        expect(response.status).toBe(415)
    })
})

describe('GET /media/:key', () => {
    it('serves the image with its stored type, nosniff and a long immutable cache', async () => {
        const src = await uploadedSrc(await upload(PNG, 'served.png'))
        const response = await exports.default.fetch(`${ORIGIN}${src}`)
        expect(response.status).toBe(200)
        expect(response.headers.get('Content-Type')).toBe('image/png')
        expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
        expect(response.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
        expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG)
    })

    it('returns 404 for a key that does not exist', async () => {
        expect((await exports.default.fetch(`${ORIGIN}/media/work/missing.png`)).status).toBe(404)
    })
})

describe('R2 cleanup', () => {
    it('deleting a piece deletes its uploaded image', async () => {
        const src = await uploadedSrc(await upload(PNG, 'doomed.png'))
        const { item } = (await (await call('POST', '/api/admin/work', piece('doomed', src))).json()) as { item: { id: number } }

        expect((await call('DELETE', `/api/admin/work/${item.id}`)).status).toBe(204)
        expect(await env.IMAGES.get(src.slice('/media/'.length))).toBeNull()
    })

    it('replacing a piece image deletes the old upload and keeps the new one', async () => {
        const oldSrc = await uploadedSrc(await upload(PNG, 'old.png'))
        const newSrc = await uploadedSrc(await upload(PNG, 'new.png'))
        const { item } = (await (await call('POST', '/api/admin/work', piece('replaced', oldSrc))).json()) as { item: { id: number } }

        expect((await call('PATCH', `/api/admin/work/${item.id}`, piece('replaced', newSrc))).status).toBe(200)
        expect(await env.IMAGES.get(oldSrc.slice('/media/'.length))).toBeNull()
        expect(await env.IMAGES.get(newSrc.slice('/media/'.length))).not.toBeNull()
    })

    it('keeps an upload that another piece still uses', async () => {
        const src = await uploadedSrc(await upload(PNG, 'shared.png'))
        const first = (await (await call('POST', '/api/admin/work', piece('shared-a', src))).json()) as { item: { id: number } }
        await call('POST', '/api/admin/work', piece('shared-b', src))

        await call('DELETE', `/api/admin/work/${first.item.id}`)
        expect(await env.IMAGES.get(src.slice('/media/'.length))).not.toBeNull()
    })
})

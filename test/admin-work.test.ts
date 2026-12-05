import { env, exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { hashPassword } from '../api/services/password.ts'

const ORIGIN = 'http://localhost'
const EMAIL = 'work-admin@example.com'
const PASSWORD = 'correct horse battery'

let cookie = ''

type Item = {
    id: number
    slug: string
    title: string
    tools: string[]
    links: { type: string; url: string; label?: string }[]
    published: boolean
}

// Calls the Worker the way the editor does: same origin, JSON, with the session cookie
function call(method: string, path: string, body?: unknown, sessionCookie = cookie) {
    return exports.default.fetch(`${ORIGIN}${path}`, {
        method,
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...(sessionCookie ? { Cookie: sessionCookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
    })
}

// A complete, valid piece. Tests override the fields they care about
function piece(overrides: Record<string, unknown> = {}) {
    return {
        slug: 'test-piece',
        title: 'Test Piece',
        category: 'illustration',
        purpose: 'personal',
        createdOn: '2026-12-03',
        summary: 'A summary',
        bodyMd: '',
        tools: ['Krita'],
        image: { src: '/assets/illustrations/test.png', alt: 'A test drawing' },
        links: [{ type: 'github', url: 'https://github.com/example/repo' }],
        sortOrder: 5,
        published: true,
        ...overrides,
    }
}

async function errorCode(response: Response) {
    return ((await response.json()) as { error: { code: string } }).error.code
}

beforeAll(async () => {
    await env.DB.prepare('INSERT INTO user_account (email, display_name, password_hash) VALUES (?, ?, ?)')
        .bind(EMAIL, 'Work Admin', await hashPassword(PASSWORD))
        .run()
    const response = await exports.default.fetch(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.60' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    })
    cookie = (response.headers.get('Set-Cookie') ?? '').split(';')[0]
})

describe('admin work API needs a login (R5)', () => {
    it('rejects every method without a session with 401', async () => {
        expect((await call('GET', '/api/admin/work', undefined, '')).status).toBe(401)
        expect((await call('POST', '/api/admin/work', piece(), '')).status).toBe(401)
        expect((await call('PATCH', '/api/admin/work/1', piece(), '')).status).toBe(401)
        expect((await call('DELETE', '/api/admin/work/1', undefined, '')).status).toBe(401)
    })
})

describe('admin work CRUD (R6)', () => {
    it('creates, reads, updates and deletes a piece', async () => {
        // Create
        const created = await call('POST', '/api/admin/work', piece({ slug: 'crud-piece' }))
        expect(created.status).toBe(201)
        const { item } = (await created.json()) as { item: Item }
        expect(item).toMatchObject({ slug: 'crud-piece', tools: ['Krita'], published: true })

        // Read: one, and in the full list
        expect((await call('GET', `/api/admin/work/${item.id}`)).status).toBe(200)
        const { items } = (await (await call('GET', '/api/admin/work')).json()) as { items: Item[] }
        expect(items.some((i) => i.id === item.id)).toBe(true)

        // Update
        const updated = await call('PATCH', `/api/admin/work/${item.id}`, piece({ slug: 'crud-piece', title: 'Renamed', tools: [] }))
        expect(updated.status).toBe(200)
        expect(((await updated.json()) as { item: Item }).item).toMatchObject({ title: 'Renamed', tools: [] })

        // Delete, then it's gone
        expect((await call('DELETE', `/api/admin/work/${item.id}`)).status).toBe(204)
        expect((await call('GET', `/api/admin/work/${item.id}`)).status).toBe(404)
        expect((await call('DELETE', `/api/admin/work/${item.id}`)).status).toBe(404)
    })

    it('lists hidden pieces to the admin but keeps them off the public API', async () => {
        const created = await call('POST', '/api/admin/work', piece({ slug: 'hidden-piece', published: false }))
        const { item } = (await created.json()) as { item: Item }

        const { items } = (await (await call('GET', '/api/admin/work')).json()) as { items: Item[] }
        expect(items.find((i) => i.id === item.id)?.published).toBe(false)
        expect((await exports.default.fetch(`${ORIGIN}/api/work/hidden-piece`)).status).toBe(404)
    })

    it('rejects a slug another piece already uses with 409', async () => {
        await call('POST', '/api/admin/work', piece({ slug: 'taken' }))
        const second = await call('POST', '/api/admin/work', piece({ slug: 'taken' }))
        expect(second.status).toBe(409)
        expect(await errorCode(second)).toBe('slug_taken')
    })

    it('stores every link type in order, and shows them on the public API', async () => {
        const links = [
            { type: 'instagram', url: 'https://instagram.com/example' },
            { type: 'github', url: 'https://github.com/example/repo' },
            { type: 'other', url: 'https://example.com/slides', label: 'Slides' },
            { type: 'website', url: 'https://example.com/' },
            { type: 'devpost', url: 'https://devpost.com/software/example' },
            { type: 'other', url: 'https://example.com/unnamed' },
        ]
        const created = await call('POST', '/api/admin/work', piece({ slug: 'linked-piece', links }))
        expect(((await created.json()) as { item: Item }).item.links).toEqual(links)

        const publicItem = (await (await exports.default.fetch(`${ORIGIN}/api/work/linked-piece`)).json()) as { item: Item }
        expect(publicItem.item.links).toEqual(links)
    })

    it('keeps a name only on "other" links', async () => {
        const created = await call('POST', '/api/admin/work', piece({ slug: 'named-github', links: [{ type: 'github', url: 'https://github.com/x', label: 'Mine' }] }))
        expect(((await created.json()) as { item: Item }).item.links).toEqual([{ type: 'github', url: 'https://github.com/x' }])
    })

    it('treats missing links as none', async () => {
        const { links: _, ...withoutLinks } = piece({ slug: 'no-links' })
        const created = await call('POST', '/api/admin/work', withoutLinks)
        expect(created.status).toBe(201)
        expect(((await created.json()) as { item: Item }).item.links).toEqual([])
    })

    it('returns 404 when updating a piece that does not exist', async () => {
        expect((await call('PATCH', '/api/admin/work/999999', piece({ slug: 'ghost' }))).status).toBe(404)
    })
})

describe('admin work input validation', () => {
    // Each case breaks one field of an otherwise valid piece
    const invalid: [string, Record<string, unknown>][] = [
        ['a slug with spaces', { slug: 'Not A Slug' }],
        ['an unknown category', { category: 'poetry' }],
        ['an unknown purpose', { purpose: 'fun' }],
        ['a malformed date', { createdOn: '12/03/2026' }],
        ['an empty title', { title: '   ' }],
        ['an off-site image', { image: { src: 'https://evil.example/x.png', alt: 'x' } }],
        ['a javascript: link', { links: [{ type: 'website', url: 'javascript:alert(1)' }] }],
        ['a plain http link', { links: [{ type: 'website', url: 'http://example.com' }] }],
        ['an unknown link type', { links: [{ type: 'myspace', url: 'https://example.com' }] }],
        ['a link without a URL', { links: [{ type: 'github', url: ' ' }] }],
        ['tools that are not a list', { tools: 'Krita' }],
        ['a fractional sort order', { sortOrder: 1.5 }],
        ['links that are not a list', { links: { github: 'https://github.com/x' } }],
        ['more than 10 links', { links: Array.from({ length: 11 }, () => ({ type: 'other', url: 'https://example.com' })) }],
    ]

    for (const [name, overrides] of invalid) {
        it(`rejects ${name} with 400`, async () => {
            const response = await call('POST', '/api/admin/work', piece({ slug: 'invalid-piece', ...overrides }))
            expect(response.status).toBe(400)
            expect(await errorCode(response)).toBe('bad_request')
        })
    }

    it('rejects a body that is not JSON with 400', async () => {
        const response = await exports.default.fetch(`${ORIGIN}/api/admin/work`, {
            method: 'POST',
            headers: { Origin: ORIGIN, 'Content-Type': 'application/json', Cookie: cookie },
            body: '{not json',
        })
        expect(response.status).toBe(400)
    })
})

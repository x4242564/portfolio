import { env, exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { hashPassword } from '../api/services/password.ts'

const ORIGIN = 'http://localhost'
const EMAIL = 'admin-test@example.com'
const PASSWORD = 'correct horse battery'

let cookie = ''

function summary(sessionCookie?: string) {
    return exports.default.fetch(`${ORIGIN}/api/admin/summary`, { headers: sessionCookie ? { Cookie: sessionCookie } : {} })
}

beforeAll(async () => {
    await env.DB.prepare('INSERT INTO user_account (email, display_name, password_hash) VALUES (?, ?, ?)')
        .bind(EMAIL, 'Admin Test', await hashPassword(PASSWORD))
        .run()

    // Two published design pieces and one hidden one
    const insert = env.DB.prepare(
        "INSERT INTO work_item (slug, title, category, purpose, image_src, image_alt, published) VALUES (?, ?, 'design', 'personal', '/x.png', 'x', ?)",
    )
    await env.DB.batch([insert.bind('a', 'A', 1), insert.bind('b', 'B', 1), insert.bind('c', 'C', 0)])

    // Log in the way the site does and keep the session cookie, "session=abc"
    const response = await exports.default.fetch(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.50' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    })
    cookie = (response.headers.get('Set-Cookie') ?? '').split(';')[0]
})

describe('GET /api/admin/summary', () => {
    it('rejects a request without a session with 401 (R5)', async () => {
        const response = await summary()
        expect(response.status).toBe(401)
        expect(((await response.json()) as { error: { code: string } }).error.code).toBe('unauthorized')
    })

    it('rejects a made-up session cookie with 401', async () => {
        expect((await summary('session=not-a-real-token')).status).toBe(401)
    })

    it('returns work counts per category, published and hidden, when logged in', async () => {
        const response = await summary(cookie)
        expect(response.status).toBe(200)
        const { work } = (await response.json()) as { work: Record<string, { published: number; hidden: number }> }
        expect(work.design).toEqual({ published: 2, hidden: 1 })
        // Categories with nothing in them still show up, as zero
        expect(work.illustration).toEqual({ published: 0, hidden: 0 })
    })

    it('is never cached', async () => {
        expect((await summary(cookie)).headers.get('Cache-Control')).toBe('no-store')
    })
})

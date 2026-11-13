import { env, exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import { hashPassword } from '../api/services/password.ts'

const ORIGIN = 'http://localhost'
const EMAIL = 'test@example.com'
const PASSWORD = 'correct horse battery'

// Calls the Worker the way the site does: same origin, JSON, from one IP
function post(path: string, body: unknown, ip = '203.0.113.1', cookie?: string) {
    return exports.default.fetch(`${ORIGIN}${path}`, {
        method: 'POST',
        headers: {
            Origin: ORIGIN,
            'Content-Type': 'application/json',
            'CF-Connecting-IP': ip,
            ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
    })
}

function me(cookie?: string) {
    return exports.default.fetch(`${ORIGIN}/api/auth/me`, { headers: cookie ? { Cookie: cookie } : {} })
}

// "session=abc; HttpOnly; ..." -> "session=abc", which is what a browser sends back
function sessionCookie(response: Response) {
    return (response.headers.get('Set-Cookie') ?? '').split(';')[0]
}

// The code from an { error: { code, message } } response body
async function errorCode(response: Response) {
    return ((await response.json()) as { error: { code: string } }).error.code
}

beforeAll(async () => {
    await env.DB.prepare('INSERT INTO user_account (email, display_name, password_hash) VALUES (?, ?, ?)')
        .bind(EMAIL, 'Test User', await hashPassword(PASSWORD))
        .run()
})

describe('login', () => {
    it('logs in and sets a browser-session cookie', async () => {
        const response = await post('/api/auth/login', { email: EMAIL, password: PASSWORD })
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ user: { name: 'Test User', email: EMAIL } })

        const setCookie = response.headers.get('Set-Cookie') ?? ''
        expect(setCookie).toContain('HttpOnly')
        expect(setCookie).toContain('Secure')
        expect(setCookie).toContain('SameSite=Lax')
        expect(setCookie).not.toMatch(/Max-Age|Expires/i) // R8: ends when the browser closes
        expect(response.headers.get('Cache-Control')).toBe('no-store')
    })

    it('matches email case-insensitively', async () => {
        const response = await post('/api/auth/login', { email: EMAIL.toUpperCase(), password: PASSWORD }, '203.0.113.2')
        expect(response.status).toBe(200)
    })

    it('gives the same answer for a wrong password and an unknown email', async () => {
        const wrongPassword = await post('/api/auth/login', { email: EMAIL, password: 'nope nope nope' }, '203.0.113.3')
        const unknownEmail = await post('/api/auth/login', { email: 'nobody@example.com', password: PASSWORD }, '203.0.113.3')
        expect(wrongPassword.status).toBe(401)
        expect(unknownEmail.status).toBe(401)
        expect(await wrongPassword.json()).toEqual(await unknownEmail.json())
    })

    it('rejects a missing or malformed body with 400', async () => {
        expect((await post('/api/auth/login', {}, '203.0.113.4')).status).toBe(400)
        expect((await post('/api/auth/login', { email: 42, password: true }, '203.0.113.4')).status).toBe(400)
    })
})

describe('session', () => {
    it('/me returns the user with the cookie and null without it', async () => {
        const cookie = sessionCookie(await post('/api/auth/login', { email: EMAIL, password: PASSWORD }))

        const withCookie = await me(cookie)
        expect(withCookie.status).toBe(200)
        expect(await withCookie.json()).toEqual({ user: { name: 'Test User', email: EMAIL } })

        // Logged out isn't an error, so this is still a 200
        const withoutCookie = await me()
        expect(withoutCookie.status).toBe(200)
        expect(await withoutCookie.json()).toEqual({ user: null })
    })

    it('logout deletes the session, so the old cookie stops working', async () => {
        const cookie = sessionCookie(await post('/api/auth/login', { email: EMAIL, password: PASSWORD }))

        // Check the cookie works first, otherwise "null after logout" proves nothing
        expect(await (await me(cookie)).json()).toEqual({ user: { name: 'Test User', email: EMAIL } })

        const logout = await post('/api/auth/logout', {}, '203.0.113.1', cookie)
        expect(logout.status).toBe(200)
        expect(logout.headers.get('Set-Cookie')).toContain('Max-Age=0') // clears it in the browser

        // A copy of the old cookie must stop working too, because the server row is gone
        expect(await (await me(cookie)).json()).toEqual({ user: null })
    })
})

describe('rate limit', () => {
    // Sends `count` logins with a wrong password from one IP, each expected to fail normally
    async function failLogins(ip: string, count: number) {
        // A plain for loop so each request finishes before the next one starts
        for (let i = 0; i < count; i++) {
            const response = await post('/api/auth/login', { email: EMAIL, password: 'wrong password' }, ip)
            expect(response.status).toBe(401)
        }
    }

    // Each test uses its own IP so their counters can't affect each other

    it('blocks the 6th attempt after 5 failures, even with the right password', async () => {
        const ip = '203.0.113.10'
        await failLogins(ip, 5)

        // The limit is checked before the password, so the right one is blocked too
        const response = await post('/api/auth/login', { email: EMAIL, password: PASSWORD }, ip)
        expect(response.status).toBe(429)
        expect(response.headers.get('Retry-After')).toBe('900') // 15 minutes in seconds
        expect(await errorCode(response)).toBe('rate_limited')
    })

    it('a successful login clears earlier failures', async () => {
        const ip = '203.0.113.11'
        await failLogins(ip, 4)
        expect((await post('/api/auth/login', { email: EMAIL, password: PASSWORD }, ip)).status).toBe(200)

        // Without the reset this would be 8 failures in a row, and the next login would get 429
        await failLogins(ip, 4)
        expect((await post('/api/auth/login', { email: EMAIL, password: PASSWORD }, ip)).status).toBe(200)
    })
})

describe('origin check', () => {
    // Sends a POST with exactly the given headers. The post helper always sends the
    // correct ones, which is what these tests need to vary
    function rawPost(headers: Record<string, string>) {
        return exports.default.fetch(`${ORIGIN}/api/auth/logout`, { method: 'POST', headers, body: '{}' })
    }

    it('rejects POSTs from another origin with 403', async () => {
        const otherSite = await rawPost({ Origin: 'https://evil.example', 'Content-Type': 'application/json' })
        expect(otherSite.status).toBe(403)
        expect(await errorCode(otherSite)).toBe('bad_origin')

        // A missing Origin is rejected too
        const noOrigin = await rawPost({ 'Content-Type': 'application/json' })
        expect(noOrigin.status).toBe(403)
    })

    it('rejects non-JSON POSTs with 415', async () => {
        // Correct origin, so only the content type rule is being tested
        const response = await rawPost({ Origin: ORIGIN, 'Content-Type': 'text/plain' })
        expect(response.status).toBe(415)
        expect(await errorCode(response)).toBe('unsupported_media_type')
    })

    it('lets GETs through without an Origin header', async () => {
        // me() sends no Origin, so this proves reads skip the check
        const response = await me()
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ user: null })
    })
})

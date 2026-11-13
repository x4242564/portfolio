import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { verifyPassword } from '../services/password.ts'
import { generateToken, hashToken } from '../services/session-token.ts'
import { findUserForLogin, type User } from '../db/users.ts'
import { createSession, deleteExpiredSessions, deleteSession, findSessionUser } from '../db/sessions.ts'

import { clearAttempts, countAttempts, recordAttempt } from '../db/rate-limits.ts'

const MAX_FAILED_LOGINS = 5
const LOGIN_WINDOW_MS = 15 * 60 * 1000

const COOKIE_NAME = 'session'

// A real hash of a throwaway password, checked when the email isn't found so a
// wrong email takes as long as a wrong password (DESIGN 7.1)
const DUMMY_HASH = 'pbkdf2-sha256$100000$ym4+s92ZzaTRr72XYQRk+g==$TDfT0Ly3rHwMfOtb7shGApUpQjMcl21b/LgyAfpji6E='

const auth = new Hono<{ Bindings: Env }>()

// Every auth response is about one person, so browsers and caches must never store it
auth.use(async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
})

// What the browser is allowed to see about a user
function publicUser(user: User) {
    return { name: user.name, email: user.email }
}

auth.post('/login', async (c) => {
    // Malformed JSON becomes null instead of crashing the route
    const body = await c.req.json<{ email?: unknown; password?: unknown }>().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email.trim() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password) {
        return c.json({ error: { code: 'bad_request', message: 'Email and password are required' } }, 400)
    }

    // One counter per visitor. Cloudflare sets CF-Connecting-IP to the real client IP.
    // hashToken is a plain SHA-256, so the raw IP is never stored
    const limitKey = `login:${await hashToken(c.req.header('CF-Connecting-IP') ?? 'unknown')}`
    if ((await countAttempts(c.env.DB, limitKey, LOGIN_WINDOW_MS)) >= MAX_FAILED_LOGINS) {
        c.header('Retry-After', String(LOGIN_WINDOW_MS / 1000))
        return c.json({ error: { code: 'rate_limited', message: 'Too many attempts, try again in 15 minutes' } }, 429)
    }

    const found = await findUserForLogin(c.env.DB, email)
    const valid = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH)
    if (!found || !valid) {
        await recordAttempt(c.env.DB, limitKey, LOGIN_WINDOW_MS)
        return c.json({ error: { code: 'invalid_credentials', message: 'Invalid email or password' } }, 401)
    }

    await deleteExpiredSessions(c.env.DB)
    const token = generateToken()
    await createSession(c.env.DB, await hashToken(token), found.user.id, c.req.header('User-Agent') ?? null)

    // No maxAge or expires, so the browser drops the cookie when it closes (R8)
    setCookie(c, COOKIE_NAME, token, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/' })
    await clearAttempts(c.env.DB, limitKey)
    return c.json({ user: publicUser(found.user) })
})

auth.get('/me', async (c) => {
    const token = getCookie(c, COOKIE_NAME)
    const user = token ? await findSessionUser(c.env.DB, await hashToken(token)) : null
    return c.json({ user: user ? publicUser(user) : null })
})

auth.post('/logout', async (c) => {
    const token = getCookie(c, COOKIE_NAME)
    if (token) await deleteSession(c.env.DB, await hashToken(token))
    deleteCookie(c, COOKIE_NAME, { path: '/', secure: true })
    return c.json({ ok: true })
})

export default auth


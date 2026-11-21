import type { MiddlewareHandler } from 'hono'
import { getCookie } from 'hono/cookie'
import { findSessionUser } from '../db/sessions.ts'
import { hashToken } from '../services/session-token.ts'
import type { AppEnv } from '../types.ts'

export const COOKIE_NAME = 'session'

// Works out who is asking and stores it as c.var.user. Never rejects a request:
// requireUser does that for the routes that need a login (DESIGN 6, middleware chain)
export const loadSession: MiddlewareHandler<AppEnv> = async (c, next) => {
    const token = getCookie(c, COOKIE_NAME)
    // Only the token's hash is stored, so look the session up by hash
    const user = token ? await findSessionUser(c.env.DB, await hashToken(token)) : null
    c.set('user', user)
    return next()
}

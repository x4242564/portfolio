import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types.ts'

// Guards logged-in routes. Runs after loadSession, so c.var.user is already set.
// The frontend hides admin pages too, but this is the check that actually protects the data (R5)
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (!c.var.user) {
        return c.json({ error: { code: 'unauthorized', message: 'Log in to continue' } }, 401)
    }
    return next()
}

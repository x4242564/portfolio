import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types.ts'

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

// Rejects state-changing requests that don't come from this site as JSON (DESIGN 7.2)
export const checkOrigin: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (SAFE_METHODS.includes(c.req.method)) return next()

    if (c.req.header('Origin') !== new URL(c.req.url).origin) {
        return c.json({ error: { code: 'bad_origin', message: 'Requests must come from this site' } }, 403)
    }
    if (!(c.req.header('Content-Type') ?? '').startsWith('application/json')) {
        return c.json({ error: { code: 'unsupported_media_type', message: 'Requests must be JSON' } }, 415)
    }
    return next()
}

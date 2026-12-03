import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types.ts'

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

// The one route that takes a file. A file can't be sent as JSON, so it's allowed multipart/form-data.
// The Origin check in checkOrigin still applies to it, and that is what stops cross-site requests
const UPLOAD_PATH = '/api/admin/uploads'

// Rejects state-changing requests that don't come from this site as JSON (DESIGN 7.2)
export const checkOrigin: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (SAFE_METHODS.includes(c.req.method)) return next()

    if (c.req.header('Origin') !== new URL(c.req.url).origin) {
        return c.json({ error: { code: 'bad_origin', message: 'Requests must come from this site' } }, 403)
    }
    const contentType = c.req.header('Content-Type') ?? ''
    if (c.req.path === UPLOAD_PATH && contentType.startsWith('multipart/form-data')) return next()
    if (!contentType.startsWith('application/json')) {
        return c.json({ error: { code: 'unsupported_media_type', message: 'Requests must be JSON' } }, 415)
    }
    return next()
}

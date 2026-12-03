import { Hono } from 'hono'
import type { AppEnv } from '../types.ts'

const media = new Hono<AppEnv>()

// GET /media/work/avision-3f9c2a1b7d4e.png: streams an uploaded image from R2
media.get('/:key{.+}', async (c) => {
    const object = await c.env.IMAGES.get(c.req.param('key'))
    if (!object) return c.text('Not found', 404)

    const headers = new Headers()
    // The exact type recorded at upload, never guessed from the name
    headers.set('Content-Type', object.httpMetadata?.contentType ?? 'application/octet-stream')
    // Stops browsers second-guessing that type (DESIGN 6, Upload rules)
    headers.set('X-Content-Type-Options', 'nosniff')
    // Keys are never reused, so a cached copy can never go stale (DESIGN 6, Caching)
    headers.set('Cache-Control', 'public, max-age=31536000, immutable')
    headers.set('ETag', object.httpEtag)
    return new Response(object.body, { headers })
})

export default media

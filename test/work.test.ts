import { env, exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'

const ORIGIN = 'http://localhost'

type Item = { slug: string; title: string; tools: string[]; links: { type: string; url: string; label?: string }[]; image: { src: string; alt: string }; published: boolean }

function get(path: string) {
    return exports.default.fetch(`${ORIGIN}${path}`)
}

// Inserts one work_item, filling in everything the test doesn't care about
async function insertWork(slug: string, category: string, sortOrder: number, published = 1) {
    await env.DB.prepare(
        'INSERT INTO work_item (slug, title, category, purpose, tools, image_src, image_alt, links, sort_order, published) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
        .bind(slug, `Title ${slug}`, category, 'personal', '["Krita"]', `/assets/${slug}.png`, `${slug} alt`, '[{"type":"github","url":"https://example.com"}]', sortOrder, published)
        .run()
}

beforeAll(async () => {
    // Inserted out of order to check the API sorts by sort_order
    await insertWork('second', 'design', 2)
    await insertWork('first', 'design', 1)
    await insertWork('hidden', 'design', 0, 0)
    await insertWork('drawing', 'illustration', 0)
})

describe('GET /api/work?category=', () => {
    it('lists published work in one category, in sort order', async () => {
        const response = await get('/api/work?category=design')
        expect(response.status).toBe(200)
        const { items } = (await response.json()) as { items: Item[] }
        expect(items.map((item) => item.slug)).toEqual(['first', 'second'])
    })

    it('maps rows to the API shape: JSON columns parsed, image grouped, published as a boolean', async () => {
        const { items } = (await (await get('/api/work?category=illustration')).json()) as { items: Item[] }
        expect(items[0]).toMatchObject({
            slug: 'drawing',
            tools: ['Krita'],
            links: [{ type: 'github', url: 'https://example.com' }],
            image: { src: '/assets/drawing.png', alt: 'drawing alt' },
            published: true,
        })
    })

    it('makes browsers check for changes on every load, so edits and deletes show straight away', async () => {
        const response = await get('/api/work?category=design')
        expect(response.headers.get('Cache-Control')).toBe('no-cache')
    })

    it('rejects an unknown or missing category with 400', async () => {
        expect((await get('/api/work?category=poems')).status).toBe(400)
        expect((await get('/api/work')).status).toBe(400)
    })
})

describe('GET /api/work/:slug', () => {
    it('returns one published item', async () => {
        const response = await get('/api/work/first')
        expect(response.status).toBe(200)
        expect(((await response.json()) as { item: Item }).item.title).toBe('Title first')
    })

    it('hides unpublished and missing items with 404', async () => {
        expect((await get('/api/work/hidden')).status).toBe(404)
        expect((await get('/api/work/nope')).status).toBe(404)
    })
})

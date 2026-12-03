export const CATEGORIES = ['programming', 'design', 'illustration', 'game'] as const
export type Category = (typeof CATEGORIES)[number]

// A work_item row exactly as D1 returns it
type WorkRow = {
    id: number
    slug: string
    title: string
    category: Category
    purpose: string
    created_on: string | null
    summary: string
    body_md: string
    tools: string
    image_src: string
    image_alt: string
    links: string
    sort_order: number
    published: number
}

// A piece of work as the API sends it: camelCase, JSON columns parsed (DESIGN 5.4)
export type WorkItem = {
    id: number
    slug: string
    title: string
    category: Category
    purpose: string
    createdOn: string | null
    summary: string
    bodyMd: string
    tools: string[]
    image: { src: string; alt: string }
    links: { github?: string; website?: string; devpost?: string }
    sortOrder: number
    published: boolean
}

const COLUMNS =
    'id, slug, title, category, purpose, created_on, summary, body_md, tools, image_src, image_alt, links, sort_order, published'

function toWorkItem(row: WorkRow): WorkItem {
    return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        category: row.category,
        purpose: row.purpose,
        createdOn: row.created_on,
        summary: row.summary,
        bodyMd: row.body_md,
        tools: JSON.parse(row.tools),
        image: { src: row.image_src, alt: row.image_alt },
        links: JSON.parse(row.links),
        sortOrder: row.sort_order,
        published: row.published === 1,
    }
}

export function isCategory(value: string): value is Category {
    return (CATEGORIES as readonly string[]).includes(value)
}

// Published pieces in one category, in display order. Uses the work_item_listing index
export async function listPublishedWork(db: D1Database, category: Category): Promise<WorkItem[]> {
    const { results } = await db
        .prepare(`SELECT ${COLUMNS} FROM work_item WHERE category = ? AND published = 1 ORDER BY sort_order, id`)
        .bind(category)
        .all<WorkRow>()
    return results.map(toWorkItem)
}

// One published piece by slug, or null. Unpublished pieces stay hidden from the public API
export async function findPublishedWork(db: D1Database, slug: string): Promise<WorkItem | null> {
    const row = await db
        .prepare(`SELECT ${COLUMNS} FROM work_item WHERE slug = ? AND published = 1`)
        .bind(slug)
        .first<WorkRow>()
    return row ? toWorkItem(row) : null
}

// How many pieces each category has, split into published and hidden (for the admin dashboard)
export type WorkCounts = Record<Category, { published: number; hidden: number }>

export async function countWorkByCategory(db: D1Database): Promise<WorkCounts> {
    const { results } = await db
        .prepare('SELECT category, published, COUNT(*) AS n FROM work_item GROUP BY category, published')
        .all<{ category: Category; published: number; n: number }>()

    // Start every category at zero so the dashboard can show empty ones too
    const counts = Object.fromEntries(CATEGORIES.map((category) => [category, { published: 0, hidden: 0 }])) as WorkCounts
    for (const row of results) {
        counts[row.category][row.published === 1 ? 'published' : 'hidden'] = row.n
    }
    return counts
}

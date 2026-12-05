import type { WorkInput } from '../services/work-input.ts'

export const CATEGORIES = ['programming', 'design', 'illustration', 'game'] as const
export type Category = (typeof CATEGORIES)[number]

// Must match the CHECK constraint on work_item.purpose in 0002_work.sql
export const PURPOSES = ['personal', 'school', 'commission', 'professional', 'competition'] as const
export type Purpose = (typeof PURPOSES)[number]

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

// The kinds of link a piece can have. Each has its own icon on the site; "other" uses a plain link icon
export const LINK_TYPES = ['github', 'website', 'devpost', 'instagram', 'other'] as const
export type LinkType = (typeof LINK_TYPES)[number]

// One link on a piece. label is an optional name for an "other" link, read out by screen readers
export type WorkLink = { type: LinkType; url: string; label?: string }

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
    // In display order
    links: WorkLink[]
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

// Every piece, published or not, grouped by category then display order (for Manage Work)
export async function listAllWork(db: D1Database): Promise<WorkItem[]> {
    const { results } = await db
        .prepare(`SELECT ${COLUMNS} FROM work_item ORDER BY category, sort_order, id`)
        .all<WorkRow>()
    return results.map(toWorkItem)
}

// One piece by id, published or not (for the editor), or null
export async function findWorkById(db: D1Database, id: number): Promise<WorkItem | null> {
    const row = await db.prepare(`SELECT ${COLUMNS} FROM work_item WHERE id = ?`).bind(id).first<WorkRow>()
    return row ? toWorkItem(row) : null
}

// The input's fields in the order of WRITE_COLUMNS, as D1 values
const WRITE_COLUMNS = ['slug', 'title', 'category', 'purpose', 'created_on', 'summary', 'body_md', 'tools', 'image_src', 'image_alt', 'links', 'sort_order', 'published']

function writeValues(input: WorkInput) {
    return [
        input.slug,
        input.title,
        input.category,
        input.purpose,
        input.createdOn,
        input.summary,
        input.bodyMd,
        JSON.stringify(input.tools),
        input.image.src,
        input.image.alt,
        JSON.stringify(input.links),
        input.sortOrder,
        input.published ? 1 : 0,
    ]
}

// Thrown when another piece already uses the slug. The route turns it into a 409
export class SlugTakenError extends Error {}

// D1 reports a broken UNIQUE constraint as an error whose message names the column
function isSlugConflict(error: unknown) {
    return error instanceof Error && error.message.includes('UNIQUE constraint failed: work_item.slug')
}

// Creates a piece and returns it as stored
export async function createWork(db: D1Database, input: WorkInput): Promise<WorkItem> {
    try {
        const row = await db
            .prepare(
                `INSERT INTO work_item (${WRITE_COLUMNS.join(', ')}) VALUES (${WRITE_COLUMNS.map(() => '?').join(', ')}) ` +
                    `RETURNING ${COLUMNS}`,
            )
            .bind(...writeValues(input))
            .first<WorkRow>()
        return toWorkItem(row!)
    } catch (error) {
        if (isSlugConflict(error)) throw new SlugTakenError()
        throw error
    }
}

// Replaces every editable field of a piece. Returns null when no piece has that id
export async function updateWork(db: D1Database, id: number, input: WorkInput): Promise<WorkItem | null> {
    try {
        const row = await db
            .prepare(
                `UPDATE work_item SET ${WRITE_COLUMNS.map((column) => `${column} = ?`).join(', ')}, ` +
                    `updated_at = STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? RETURNING ${COLUMNS}`,
            )
            .bind(...writeValues(input), id)
            .first<WorkRow>()
        return row ? toWorkItem(row) : null
    } catch (error) {
        if (isSlugConflict(error)) throw new SlugTakenError()
        throw error
    }
}

// Deletes a piece and returns what it was, or null when no piece had that id. The caller
// uses the returned image src to clean up an uploaded image
export async function deleteWork(db: D1Database, id: number): Promise<WorkItem | null> {
    const row = await db.prepare(`DELETE FROM work_item WHERE id = ? RETURNING ${COLUMNS}`).bind(id).first<WorkRow>()
    return row ? toWorkItem(row) : null
}

// Every /media/... image a piece uses, so cleanup can tell which uploads are unused
export async function listUploadedImageSrcs(db: D1Database): Promise<string[]> {
    const { results } = await db
        .prepare("SELECT DISTINCT image_src FROM work_item WHERE image_src LIKE '/media/%'")
        .all<{ image_src: string }>()
    return results.map((row) => row.image_src)
}

// Whether any piece still uses this image, so a shared upload is never deleted from under it
export async function isImageInUse(db: D1Database, src: string): Promise<boolean> {
    const row = await db.prepare('SELECT 1 FROM work_item WHERE image_src = ? LIMIT 1').bind(src).first()
    return row !== null
}

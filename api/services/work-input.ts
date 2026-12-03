import { CATEGORIES, PURPOSES, type Category, type ExtraLink, type Purpose } from '../db/work.ts'

// What the editor sends to create or update a piece. Every field is required, so an
// update replaces the whole piece and there are no half-applied edits
export type WorkInput = {
    slug: string
    title: string
    category: Category
    purpose: Purpose
    createdOn: string | null
    summary: string
    bodyMd: string
    tools: string[]
    image: { src: string; alt: string }
    links: { github?: string; website?: string; devpost?: string }
    extraLinks: ExtraLink[]
    sortOrder: number
    published: boolean
}

export type ParseResult = { ok: true; value: WorkInput } | { ok: false; message: string }

const LINK_KEYS = ['github', 'website', 'devpost'] as const

// Lowercase words joined by single hyphens: "avision", "colorstack-nvidia"
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

// Images must be files this site serves: repo assets now, R2 uploads later (DESIGN 5.2).
// This also stops javascript: or off-site URLs ending up in an <img src>
const IMAGE_SRC = /^\/(assets|media)\/[A-Za-z0-9._\-/]+$/

function text(value: unknown, field: string, max: number, required: boolean): string {
    if (typeof value !== 'string') throw new Error(`${field} must be text`)
    const trimmed = value.trim()
    if (required && !trimmed) throw new Error(`${field} is required`)
    if (trimmed.length > max) throw new Error(`${field} must be at most ${max} characters`)
    return trimmed
}

// Only https links, so a stored link can never run script when clicked
function httpsUrl(value: string, field: string): string {
    let url: URL
    try {
        url = new URL(value)
    } catch {
        throw new Error(`${field} must be a full URL`)
    }
    if (url.protocol !== 'https:') throw new Error(`${field} must start with https://`)
    return url.toString()
}

// Checks an untrusted request body field by field. The first problem becomes the error message
export function parseWorkInput(body: unknown): ParseResult {
    try {
        if (typeof body !== 'object' || body === null) throw new Error('Body must be a JSON object')
        const b = body as Record<string, unknown>

        const slug = text(b.slug, 'Slug', 80, true)
        if (!SLUG.test(slug)) throw new Error('Slug can only use lowercase letters, numbers and single hyphens')

        const category = b.category
        if (typeof category !== 'string' || !(CATEGORIES as readonly string[]).includes(category)) {
            throw new Error(`Category must be one of: ${CATEGORIES.join(', ')}`)
        }
        const purpose = b.purpose
        if (typeof purpose !== 'string' || !(PURPOSES as readonly string[]).includes(purpose)) {
            throw new Error(`Purpose must be one of: ${PURPOSES.join(', ')}`)
        }

        let createdOn: string | null = null
        if (b.createdOn !== null && b.createdOn !== undefined && b.createdOn !== '') {
            createdOn = text(b.createdOn, 'Date', 10, true)
            if (!DATE.test(createdOn) || Number.isNaN(Date.parse(createdOn))) throw new Error('Date must look like 2026-12-03')
        }

        if (!Array.isArray(b.tools)) throw new Error('Tools must be a list')
        const tools = b.tools.map((tool, i) => text(tool, `Tool ${i + 1}`, 60, true))
        if (tools.length > 30) throw new Error('At most 30 tools')

        const image = (b.image ?? {}) as Record<string, unknown>
        const imageSrc = text(image.src, 'Image path', 300, true)
        if (!IMAGE_SRC.test(imageSrc)) throw new Error('Image path must start with /assets/ or /media/')
        const imageAlt = text(image.alt, 'Image description', 300, true)

        const rawLinks = (b.links ?? {}) as Record<string, unknown>
        const links: WorkInput['links'] = {}
        for (const key of LINK_KEYS) {
            const value = rawLinks[key]
            if (value === undefined || value === null || value === '') continue
            links[key] = httpsUrl(text(value, `${key} link`, 500, true), `${key} link`)
        }

        // Optional, so older clients that don't send it still work
        const rawExtra = b.extraLinks ?? []
        if (!Array.isArray(rawExtra)) throw new Error('Additional links must be a list')
        if (rawExtra.length > 10) throw new Error('At most 10 additional links')
        const extraLinks = rawExtra.map((link: unknown, i) => {
            const l = (link ?? {}) as Record<string, unknown>
            const label = text(l.label, `Additional link ${i + 1} label`, 60, true)
            return { label, url: httpsUrl(text(l.url, `${label} link`, 500, true), `${label} link`) }
        })

        if (!Number.isInteger(b.sortOrder)) throw new Error('Order must be a whole number')
        if (typeof b.published !== 'boolean') throw new Error('Published must be true or false')

        return {
            ok: true,
            value: {
                slug,
                title: text(b.title, 'Title', 200, true),
                category: category as Category,
                purpose: purpose as Purpose,
                createdOn,
                summary: text(b.summary ?? '', 'Summary', 2000, false),
                bodyMd: text(b.bodyMd ?? '', 'Description', 20000, false),
                tools,
                image: { src: imageSrc, alt: imageAlt },
                links,
                extraLinks,
                sortOrder: b.sortOrder as number,
                published: b.published,
            },
        }
    } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : 'Invalid input' }
    }
}

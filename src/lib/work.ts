// What GET /api/work sends for each piece. Mirrors WorkItem in api/db/work.ts:
// change both together until the shared schemas exist (DESIGN 9.2, shared/schemas.ts)
// The kinds of link a piece can have, in the order the editor's dropdown lists them. Must match
// LINK_TYPES in api/db/work.ts. Each has its own icon in public/assets; "other" is a plain link
export const LINK_KINDS = {
    github: { name: 'GitHub', icon: 'github-icon.svg' },
    website: { name: 'Website', icon: 'web-icon.svg' },
    devpost: { name: 'Devpost', icon: 'devpost-icon.svg' },
    instagram: { name: 'Instagram', icon: 'instagram-link.svg' },
    other: { name: 'Other', icon: 'link-icon.svg' },
} as const
export type LinkType = keyof typeof LINK_KINDS

// One link on a piece. label is an optional name for an "other" link, read out by screen readers
export type WorkLink = { type: LinkType; url: string; label?: string }

export type WorkItem = {
    id: number
    slug: string
    title: string
    category: string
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

// Published work in one category, in display order. Throws so the route's error page shows
export async function fetchWork(category: string): Promise<WorkItem[]> {
    const response = await fetch(`/api/work?category=${encodeURIComponent(category)}`)
    if (!response.ok) throw new Error(`Couldn't load ${category} work (${response.status})`)
    const data = (await response.json()) as { items: WorkItem[] }
    return data.items
}

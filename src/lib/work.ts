// What GET /api/work sends for each piece. Mirrors WorkItem in api/db/work.ts:
// change both together until the shared schemas exist (DESIGN 9.2, shared/schemas.ts)
export type WorkLinks = { github?: string; website?: string; devpost?: string }

// A link outside the three with icons, shown by its label
export type ExtraLink = { label: string; url: string }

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
    links: WorkLinks
    extraLinks: ExtraLink[]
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

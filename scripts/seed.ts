import { argv, execPath } from 'node:process'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const JSON_PATH = 'seed/work.json'
const SQL_PATH = '.wrangler/seed-work.sql'

// One entry of seed/work.json. Column names match work_item exactly
type SeedItem = {
    slug: string
    title: string
    category: string
    purpose: string
    created_on: string | null
    summary: string
    tools: string[]
    image_src: string
    image_alt: string
    // In display order; type picks the icon (github, website, devpost, instagram or other)
    links: { type: string; url: string; label?: string }[]
    sort_order: number
    published: boolean
}

// The columns the seed writes. The rest (id, body_md, timestamps) keep their defaults
const COLUMNS = ['slug', 'title', 'category', 'purpose', 'created_on', 'summary', 'tools', 'image_src', 'image_alt', 'links', 'sort_order', 'published']

// Wraps a value in single quotes for SQL, doubling any quotes inside it.
// wrangler d1 execute --file has no bind parameters, so this is the one place values are quoted by hand
function sqlString(value: string): string {
    return `'${value.replaceAll("'", "''")}'`
}

// One JSON value as a SQL literal: lists and objects become JSON text, booleans 0/1
function sqlValue(value: unknown): string {
    if (value === null || value === undefined) return 'NULL'
    if (typeof value === 'boolean') return value ? '1' : '0'
    if (typeof value === 'number') return String(value)
    if (typeof value === 'string') return sqlString(value)
    return sqlString(JSON.stringify(value))
}

// Upsert by slug, so running the seed twice updates rows instead of duplicating them (DESIGN 5.3)
function upsert(item: SeedItem): string {
    const values = COLUMNS.map((column) => sqlValue(item[column as keyof SeedItem])).join(', ')
    const updates = COLUMNS.filter((column) => column !== 'slug')
        .map((column) => `${column} = excluded.${column}`)
        .join(', ')
    return (
        `INSERT INTO work_item (${COLUMNS.join(', ')}) VALUES (${values}) ` +
        `ON CONFLICT (slug) DO UPDATE SET ${updates}, updated_at = STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now');`
    )
}

const target = argv.includes('--remote') ? '--remote' : '--local'

try {
    const items = JSON.parse(readFileSync(JSON_PATH, 'utf8')) as SeedItem[]
    mkdirSync('.wrangler', { recursive: true })
    writeFileSync(SQL_PATH, items.map(upsert).join('\n') + '\n')

    try {
        const result = spawnSync(
            execPath,
            ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'portfolio', target, '--file', SQL_PATH],
            { stdio: 'inherit' },
        )
        if (result.status !== 0) throw new Error('wrangler could not run the seed (has 0002_work.sql been applied?)')
    } finally {
        unlinkSync(SQL_PATH)
    }
    console.log(`Seeded ${items.length} work items into the ${target.slice(2)} database`)
} catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
}

import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { Footer, Nav, usePageTitle } from '../../App'
import { loginRedirect, useAuth } from '../../lib/auth'

// What GET /api/admin/summary sends. Mirrors WorkCounts in api/db/work.ts
type Counts = { published: number; hidden: number }
type Summary = { work: Record<string, Counts> }

// The categories the site shows, in tab order. "game" exists in the table but has no page yet
const CATEGORIES = ['programming', 'design', 'illustration'] as const

// Loads the dashboard numbers. A 401 means the session ended since the page guard ran
export async function loader({ request }: LoaderFunctionArgs) {
    const response = await fetch('/api/admin/summary')
    if (response.status === 401) throw loginRedirect(request)
    if (!response.ok) throw new Error(`Couldn't load the dashboard (${response.status})`)
    return (await response.json()) as Summary
}

// /admin: the logged-in home page (R5, R7)
export function Component() {
    const { user } = useAuth()
    const { work } = useLoaderData() as Summary
    usePageTitle('dashboard — Amari Booth')

    const published = CATEGORIES.reduce((sum, category) => sum + work[category].published, 0)
    const hidden = CATEGORIES.reduce((sum, category) => sum + work[category].hidden, 0)

    return (
        <>
            <header>
                <Nav />
                <section className="admin-hero">
                    <h1>welcome back{user ? `, ${user.name}` : ''}</h1>
                </section>
            </header>
            <main className="admin-main">
                <section className="admin-section" aria-labelledby="admin-work-heading">
                    <h2 id="admin-work-heading">your work</h2>
                    <p>
                        {published} published{hidden ? `, ${hidden} hidden` : ''}
                    </p>
                    <Link to="/admin/work" className="admin-button">
                        manage work
                    </Link>
                    <ul className="admin-stats">
                        {CATEGORIES.map((category) => (
                            <li key={category}>
                                <Link to={`/work/${category}`}>
                                    <strong>{work[category].published}</strong>
                                    <span>{category}</span>
                                    {work[category].hidden > 0 && <small>{work[category].hidden} hidden</small>}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            </main>
            <Footer />
        </>
    )
}

// Shown in place of the dashboard if its loader fails, e.g. the API is down
export function ErrorBoundary() {
    usePageTitle('dashboard — Amari Booth')
    return (
        <>
            <header>
                <Nav />
                <section className="admin-hero">
                    <h1>dashboard</h1>
                </section>
            </header>
            <main className="admin-main">
                <section className="admin-section">
                    <p role="alert">Couldn't load the dashboard right now. Refresh to try again.</p>
                </section>
            </main>
            <Footer />
        </>
    )
}

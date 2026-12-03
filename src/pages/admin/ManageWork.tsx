import { useState } from 'react'
import { Link, useLoaderData, useNavigate, useRevalidator, type LoaderFunctionArgs } from 'react-router'
import { Footer, Nav, usePageTitle } from '../../App'
import { adminLoad, adminRequest, ApiError, CATEGORIES, loginPathForHere } from '../../lib/admin'
import type { WorkItem } from '../../lib/work'

export async function loader(args: LoaderFunctionArgs) {
    return adminLoad<{ items: WorkItem[] }>('/work', args)
}

// /admin/work: every piece, hidden ones included, with edit and delete (R6)
export function Component() {
    const { items } = useLoaderData() as { items: WorkItem[] }
    const navigate = useNavigate()
    const revalidator = useRevalidator()
    const [error, setError] = useState('')
    const [deleting, setDeleting] = useState<number | null>(null)
    usePageTitle('manage work — Amari Booth')

    async function handleDelete(item: WorkItem) {
        if (!confirm(`Delete "${item.title}"? This can't be undone.`)) return
        setError('')
        setDeleting(item.id)
        try {
            await adminRequest('DELETE', `/work/${item.id}`)
            // Reload the list from the server so it matches the database
            revalidator.revalidate()
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) return navigate(loginPathForHere())
            setError(err instanceof Error ? err.message : 'Something went wrong, try again')
        } finally {
            setDeleting(null)
        }
    }

    // Only categories that have pieces get a heading
    const groups = CATEGORIES.map((category) => ({ category, items: items.filter((item) => item.category === category) })).filter(
        (group) => group.items.length > 0,
    )

    return (
        <>
            <header>
                <Nav />
                <section className="admin-hero">
                    <h1>manage work</h1>
                </section>
            </header>
            <main className="admin-main">
                <section className="admin-section">
                    <p>
                        <Link to="/admin">back to dashboard</Link>
                    </p>
                    <Link to="/admin/work/new" className="admin-button">
                        new piece
                    </Link>
                    {error && (
                        <p className="admin-error" role="alert">
                            {error}
                        </p>
                    )}
                    {groups.length === 0 && <p>No work yet. Add your first piece.</p>}
                    {groups.map((group) => (
                        <section className="admin-group" key={group.category} aria-labelledby={`group-${group.category}`}>
                            <h2 id={`group-${group.category}`}>{group.category}</h2>
                            <ul className="admin-list">
                                {group.items.map((item) => (
                                    <li key={item.id}>
                                        <img src={item.image.src} alt="" />
                                        <div>
                                            <h3>{item.title}</h3>
                                            <p>
                                                {item.published ? 'published' : 'hidden'} · {item.purpose} · order {item.sortOrder}
                                            </p>
                                        </div>
                                        <div className="admin-actions">
                                            <Link to={`/admin/work/${item.id}`} aria-label={`Edit ${item.title}`}>
                                                edit
                                            </Link>
                                            <button
                                                onClick={() => handleDelete(item)}
                                                disabled={deleting === item.id}
                                                aria-label={`Delete ${item.title}`}
                                            >
                                                {deleting === item.id ? 'deleting…' : 'delete'}
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </section>
            </main>
            <Footer />
        </>
    )
}

export function ErrorBoundary() {
    usePageTitle('manage work — Amari Booth')
    return (
        <>
            <header>
                <Nav />
                <section className="admin-hero">
                    <h1>manage work</h1>
                </section>
            </header>
            <main className="admin-main">
                <section className="admin-section">
                    <p role="alert">Couldn't load your work right now. Refresh to try again.</p>
                </section>
            </main>
            <Footer />
        </>
    )
}

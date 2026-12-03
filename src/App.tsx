import { useEffect, useState, type PointerEvent, type SubmitEvent } from 'react'
import {
    Link,
    Navigate,
    Outlet,
    redirect,
    ScrollRestoration,
    useLoaderData,
    useNavigate,
    useParams,
    useSearchParams,
    type LoaderFunctionArgs,
} from 'react-router'
import { useAuth } from './lib/auth'
import { fetchWork, type WorkItem, type WorkLinks } from './lib/work'

const A = '/assets/'
const CATEGORIES = ['programming', 'design', 'illustration'] as const
type WorkView = (typeof CATEGORIES)[number]

// Sets the browser tab title while a page is showing
export function usePageTitle(title: string) {
    useEffect(() => {
        document.title = title
    }, [title])
}

const work = {
    programming: {
        title: 'my programming projects',
        intro:
            'I build across the stack, from mobile apps to backend APIs and databases. I care most about what users never notice until it breaks: reliable data, careful error handling, tests, and documentation clear enough for the next person to pick up where I left off.',
    },
    design: {
        title: 'my design work',
        intro:
            'A selection of campaign graphics, event materials, and visual identities designed to communicate quickly, clearly, and with personality across print and digital formats.',
    },
    illustration: {
        title: 'my illustrations',
        intro:
            'Character studies and narrative illustrations exploring expressive silhouettes, dramatic color, and the small details that make imagined worlds feel alive.',
    },
}

export function Nav() {
    const navigate = useNavigate()
    return (
        <nav className="top-nav" aria-label="Main navigation">
            <button onClick={() => navigate('/')}>home</button>
            <button onClick={() => navigate('/work/programming')}>my work</button>
            <button onClick={() => document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' })}>contact me</button>
        </nav>
    )
}

export function Footer() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    return (
        <footer id="contact">
            <div>
                <div>
                    <p>Contact</p>
                    <a href="mailto:amaridb10@gmail.com">amaridb10@gmail.com</a>
                    <div className='social-icons'>
                        <a href="https://www.linkedin.com/in/amari-d-booth/" target="_blank" rel="noreferrer" aria-label="Linkedin">
                            <img src={`${A}linkedin-icon.svg`} alt="" />
                        </a>
                        <a href="https://www.instagram.com/x4242564/" target="_blank" rel="noreferrer" aria-label="Instagram">
                            <img src={`${A}instagram-icon.svg`} alt="" />
                        </a>
                    </div>
                </div>
                <div className="footer-credit">
                    <img src={`${A}footer-mark.svg`} alt="" className="footer-mark" />
                    <p>© 2026 Amari Booth. All rights reserved. Designed and built by me in Atlanta, GA.</p>
                    {user ? (
                        <div className="footer-account">
                            <Link to="/admin">hi, {user.name}</Link>
                            <button
                                onClick={async () => {
                                    await logout()
                                    navigate('/')
                                }}
                            >
                                log out
                            </button>
                        </div>
                    ) : (
                        <Link to="/login">log in</Link>
                    )}
                </div>
            </div>
        </footer>
    )
}

function WorkHero({ active }: { active: WorkView }) {
    const navigate = useNavigate()
    return (
        <header>
            <Nav />
            <div className="work-hero">
                <h1>My work</h1>
                <div className="work-tabs" aria-label="Portfolio categories">
                    {CATEGORIES.map((tab) => (
                        <button className={active === tab ? 'active' : ''} aria-current={active === tab ? 'page' : undefined} onClick={() => navigate(`/work/${tab}`)} key={tab}>
                            {tab}
                        </button>
                    ))}
                </div>
            </div>
        </header>
    )
}

function LinkIcons({ links, className = '' }: { links: WorkLinks; className?: string }) {
    const icons: Record<keyof WorkLinks, string> = { github: 'github-icon.svg', website: 'web-icon.svg', devpost: 'devpost-icon.svg' }
    const entries = Object.entries(links).filter((entry): entry is [keyof WorkLinks, string] => Boolean(entry[1]))
    if (!entries.length) return null

    return (
        <div className={`link-icons ${className}`}>
            {entries.map(([type, url]) => (
                <a href={url} target="_blank" rel="noreferrer" aria-label={`Open ${type}`} key={type}>
                    <img src={`${A}${icons[type]}`} alt="" />
                </a>
            ))}
        </div>
    )
}

function Programming({ items }: { items: WorkItem[] }) {
    return (
        <div className="project-list">
            {items.map((project, index) => (
                <article className="project-card" key={project.slug}>
                    <div className="project-image">
                        <img src={project.image.src} alt={project.image.alt} />
                    </div>
                    <div>
                        <h3>{project.title}</h3>
                        <p>{project.summary}</p>
                        <p>{project.tools.join(' · ')}</p>
                        <LinkIcons links={project.links} className={index === 0 ? 'flex' : ''} />
                        {project.extraLinks.length > 0 && (
                            <ul className="extra-link-list">
                                {project.extraLinks.map((link) => (
                                    <li key={link.url}>
                                        <a href={link.url} target="_blank" rel="noreferrer">
                                            {link.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </article>
            ))}
        </div>
    )
}

// Hover details are turned off for now; set to true to bring them back
const SHOW_HOVER_DETAILS = false

function HoverDetails({ item, x, y, alignLeft, alignAbove }: { item: WorkItem; x: number; y: number; alignLeft: boolean; alignAbove: boolean }) {
    return (
        <aside
            className={`hover-details${alignLeft ? ' align-left' : ''}${alignAbove ? ' align-above' : ''}`}
            style={{ left: x, top: y }}
            aria-hidden="true"
        >
            <h3>{item.title}</h3>
            <p>{item.summary}</p>
            <p>{item.tools.join(' · ')}</p>
        </aside>
    )
}

function Gallery({ type, items }: { type: 'design' | 'illustration'; items: WorkItem[] }) {
    const [hover, setHover] = useState<{ item: WorkItem; x: number; y: number; alignLeft: boolean; alignAbove: boolean } | null>(null)
    const showDetails = (item: WorkItem, event: PointerEvent<HTMLElement>) => {
        if (!SHOW_HOVER_DETAILS || event.pointerType === 'touch') return
        setHover({
            item,
            x: event.clientX,
            y: event.clientY,
            alignLeft: event.clientX > window.innerWidth / 2,
            alignAbove: event.clientY > window.innerHeight / 2,
        })
    }

    return (
        <div className={`gallery ${type}`}>
            {items.map((item) => (
                <div
                    className="gallery-item"
                    onPointerEnter={(event) => showDetails(item, event)}
                    onPointerMove={(event) => showDetails(item, event)}
                    onPointerLeave={() => setHover(null)}
                    key={item.slug}
                >
                    <img src={item.image.src} alt={item.image.alt} />
                </div>
            ))}
            {hover && <HoverDetails {...hover} />}
        </div>
    )
}

function isWorkView(value: string | undefined): value is WorkView {
    return CATEGORIES.some((item) => item === value)
}

// Loads /work/:category from the API before the page renders. An unknown category falls back to programming
export async function workLoader({ params }: LoaderFunctionArgs) {
    if (!isWorkView(params.category)) return redirect('/work/programming')
    return { active: params.category, items: await fetchWork(params.category) }
}

// /work/:category
export function WorkPage() {
    const { active, items } = useLoaderData() as { active: WorkView; items: WorkItem[] }
    usePageTitle(`${work[active].title} — Amari Booth`)

    return (
        <>
            <WorkHero active={active} />
            <main className="work-main">
                <section className="work-intro">
                    <h2>{work[active].title}</h2>
                    <p>{work[active].intro}</p>
                </section>
                {active === 'programming' ? <Programming items={items} /> : <Gallery type={active} items={items} />}
            </main>
            <Footer />
        </>
    )
}

// Shown in place of WorkPage when workLoader throws, e.g. the API is down
export function WorkError() {
    const { category } = useParams()
    const active = isWorkView(category) ? category : 'programming'
    usePageTitle(`${work[active].title} — Amari Booth`)

    return (
        <>
            <WorkHero active={active} />
            <main className="work-main">
                <section className="work-intro">
                    <h2>{work[active].title}</h2>
                    <p role="alert">Couldn't load this work right now. Refresh to try again.</p>
                </section>
            </main>
            <Footer />
        </>
    )
}

// Where to go after logging in: ?next= if it's a path on this site, otherwise the dashboard.
// Requiring one leading slash (not two) stops ?next=//evil.example sending people off-site
function afterLoginPath(next: string | null) {
    return next?.startsWith('/') && !next.startsWith('//') ? next : '/admin'
}

// /login, and /login?next=/some/page when a logged-in page sent the visitor here
export function Login() {
    const { user, loading, login } = useAuth()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const [error, setError] = useState('')
    const [pending, setPending] = useState(false)
    usePageTitle('log in — Amari Booth')

    // Already logged in: skip the form and go where the visitor was headed (DESIGN 9.1)
    if (!loading && user) return <Navigate to={afterLoginPath(searchParams.get('next'))} replace />

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setError('')
        setPending(true)
        try {
            await login(String(form.get('email')), String(form.get('password')))
            navigate(afterLoginPath(searchParams.get('next')), { replace: true })
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong, try again')
        } finally {
            setPending(false)
        }
    }
    return (
        <>
            <header>
                <Nav />
                <section className="login-hero">
                    <h1>welcome back</h1>
                </section>
            </header>
            <main className="login-main">
                <form className="login-form" onSubmit={handleSubmit}>
                    <div className="login-fields">
                        <label htmlFor="login-email">email:</label>
                        <input id="login-email" name="email" type="email" autoComplete="email" placeholder="example@email.com" required />
                        <label htmlFor="login-password">password:</label>
                        <input id="login-password" name="password" type="password" autoComplete="current-password" required />
                    </div>
                    {error && <p className="login-error" role="alert">{error}</p>}
                    <button type="submit" disabled={pending}>{pending ? 'logging in…' : 'log in'}</button>
                </form>
            </main>
            <Footer />
        </>
    )
}

// /
export function Home() {
    const navigate = useNavigate()
    usePageTitle('Amari Booth — Portfolio')
    return (
        <>
            <header>
                <Nav />
                <section className="home-hero">
                    <div className="home-copy">
                        <h1>Amari Booth</h1>
                        <div>
                            <p>welcome to my website</p>
                            <p className="home-cta">
                                View <Link to="/work/programming">my work</Link>
                            </p>
                        </div>
                    </div>
                    <img src={`${A}42-monogram.svg`} alt="Amari Booth monogram" className="monogram" />
                </section>
            </header>
            <main className="home-main">
                <section className="about">
                    <div className="portrait-column">
                        <h2>who am i?</h2>
                        <img src={`${A}amaribooth.png`} alt="Amari Booth" className="portrait" />
                        <p>me, Amari Booth <img src={`${A}arrow.svg`} alt="" /></p>
                    </div>
                    <div className="about-copy">
                        <p>I’m Amari Booth, a computer science student and multidisciplinary creator who enjoys turning rough ideas into thoughtful, useful experiences. My work moves between full-stack software, visual design, and illustration.</p>
                        <p>I’m especially drawn to projects that improve access, make complex systems easier to understand, and give communities better tools. Whether I’m debugging an API or refining a composition, I care about clear choices and the people on the other side of them.</p>
                    </div>
                </section>

                <section className="showcase">
                    <h2>work showcase</h2>
                    <p>some of my highlighted work</p>
                    <div className="showcase-grid">
                        {CATEGORIES.map((item) => (
                            <button onClick={() => navigate(`/work/${item}`)} key={item}>
                                <span />
                                <u>{item === 'design' ? 'design work' : item}</u>
                            </button>
                        ))}
                    </div>
                    <p>like what you see? choose a category for more</p>
                </section>

                {/* Hidden until the stack icons are redone for Cloudflare and SQLite
                <section className="stack">
                    <h2>this website<br />was made with:</h2>
                    <div></div>
                </section>
                */}
            </main>
            <Footer />
        </>
    )
}

// The root layout every page renders inside. ScrollRestoration starts each new page
// at the top and puts the scroll position back on back/forward
export default function App() {
    return (
        <div className="site">
            <Outlet />
            <ScrollRestoration />
        </div>
    )
}

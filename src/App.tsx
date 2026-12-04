import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type SubmitEvent } from 'react'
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

type ShowcaseImages = Record<WorkView, WorkItem['image'][]>

// Loads each category's images for the showcase slideshows. The home page must still load if
// the API is down, so a failed category just shows an empty box
export async function homeLoader(): Promise<ShowcaseImages> {
    const images = await Promise.all(
        CATEGORIES.map((category) =>
            fetchWork(category)
                .then((items) => items.map((item) => item.image))
                .catch(() => []),
        ),
    )
    return Object.fromEntries(CATEGORIES.map((category, i) => [category, images[i]])) as ShowcaseImages
}

// Time each slide shows, and how far apart the three boxes start so they don't all change at once
const SLIDE_MS = 3250
const SLIDE_STAGGER_MS = Math.round(SLIDE_MS / 3)

// Whether the visitor asked their system for less motion. Slideshows then stay on the first image
function usePrefersReducedMotion() {
    const query = '(prefers-reduced-motion: reduce)'
    const [reduced, setReduced] = useState(() => window.matchMedia(query).matches)
    useEffect(() => {
        const media = window.matchMedia(query)
        const update = () => setReduced(media.matches)
        media.addEventListener('change', update)
        return () => media.removeEventListener('change', update)
    }, [])
    return reduced
}

// How far every slide pans while it shows, as a share of the box along its direction. The same
// for every image, so a wide screenshot drifts as slowly as a nearly square drawing. Images
// without that much room after cropping zoom in just enough to make it
const PAN_SHARE = 0.2

type Size = { width: number; height: number }

// How one image pans in its box: portrait images move downward, landscape and square ones
// rightward. The image is sized to cover the box (like object-fit: cover), zoomed if needed,
// and centered; the pan is a short stretch through the middle, not edge to edge
function panGeometry(box: Size, image: Size) {
    const vertical = image.height > image.width
    const cover = Math.max(box.width / image.width, box.height / image.height)
    const boxLength = vertical ? box.height : box.width
    const pan = boxLength * PAN_SHARE
    const coverLength = (vertical ? image.height : image.width) * cover
    const zoom = coverLength - boxLength < pan ? (boxLength + pan) / coverLength : 1

    const width = image.width * cover * zoom
    const height = image.height * cover * zoom
    // How far the image could move before an edge shows, and a short stretch through its middle
    const room = (vertical ? height : width) - boxLength
    const start = -(room - pan) / 2
    const end = start - pan
    // Centers the image on the direction it doesn't move in (always zero or negative)
    const across = vertical ? (box.width - width) / 2 : (box.height - height) / 2

    return {
        '--pan-width': `${width}px`,
        '--pan-height': `${height}px`,
        '--pan-start': vertical ? `${across}px, ${start}px` : `${start}px, ${across}px`,
        '--pan-end': vertical ? `${across}px, ${end}px` : `${end}px, ${across}px`,
    } as CSSProperties
}

// The images of one showcase box, crossfading on a timer while each pans across the box.
// Decorative: the box's label says what it links to, so the images have empty alt text
function ShowcaseSlideshow({ images, paused, animate, delay }: { images: WorkItem['image'][]; paused: boolean; animate: boolean; delay: number }) {
    const [active, setActive] = useState(0)
    const boxRef = useRef<HTMLSpanElement>(null)
    // The box's size (it changes with the window) and each image's real size once loaded
    const [box, setBox] = useState<Size | null>(null)
    const [natural, setNatural] = useState<Record<string, Size>>({})

    useEffect(() => {
        const element = boxRef.current
        if (!element) return
        const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }))
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    useEffect(() => {
        if (paused || images.length < 2) return
        // Wait out this box's stagger, then advance on a steady interval
        let interval: ReturnType<typeof setInterval> | undefined
        const start = setTimeout(() => {
            setActive((current) => (current + 1) % images.length)
            interval = setInterval(() => setActive((current) => (current + 1) % images.length), SLIDE_MS)
        }, SLIDE_MS + delay)
        return () => {
            clearTimeout(start)
            clearInterval(interval)
        }
    }, [paused, images.length, delay])

    return (
        <span className={`showcase-slides${paused ? ' paused' : ''}`} ref={boxRef} style={{ '--slide-ms': `${SLIDE_MS}ms` } as CSSProperties}>
            {images.map((image, i) => {
                // Until both sizes are known (or with reduced motion) the slide is a still, cropped image
                const size = natural[image.src]
                const pan = animate && box && size ? panGeometry(box, size) : undefined
                const className = [i === active ? 'active' : '', pan ? 'panning' : ''].filter(Boolean).join(' ')
                return (
                    <img
                        src={image.src}
                        alt=""
                        className={className}
                        style={pan}
                        loading={i === 0 ? 'eager' : 'lazy'}
                        onLoad={(event) => {
                            const { naturalWidth: width, naturalHeight: height } = event.currentTarget
                            setNatural((current) => ({ ...current, [image.src]: { width, height } }))
                        }}
                        key={image.src}
                    />
                )
            })}
        </span>
    )
}

// /
export function Home() {
    const navigate = useNavigate()
    const showcase = useLoaderData() as ShowcaseImages
    const reducedMotion = usePrefersReducedMotion()
    // The "pause slideshow" button stops all three; pointing at or focusing a box stops just that one
    const [pausedByVisitor, setPausedByVisitor] = useState(false)
    const [held, setHeld] = useState<WorkView | null>(null)
    usePageTitle('Amari Booth — Portfolio')
    const animated = !reducedMotion && CATEGORIES.some((category) => showcase[category].length > 1)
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
                        {CATEGORIES.map((item, i) => (
                            <button
                                onClick={() => navigate(`/work/${item}`)}
                                onPointerEnter={() => setHeld(item)}
                                onPointerLeave={() => setHeld(null)}
                                onFocus={() => setHeld(item)}
                                onBlur={() => setHeld(null)}
                                key={item}
                            >
                                <ShowcaseSlideshow
                                    images={showcase[item]}
                                    paused={reducedMotion || pausedByVisitor || held === item}
                                    animate={!reducedMotion}
                                    delay={i * SLIDE_STAGGER_MS}
                                />
                                <u>{item === 'design' ? 'design work' : item}</u>
                            </button>
                        ))}
                    </div>
                    {animated && (
                        <button className="showcase-pause" aria-pressed={pausedByVisitor} onClick={() => setPausedByVisitor((paused) => !paused)}>
                            {pausedByVisitor ? 'play slideshow' : 'pause slideshow'}
                        </button>
                    )}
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

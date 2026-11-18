import { useEffect, useState, type PointerEvent, type SubmitEvent } from 'react'
import {
    designWork,
    illustrationWork,
    programmingWork,
    type VisualWorkItem,
    type WorkLinks,
} from './data/work'
import { useAuth } from './lib/auth'

const A = '/assets/'
type View = 'home' | 'programming' | 'design' | 'illustration' | 'login'
type WorkView = Exclude<View, 'home' | 'login'>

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

function Nav({ go }: { go: (view: View) => void }) {
    return (
        <nav className="top-nav" aria-label="Main navigation">
            <button onClick={() => go('home')}>home</button>
            <button onClick={() => go('programming')}>my work</button>
            <button onClick={() => document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' })}>contact me</button>
        </nav>
    )
}

function Footer({ go }: { go: (view: View) => void }) {
    const { user, logout } = useAuth()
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
                            <p>hi, {user.name}</p>
                            <button
                                onClick={async () => {
                                    await logout()
                                    go('home')
                                }}
                            >
                                log out
                            </button>
                        </div>
                    ) : (
                        <a
                            href="#login"
                            onClick={(event) => {
                                event.preventDefault()
                                go('login')
                            }}
                        >
                            log in
                        </a>
                    )}
                </div>
            </div>
        </footer>
    )
}

function WorkHero({ active, go }: { active: WorkView; go: (view: View) => void }) {
    return (
        <header>
            <Nav go={go} />
            <div className="work-hero">
                <h1>My work</h1>
                <div className="work-tabs" aria-label="Portfolio categories">
                    {(['programming', 'design', 'illustration'] as const).map((tab) => (
                        <button className={active === tab ? 'active' : ''} aria-current={active === tab ? 'page' : undefined} onClick={() => go(tab)} key={tab}>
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

function Programming() {
    return (
        <div className="project-list">
            {programmingWork.map((project, index) => (
                <article className="project-card" key={project.title}>
                    <div className="project-image">
                        <img src={`${A}${project.image}`} alt={`${project.title} interface`} />
                    </div>
                    <div>
                        <h3>{project.title}</h3>
                        <p>{project.description}</p>
                        <p>{project.tools.join(' · ')}</p>
                        <LinkIcons links={project.links} className={index === 0 ? 'flex' : ''} />
                    </div>
                </article>
            ))}
        </div>
    )
}

// Hover details are turned off for now; set to true to bring them back
const SHOW_HOVER_DETAILS = false

function HoverDetails({ item, x, y, alignLeft, alignAbove }: { item: VisualWorkItem; x: number; y: number; alignLeft: boolean; alignAbove: boolean }) {
    return (
        <aside
            className={`hover-details${alignLeft ? ' align-left' : ''}${alignAbove ? ' align-above' : ''}`}
            style={{ left: x, top: y }}
            aria-hidden="true"
        >
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <p>{item.tools.join(' · ')}</p>
        </aside>
    )
}

function Gallery({ type }: { type: 'design' | 'illustration' }) {
    const items = type === 'design' ? designWork : illustrationWork

    const [hover, setHover] = useState<{ item: VisualWorkItem; x: number; y: number; alignLeft: boolean; alignAbove: boolean } | null>(null)
    const showDetails = (item: VisualWorkItem, event: PointerEvent<HTMLElement>) => {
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
                    key={item.image}
                >
                    <img src={`${A}${item.image}`} alt={item.alt} />
                </div>
            ))}
            {hover && <HoverDetails {...hover} />}
        </div>
    )
}

function WorkPage({ active, go }: { active: WorkView; go: (view: View) => void }) {
    return (
        <>
            <WorkHero active={active} go={go} />
            <main className="work-main">
                <section className="work-intro">
                    <h2>{work[active].title}</h2>
                    <p>{work[active].intro}</p>
                </section>
                {active === 'programming' ? <Programming /> : <Gallery type={active} />}
            </main>
            <Footer go={go} />
        </>
    )
}

function Login({ go }: { go: (view: View) => void }) {
    const { login } = useAuth()
    const [error, setError] = useState('')
    const [pending, setPending] = useState(false)

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setError('')
        setPending(true)
        try {
            await login(String(form.get('email')), String(form.get('password')))
            go('home')
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong, try again')
        } finally {
            setPending(false)
        }
    }
    return (
        <>
            <header>
                <Nav go={go} />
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
            <Footer go={go} />
        </>
    )
}

function Home({ go }: { go: (view: View) => void }) {
    return (
        <>
            <header>
                <Nav go={go} />
                <section className="home-hero">
                    <div className="home-copy">
                        <h1>Amari Booth</h1>
                        <div>
                            <p>welcome to my website</p>
                            <p className="home-cta">
                                View{' '}
                                <a
                                    href="#programming"
                                    onClick={(event) => {
                                        event.preventDefault()
                                        go('programming')
                                    }}
                                >
                                    my work
                                </a>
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
                        {(['programming', 'design', 'illustration'] as const).map((item) => (
                            <button onClick={() => go(item)} key={item}>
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
            <Footer go={go} />
        </>
    )
}

export default function App() {
    const initial = location.hash.slice(1) as View
    const [view, setView] = useState<View>(['home', 'programming', 'design', 'illustration', 'login'].includes(initial) ? initial : 'home')
    const go = (next: View) => {
        setView(next)
        history.replaceState(null, '', `#${next}`)
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    useEffect(() => {
        document.title =
            view === 'home' ? 'Amari Booth — Portfolio' : `${view === 'login' ? 'log in' : work[view].title} — Amari Booth`
    }, [view])
    return (
        <div className="site">
            {view === 'home' ? <Home go={go} /> : view === 'login' ? <Login go={go} /> : <WorkPage active={view} go={go} />}
        </div>
    )
}

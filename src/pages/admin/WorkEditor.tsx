import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link, useLoaderData, useNavigate, type LoaderFunctionArgs } from 'react-router'
import { Footer, Nav, usePageTitle } from '../../App'
import {
    adminLoad,
    adminRequest,
    ApiError,
    CATEGORIES,
    discardUpload,
    IMAGE_TYPES,
    loginPathForHere,
    MAX_IMAGE_BYTES,
    PURPOSES,
    uploadImage,
    type WorkInput,
} from '../../lib/admin'
import type { ExtraLink, WorkItem } from '../../lib/work'
import { TagInput } from './TagInput'

// A blank piece for /admin/work/new
const EMPTY: WorkInput = {
    slug: '',
    title: '',
    category: 'programming',
    purpose: 'personal',
    createdOn: null,
    summary: '',
    bodyMd: '',
    tools: [],
    image: { src: '', alt: '' },
    links: {},
    extraLinks: [],
    sortOrder: 0,
    published: true,
}

// "AVision — Hacklanta '26" -> "avision-hacklanta-26", the same rule the seed used
function slugify(title: string) {
    return title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
}

// /admin/work/new has no :id, so there's nothing to load
export async function loader(args: LoaderFunctionArgs) {
    if (!args.params.id) return { item: null }
    return adminLoad<{ item: WorkItem }>(`/work/${args.params.id}`, args)
}

// /admin/work/new and /admin/work/:id: one form for create and update (R6)
export function Component() {
    const { item } = useLoaderData() as { item: WorkItem | null }
    const navigate = useNavigate()
    const [form, setForm] = useState<WorkInput>(() => (item ? { ...item } : EMPTY))
    // A new piece's slug follows its title until the slug is edited by hand
    const [slugEdited, setSlugEdited] = useState(Boolean(item))
    const [error, setError] = useState('')
    const [pending, setPending] = useState(false)
    const [uploading, setUploading] = useState(false)
    // The image uploaded in this visit and not saved yet. If another upload replaces it before
    // saving, nothing will ever use it, so it's deleted straight away
    const [unsavedUpload, setUnsavedUpload] = useState<string | null>(null)
    usePageTitle(`${item ? 'edit' : 'new'} piece — Amari Booth`)

    function set<K extends keyof WorkInput>(key: K, value: WorkInput[K]) {
        setForm((current) => ({ ...current, [key]: value }))
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        setError('')
        setPending(true)
        // Rows left completely empty are dropped instead of failing validation
        const body: WorkInput = { ...form, extraLinks: form.extraLinks.filter((link) => link.label.trim() || link.url.trim()) }
        try {
            if (item) await adminRequest('PATCH', `/work/${item.id}`, body)
            else await adminRequest('POST', '/work', body)
            navigate('/admin/work')
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) return navigate(loginPathForHere())
            // The server checks every field and says which one is wrong
            setError(err instanceof Error ? err.message : 'Something went wrong, try again')
        } finally {
            setPending(false)
        }
    }

    // Uploads the chosen file straight away and points the piece at it. The piece itself
    // isn't changed on the server until the form is saved
    async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]
        // Clear the picker so choosing the same file again still fires a change
        event.target.value = ''
        if (!file) return
        setError('')
        if (!IMAGE_TYPES.includes(file.type)) return setError('Images must be PNG, JPEG, WebP or GIF')
        if (file.size > MAX_IMAGE_BYTES) return setError('Images must be 15 MB or smaller')

        setUploading(true)
        try {
            const src = await uploadImage(file)
            setForm((current) => ({ ...current, image: { ...current.image, src } }))
            if (unsavedUpload) void discardUpload(unsavedUpload)
            setUnsavedUpload(src)
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) return navigate(loginPathForHere())
            setError(err instanceof Error ? err.message : 'Upload failed, try again')
        } finally {
            setUploading(false)
        }
    }

    return (
        <>
            <header>
                <Nav />
                <section className="admin-hero">
                    <h1>{item ? 'edit piece' : 'new piece'}</h1>
                </section>
            </header>
            <main className="admin-main">
                <form className="admin-form" onSubmit={handleSubmit}>
                    <p>
                        <Link to="/admin/work">back to manage work</Link>
                    </p>
                    <div className="admin-fields">
                        <label htmlFor="work-title">title</label>
                        <input
                            id="work-title"
                            value={form.title}
                            required
                            maxLength={200}
                            onChange={(event) => {
                                const title = event.target.value
                                setForm((current) => ({ ...current, title, slug: slugEdited ? current.slug : slugify(title) }))
                            }}
                        />

                        <label htmlFor="work-slug">slug</label>
                        <input
                            id="work-slug"
                            value={form.slug}
                            required
                            maxLength={80}
                            pattern="[a-z0-9]+(-[a-z0-9]+)*"
                            title="lowercase letters, numbers and single hyphens"
                            onChange={(event) => {
                                setSlugEdited(true)
                                set('slug', event.target.value)
                            }}
                        />

                        <label htmlFor="work-category">category</label>
                        <select id="work-category" value={form.category} onChange={(event) => set('category', event.target.value)}>
                            {CATEGORIES.map((category) => (
                                <option key={category}>{category}</option>
                            ))}
                        </select>

                        <label htmlFor="work-purpose">purpose</label>
                        <select id="work-purpose" value={form.purpose} onChange={(event) => set('purpose', event.target.value)}>
                            {PURPOSES.map((purpose) => (
                                <option key={purpose}>{purpose}</option>
                            ))}
                        </select>

                        <label htmlFor="work-date">made on</label>
                        <input
                            id="work-date"
                            type="date"
                            value={form.createdOn ?? ''}
                            onChange={(event) => set('createdOn', event.target.value || null)}
                        />

                        <label htmlFor="work-summary">summary</label>
                        <textarea id="work-summary" rows={4} maxLength={2000} value={form.summary} onChange={(event) => set('summary', event.target.value)} />

                        <label htmlFor="work-body">full description</label>
                        <textarea id="work-body" rows={6} maxLength={20000} value={form.bodyMd} onChange={(event) => set('bodyMd', event.target.value)} />

                        <label htmlFor="work-tools">tools</label>
                        <TagInput id="work-tools" tags={form.tools} placeholder="React" onChange={(tools) => set('tools', tools)} />

                        <label htmlFor="work-image">image</label>
                        <div className="image-upload">
                            {form.image.src && <img src={form.image.src} alt="" />}
                            {/* The real file input is visually hidden; the label styled as a button opens it */}
                            <input
                                id="work-image"
                                className="sr-only"
                                type="file"
                                accept={IMAGE_TYPES.join(',')}
                                disabled={uploading}
                                onChange={handleImageChange}
                            />
                            <label htmlFor="work-image" className="image-upload-button" aria-disabled={uploading}>
                                {uploading ? 'uploading…' : form.image.src ? 'replace image' : 'upload image'}
                            </label>
                            <p>{form.image.src ? form.image.src : 'PNG, JPEG, WebP or GIF, up to 15 MB'}</p>
                        </div>

                        <label htmlFor="work-alt">image description</label>
                        <input
                            id="work-alt"
                            value={form.image.alt}
                            required
                            maxLength={300}
                            onChange={(event) => set('image', { ...form.image, alt: event.target.value })}
                        />

                        {(['github', 'website', 'devpost'] as const).map((key) => (
                            <LinkField
                                key={key}
                                name={key}
                                value={form.links[key] ?? ''}
                                onChange={(value) => set('links', { ...form.links, [key]: value || undefined })}
                            />
                        ))}

                        <ExtraLinksField links={form.extraLinks} onChange={(extraLinks) => set('extraLinks', extraLinks)} />

                        <label htmlFor="work-order">order</label>
                        <input
                            id="work-order"
                            type="number"
                            step={1}
                            value={form.sortOrder}
                            onChange={(event) => set('sortOrder', Number.parseInt(event.target.value || '0', 10))}
                        />

                        <label htmlFor="work-published">published</label>
                        <input
                            id="work-published"
                            type="checkbox"
                            checked={form.published}
                            onChange={(event) => set('published', event.target.checked)}
                        />
                    </div>

                    {error && (
                        <p className="admin-error" role="alert">
                            {error}
                        </p>
                    )}
                    <button type="submit" className="admin-button" disabled={pending || uploading || !form.image.src}>
                        {pending ? 'saving…' : item ? 'save changes' : 'create piece'}
                    </button>
                </form>
            </main>
            <Footer />
        </>
    )
}

// Any number of extra links, each a label and a URL, with add and remove buttons
function ExtraLinksField({ links, onChange }: { links: ExtraLink[]; onChange: (links: ExtraLink[]) => void }) {
    function update(index: number, change: Partial<ExtraLink>) {
        onChange(links.map((link, i) => (i === index ? { ...link, ...change } : link)))
    }

    return (
        <>
            <span className="admin-fields-label" id="work-extra-links">
                more links
            </span>
            <div className="extra-links" role="group" aria-labelledby="work-extra-links">
                {links.map((link, index) => (
                    <div className="extra-link" key={index}>
                        <input
                            aria-label={`Link ${index + 1} label`}
                            placeholder="label, e.g. slides"
                            value={link.label}
                            maxLength={60}
                            required
                            onChange={(event) => update(index, { label: event.target.value })}
                        />
                        <input
                            aria-label={`Link ${index + 1} URL`}
                            type="url"
                            placeholder="https://"
                            value={link.url}
                            required
                            onChange={(event) => update(index, { url: event.target.value })}
                        />
                        <button type="button" aria-label={`Remove link ${index + 1}`} onClick={() => onChange(links.filter((_, i) => i !== index))}>
                            remove
                        </button>
                    </div>
                ))}
                {links.length < 10 && (
                    <button type="button" className="extra-links-add" onClick={() => onChange([...links, { label: '', url: '' }])}>
                        + add a link
                    </button>
                )}
            </div>
        </>
    )
}

function LinkField({ name, value, onChange }: { name: string; value: string; onChange: (value: string) => void }) {
    return (
        <>
            <label htmlFor={`work-link-${name}`}>{name} link</label>
            <input id={`work-link-${name}`} type="url" placeholder="https://" value={value} onChange={(event) => onChange(event.target.value)} />
        </>
    )
}

export function ErrorBoundary() {
    usePageTitle('edit piece — Amari Booth')
    return (
        <>
            <header>
                <Nav />
                <section className="admin-hero">
                    <h1>edit piece</h1>
                </section>
            </header>
            <main className="admin-main">
                <section className="admin-section">
                    <p role="alert">Couldn't load this piece. It may have been deleted.</p>
                    <p>
                        <Link to="/admin/work">back to manage work</Link>
                    </p>
                </section>
            </main>
            <Footer />
        </>
    )
}

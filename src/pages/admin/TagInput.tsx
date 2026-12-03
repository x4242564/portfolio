import { useState, type KeyboardEvent } from 'react'

// A list of short text tags (the tools on a piece). Type a tag and press Enter or comma to add it;
// each tag has its own remove button, and Backspace in the empty box removes the last one
export function TagInput({
    id,
    tags,
    onChange,
    placeholder,
    maxLength = 60,
}: {
    id: string
    tags: string[]
    onChange: (tags: string[]) => void
    placeholder?: string
    maxLength?: number
}) {
    const [draft, setDraft] = useState('')

    // Adds whatever is typed, ignoring blanks and tags already in the list (case-insensitive)
    function commit() {
        const tag = draft.trim().replace(/,+$/, '').trim()
        setDraft('')
        if (!tag || tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) return
        onChange([...tags, tag])
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'Enter' || event.key === ',') {
            // Enter would otherwise submit the whole form
            event.preventDefault()
            commit()
        } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
            onChange(tags.slice(0, -1))
        }
    }

    return (
        <div className="tag-input">
            {tags.length > 0 && (
                <ul aria-label="Added tools">
                    {tags.map((tag) => (
                        <li key={tag}>
                            {tag}
                            <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((t) => t !== tag))}>
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <input
                id={id}
                value={draft}
                maxLength={maxLength}
                placeholder={placeholder}
                aria-describedby={`${id}-hint`}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                // Leaving the box keeps a half-typed tag instead of losing it
                onBlur={commit}
            />
            <p id={`${id}-hint`}>press enter or comma to add</p>
        </div>
    )
}

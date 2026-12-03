import type { LoaderFunctionArgs } from 'react-router'
import { loginRedirect } from './auth'
import type { WorkItem } from './work'

// Categories and purposes the editor offers. Must match api/db/work.ts and the CHECKs in 0002_work.sql
export const CATEGORIES = ['programming', 'design', 'illustration', 'game'] as const
export const PURPOSES = ['personal', 'school', 'commission', 'professional', 'competition'] as const

// What the editor sends to create or update a piece. Mirrors WorkInput in api/services/work-input.ts
export type WorkInput = Omit<WorkItem, 'id'>

// An API error with the server's { error: { code, message } } attached
export class ApiError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        message: string,
    ) {
        super(message)
    }
}

// JSON request to the admin API. Always sends Content-Type: application/json, which the
// Origin middleware requires on every write, DELETE included. Throws ApiError when not ok
export async function adminRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`/api/admin${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (response.status === 204) return undefined as T
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
        throw new ApiError(response.status, data.error?.code ?? 'error', data.error?.message ?? `Request failed (${response.status})`)
    }
    return data as T
}

// adminRequest for route loaders: a 401 means the session ended, so send the visitor to log in
export async function adminLoad<T>(path: string, { request }: LoaderFunctionArgs): Promise<T> {
    try {
        return await adminRequest<T>('GET', path)
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) throw loginRedirect(request)
        throw error
    }
}

// The login page for an event handler (not a loader) that got a 401 mid-visit
export function loginPathForHere() {
    return `/login?next=${encodeURIComponent(location.pathname + location.search)}`
}

// Upload limits, checked here for quick feedback. The server checks again from the file's bytes
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024

// Uploads one image to R2 and returns its /media/... path. No Content-Type header here:
// the browser sets multipart/form-data with the right boundary itself
export async function uploadImage(file: File): Promise<string> {
    const form = new FormData()
    form.append('image', file)
    const response = await fetch('/api/admin/uploads', { method: 'POST', body: form })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
        throw new ApiError(response.status, data.error?.code ?? 'error', data.error?.message ?? `Upload failed (${response.status})`)
    }
    return data.src as string
}

// Asks the server to delete an upload the editor replaced before saving. Best effort: if it
// fails, the daily cleanup removes the file later, so errors are ignored
export async function discardUpload(src: string) {
    await adminRequest('DELETE', '/uploads', { src }).catch(() => undefined)
}

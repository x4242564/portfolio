import { deleteExpiredSessions } from '../db/sessions.ts'
import { listUploadedImageSrcs } from '../db/work.ts'

// Uploads younger than this are never deleted, even if unused: the editor uploads as soon as a
// file is picked and only saves the piece later, so a fresh upload may simply not be saved yet
export const UNUSED_UPLOAD_GRACE_MS = 24 * 60 * 60 * 1000

// Work images live under this prefix in R2 (see newImageKey in images.ts). Nothing else is touched
const UPLOAD_PREFIX = 'work/'

// R2 deletes at most 1000 keys per call
const DELETE_BATCH = 1000

// Deletes every upload that no piece uses and that is older than the grace period.
// `now` is a parameter so tests can move the clock forward instead of waiting a day
export async function deleteUnusedUploads(env: Env, now = Date.now()): Promise<{ checked: number; deleted: number }> {
    // Read what's in use once, before listing, so the check is a set lookup per object
    const inUse = new Set(await listUploadedImageSrcs(env.DB))
    const unused: string[] = []
    let checked = 0

    // R2 lists 1000 objects per page; follow the cursor until the end
    let cursor: string | undefined
    do {
        const page = await env.IMAGES.list({ prefix: UPLOAD_PREFIX, cursor })
        for (const object of page.objects) {
            checked++
            const old = now - object.uploaded.getTime() > UNUSED_UPLOAD_GRACE_MS
            if (old && !inUse.has(`/media/${object.key}`)) unused.push(object.key)
        }
        cursor = page.truncated ? page.cursor : undefined
    } while (cursor)

    for (let i = 0; i < unused.length; i += DELETE_BATCH) {
        await env.IMAGES.delete(unused.slice(i, i + DELETE_BATCH))
    }
    return { checked, deleted: unused.length }
}

// The daily Cron Trigger (wrangler.jsonc "triggers"): unused uploads and expired sessions (DESIGN 7.1)
export async function runDailyCleanup(env: Env) {
    const uploads = await deleteUnusedUploads(env)
    await deleteExpiredSessions(env.DB)
    console.log(`daily cleanup: checked ${uploads.checked} uploads, deleted ${uploads.deleted} unused; expired sessions cleared`)
}

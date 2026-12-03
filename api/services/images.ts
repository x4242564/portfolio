// Upload rules for work images (DESIGN 6, Upload rules): PNG, JPEG, WebP or GIF, up to 15 MB.
// The type comes from the file's first bytes, not the name or the browser's claim, and SVG is
// never accepted because an SVG can carry script

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024

export type ImageType = { contentType: string; ext: string }

// Signature bytes at the start of each allowed format
function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
    return signature.every((byte, i) => bytes[offset + i] === byte)
}

// The real type of an image from its first bytes, or null when it isn't an allowed format
export function sniffImageType(bytes: Uint8Array): ImageType | null {
    if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { contentType: 'image/png', ext: 'png' }
    if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { contentType: 'image/jpeg', ext: 'jpg' }
    // "GIF87a" or "GIF89a"
    if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38]) && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
        return { contentType: 'image/gif', ext: 'gif' }
    }
    // "RIFF", four size bytes, then "WEBP"
    if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
        return { contentType: 'image/webp', ext: 'webp' }
    }
    return null
}

// A new, never-reused key like "work/avision-3f9c2a1b7d4e.png". A fresh random suffix on every
// upload means a cached copy of an old image can never be served for a new one (DESIGN 5.2)
export function newImageKey(name: string, ext: string) {
    const base =
        name
            .toLowerCase()
            .replace(/\.[a-z0-9]+$/, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40) || 'image'
    const suffix = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
    return `work/${base}-${suffix}.${ext}`
}

// The R2 key behind a /media/... src, or null for repo images (/assets/...)
export function mediaKey(src: string): string | null {
    return src.startsWith('/media/') ? src.slice('/media/'.length) : null
}

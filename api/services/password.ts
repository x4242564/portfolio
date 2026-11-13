const ALGORITHM = 'pbkdf2-sha256'
const ITERATIONS = 100000
const SALT_BYTES = 16
const HASH_BITS = 256

function toBase64(bytes: Uint8Array): string {
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return btoa(binary)
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
    const passwordBytes = new TextEncoder().encode(password) // text to bytes
    const key = await crypto.subtle.importKey('raw', passwordBytes, 'PBKDF2', false, ['deriveBits']) // bytes to key
    const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations}, key, HASH_BITS) // key to hash
    return new Uint8Array(bits)
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false
    let diff = 0
    for (let i =0; i < a.length; i++) diff |= a[i] ^ b[i]
    return diff === 0
}

export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
    const hash = await derive(password, salt, ITERATIONS)
    return [ALGORITHM, ITERATIONS, toBase64(salt), toBase64(hash)].join('$')
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const parts = stored.split('$')
    if (parts.length !== 4 || parts[0] !== ALGORITHM) return false

    const iterations = Number(parts[1])
    if (!Number.isInteger(iterations) || iterations < 1) return false

    try {
        const salt = fromBase64(parts[2])
        const expected = fromBase64(parts[3])
        const actual = await derive(password, salt, iterations)
        return timingSafeEqual(actual, expected)
    } catch {
        return false
    }
}

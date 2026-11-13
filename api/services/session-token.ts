const TOKEN_BYTES = 32

// Bytes to a hex string: 2 characters per byte, only 0-9 and a-f, so it's safe in a cookie
function toHex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// A new random session token. This goes in the cookie and is never stored
export function generateToken(): string {
    return toHex(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)))
}

// SHA-256 of the token. Only this is stored in the session table, so a leaked
// database can't be used to log in. One fast hash is enough because the token is
// 256 random bits and can't be guessed, unlike a password
export async function hashToken(token: string): Promise<string> {
    const tokenBytes = new TextEncoder().encode(token) // text to bytes
    const digest = await crypto.subtle.digest('SHA-256', tokenBytes) // bytes to hash
    return toHex(new Uint8Array(digest))
}

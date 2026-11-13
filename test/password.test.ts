import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../api/services/password.ts'

describe('password hashing', () => {
    it('stores the algorithm, iterations, salt and hash', async () => {
        const stored = await hashPassword('correct horse battery')
        expect(stored).toMatch(/^pbkdf2-sha256\$100000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/)
    })

    it('accepts the right password and rejects a wrong one', async () => {
        const stored = await hashPassword('correct horse battery')
        expect(await verifyPassword('correct horse battery', stored)).toBe(true)
        expect(await verifyPassword('correct horse batterY', stored)).toBe(false)
    })

    it('uses a new salt every time', async () => {
        expect(await hashPassword('same')).not.toBe(await hashPassword('same'))
    })

    it('rejects malformed stored hashes instead of throwing', async () => {
        for (const stored of ['', 'plain-text', 'md5$1$a$b', 'pbkdf2-sha256$abc$a$b', 'pbkdf2-sha256$100000$!!!$???']) {
            expect(await verifyPassword('anything', stored)).toBe(false)
        }
    })
})

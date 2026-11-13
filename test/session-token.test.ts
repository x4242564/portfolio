import { describe, expect, it } from 'vitest'
import { generateToken, hashToken } from '../api/services/session-token.ts'

const regex = /^[a-f0-9]{64}$/

describe('session tokens', () => {
    it('tokens are formatted correctly', async () => {
        const token = generateToken()
        expect(token).toMatch(regex)
    })

    it('tokens are unique', async () => {
        const token1 = generateToken()
        const token2 = generateToken()
        expect(token1).not.toEqual(token2)
    })

    it('token hashing is deterministic', async () => {
        const token = generateToken()
        const hash1 = await hashToken(token)
        const hash2 = await hashToken(token)
        expect(hash1).toEqual(hash2)
    })

    it('token hashing keeps same shape, but different value', async () => {
        const token = generateToken()
        const hash = await hashToken(token)
        expect(token).not.toEqual(hash)
        expect(hash).toMatch(regex)
    })
})

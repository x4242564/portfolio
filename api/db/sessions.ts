import type { User } from './users.ts'

// Server-side safety cap only. The cookie itself ends when the browser closes
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

// The columns findSessionUser selects from the JOIN
type SessionUserRow = {
    id: number
    email: string
    display_name: string
}

// ISO timestamps match the column format, so comparing them as text compares them in time
function now(): string {
    return new Date().toISOString()
}

// Stores a new session. Takes the token's hash, never the token itself
export async function createSession(
    db: D1Database,
    idHash: string,
    userId: number,
    userAgent: string | null,
): Promise<void> {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()
    await db
        .prepare('INSERT INTO session (id_hash, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)')
        .bind(idHash, userId, expiresAt, userAgent)
        .run()
}

// The user who owns this session, or null if it doesn't exist or has expired
export async function findSessionUser(db: D1Database, idHash: string): Promise<User | null> {
    const row = await db
        .prepare(
            'SELECT user_account.id, user_account.email, user_account.display_name ' +
                'FROM session JOIN user_account ON user_account.id = session.user_id ' +
                'WHERE session.id_hash = ? AND session.expires_at > ?',
        )
        .bind(idHash, now())
        .first<SessionUserRow>()
    if (!row) return null

    return { id: row.id, name: row.display_name, email: row.email }
}

// Ends one session (log out)
export async function deleteSession(db: D1Database, idHash: string): Promise<void> {
    await db.prepare('DELETE FROM session WHERE id_hash = ?').bind(idHash).run()
}

// Removes sessions past their expiry. Called on login
export async function deleteExpiredSessions(db: D1Database): Promise<void> {
    await db.prepare('DELETE FROM session WHERE expires_at <= ?').bind(now()).run()
}

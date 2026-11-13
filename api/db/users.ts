// A user_account row exactly as D1 returns it
type UserRow = {
    id: number
    email: string
    display_name: string
    password_hash: string
}

// The user as the rest of the app sees it. It has no password hash, so one can't
// leak into a response by accident
export type User = {
    id: number
    name: string
    email: string
}

// Looks up an account by email for login. COLLATE NOCASE on the column makes the
// match case-insensitive. This is the only function that returns the password hash
export async function findUserForLogin(
    db: D1Database,
    email: string,
): Promise<{ user: User; passwordHash: string } | null> {
    const row = await db
        .prepare('SELECT id, email, display_name, password_hash FROM user_account WHERE email = ?')
        .bind(email)
        .first<UserRow>()
    if (!row) return null

    return {
        user: { id: row.id, name: row.display_name, email: row.email },
        passwordHash: row.password_hash,
    }
}

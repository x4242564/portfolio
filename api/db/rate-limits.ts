// Attempts recorded for this key inside the current window
export async function countAttempts(db: D1Database, key: string, windowMs: number): Promise<number> {
    const windowStart = new Date(Date.now() - windowMs).toISOString()
    const row = await db
        .prepare('SELECT count FROM rate_limit WHERE key = ? AND window_start > ?')
        .bind(key, windowStart)
        .first<{ count: number }>()
    return row?.count ?? 0
}

// Counts one more attempt. A window that has run out starts over at 1
export async function recordAttempt(db: D1Database, key: string, windowMs: number): Promise<void> {
    const now = new Date().toISOString()
    const cutoff = new Date(Date.now() - windowMs).toISOString()
    await db
        .prepare(
            'INSERT INTO rate_limit (key, count, window_start) VALUES (?, 1, ?) ' +
                'ON CONFLICT (key) DO UPDATE SET ' +
                'count = CASE WHEN rate_limit.window_start > ? THEN rate_limit.count + 1 ELSE 1 END, ' +
                'window_start = CASE WHEN rate_limit.window_start > ? THEN rate_limit.window_start ELSE excluded.window_start END',
        )
        .bind(key, now, cutoff, cutoff)
        .run()
}

// Forgets the attempts, e.g. after a successful login
export async function clearAttempts(db: D1Database, key: string): Promise<void> {
    await db.prepare('DELETE FROM rate_limit WHERE key = ?').bind(key).run()
}

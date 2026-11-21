import type { User } from './db/users.ts'

// The Hono environment every app, route and middleware shares. Bindings are the
// wrangler.jsonc resources, Variables are values middleware attaches to a request
export type AppEnv = {
    Bindings: Env
    Variables: {
        // Set by loadSession on every /api request: the logged-in user, or null
        user: User | null
    }
}

import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'

// Creates the tables before the tests run. Only unapplied migrations run, so
// it's safe that this setup file can run more than once
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)

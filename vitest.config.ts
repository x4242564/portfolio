import path from 'node:path'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// Tests run inside the real Workers runtime, with a fresh local D1 per test file
export default defineConfig(async () => {
    const migrations = await readD1Migrations(path.join(import.meta.dirname, 'migrations'))

    return {
        plugins: [
            cloudflareTest({
                wrangler: { configPath: './wrangler.jsonc' },
                // Test-only binding so the setup file can apply the migrations
                miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
            }),
        ],
        test: {
            include: ['test/**/*.test.ts'],
            setupFiles: ['./test/apply-migrations.ts'],
        },
    }
})

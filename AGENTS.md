# amari-portfolio

Amari Booth's personal portfolio site: React + Vite + Tailwind CSS v4 on the frontend, and a Cloudflare Worker (Hono + D1) for the API and login. Originally exported from Figma Make, now developed and hosted independently. The full plan is in `docs/DESIGN.md`.

## Development

Toolchain versions are pinned in `.mise.toml` (Node 22, pnpm 10).

- `pnpm install`: install dependencies
- `pnpm dev`: start the Vite dev server on `$PORT` (default 8443) with hot reload. The Cloudflare Vite plugin runs the Worker and a local D1 in the same server
- `pnpm build`: production build into `dist/`
- `pnpm preview`: serve the production build locally
- `pnpm typecheck`: run TypeScript without emitting, once per project (app, worker, scripts, tests)
- `pnpm test`: run the Vitest suite once inside the Workers runtime; `pnpm test:watch` reruns on save
- `pnpm db:migrate:local`: apply `migrations/` to the local D1 (`pnpm db:migrate:remote` for production)
- `pnpm db:seed:local`: upsert `seed/work.json` into the local D1's `work_item` table; safe to rerun (`pnpm db:seed:remote` for production)
- `pnpm user:create`: create a login account (prompts for name, email and password); add `--remote` for production
- `pnpm format`: format with oxfmt, configured in `.oxfmtrc.json` (4-space indents, single quotes, no semicolons, 140-column lines; generated files and `migrations/` are ignored). The repo hasn't been run through it yet, so a repo-wide run also rewraps lines and changes quotes and semicolons in a few files. Format only the files you're changing, e.g. `pnpm format src/App.tsx`

Use pnpm, not npm: npm can't install this project's dependencies.

## Project Structure

- `index.html` - Vite HTML shell: page metadata, favicon, and the `#root` element that loads `src/main.tsx`
- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts the router inside `AuthProvider` into `#root`
- `src/router.tsx` - React Router (data mode) route table: `/`, `/work/:category`, `/login`, and the logged-in `/admin` pages behind `requireUserLoader`; also rewrites old `/#design`-style hash links to real URLs
- `src/pages/admin/` - Logged-in pages, lazy-loaded so visitors never download them (`Dashboard.tsx`: `/admin`, work counts; `ManageWork.tsx`: `/admin/work`, list with edit and delete; `WorkEditor.tsx`: `/admin/work/new` and `/admin/work/:id`, one form for create and update; `TagInput.tsx`: the tools tag field)
- `src/lib/admin.ts` - `adminRequest()` for the `/api/admin` API (always sends JSON, throws `ApiError`), `adminLoad()` for route loaders (401 redirects to login), and the editor's category and purpose lists
- `src/App.tsx` - The root layout (`App`, with `<Outlet />` and scroll restoration), the page components (`Home`, `WorkPage`, `Login`), `homeLoader` (each category's images for the home showcase slideshows) and `workLoader`, which fetches a category's work before the page renders
- `src/lib/work.ts` - `WorkItem` type and `fetchWork()` for `GET /api/work`. Mirrors `WorkItem` in `api/db/work.ts`; change both together
- `seed/work.json` - Portfolio content (programming, design, and illustration work), seeded into D1. The database is the source of truth; edit this file and reseed to change content
- `src/index.css` - Global CSS entrypoint: imports the design tokens and Tailwind, then the site styles
- `src/design-system.css` - Design tokens (color, type, spacing, shape, motion) as CSS custom properties
- `public/assets/` - Images referenced by the site as `/assets/<file>`
- `DESIGN_SYSTEM.md` - Design principles and component patterns the styles follow
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4 and Cloudflare plugins plus the `@` alias for `src`
- `src/lib/auth.tsx` - `AuthProvider` and `useAuth()`: loads `/api/auth/me` once and exposes `user`, `login` and `logout`. Also `requireUserLoader`, the route guard that sends logged-out visitors to `/login?next=<page>`
- `api/worker.ts` - Worker entry: `fetch` (the Hono app) and `scheduled` (the daily cleanup). The Hono app has the middleware order (Origin check, session lookup, `requireUser` on `/api/admin/*`), and route mounting
- `api/types.ts` - `AppEnv`, the Hono environment type every app, route and middleware shares (`Bindings` plus the `user` variable)
- `api/routes/` - Route handlers (`media.ts`: `GET /media/<key>` streams uploaded images from R2 with an immutable cache; `auth.ts`: login, logout, me; `work.ts`: public `GET /api/work?category=` and `GET /api/work/:slug`; `admin.ts`: logged-in `GET /api/admin/summary`, the work CRUD at `/api/admin/work` and `/api/admin/work/:id`, image uploads at `POST /api/admin/uploads`, `DELETE /api/admin/uploads` for an upload the editor replaced before saving, and `POST /api/admin/cleanup`)
- `api/middleware/` - Hono middleware (`origin.ts`: CSRF Origin and Content-Type check, which allows multipart only on `/api/admin/uploads`; `session.ts`: sets `c.var.user` from the session cookie; `require-user.ts`: 401 without a logged-in user)
- `api/db/` - One module per table; the only place SQL is written. Values always go through `.bind()`
- `api/services/` - Logic shared by the Worker and scripts (`password.ts`: PBKDF2 hashing; `session-token.ts`: tokens and their SHA-256; `work-input.ts`: validates a work piece from the editor; `images.ts`: upload rules, image type from the file's bytes, and new R2 keys; `cleanup.ts`: deletes unused uploads older than a day and expired sessions, run daily by the Cron Trigger and on demand from the dashboard)
- `migrations/` - D1 migrations. Never edit one that has been applied; add a new file instead
- `scripts/` - Node scripts run with `node` directly (`create-user.ts`; `seed.ts`: turns `seed/work.json` into upserts and runs them with wrangler)
- `test/` - Vitest tests (`*.test.ts`), plus the setup file that applies migrations to the test database
- `vitest.config.ts` - Vitest with `@cloudflare/vitest-plugin`, reading `wrangler.jsonc` and `migrations/`
- `wrangler.jsonc` - Worker config: entry point, static assets, the `DB` D1 binding and the `IMAGES` R2 bucket (`portfolio-images`), and the daily Cron Trigger. Run `pnpm wrangler types` after changing it. When a wrangler command offers to add a binding here, decline and add it by hand: it adds duplicates and `"remote": true`, which makes dev and tests use production
- `worker-configuration.d.ts` - Generated by `wrangler types` from `wrangler.jsonc`. Regenerate it, don't edit it
- `tsconfig.json` - References four projects, each covering its own folder: `tsconfig.app.json` (`src`), `tsconfig.worker.json` (`api`), `tsconfig.scripts.json` (`scripts`, Node), `tsconfig.tests.json` (`test`). Keep each file in exactly one project
- `docs/DESIGN.md` - Architecture, data model, API, security and milestones

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Put global CSS or Tailwind v4 theme customization in `src/index.css`. There is no Tailwind config file or PostCSS config.

Global font wiring belongs in `src/design-system.css`, which `src/index.css` imports first. Keep CSS `@import` statements first, then any `@font-face` rules and font-family defaults.

Tailwind emits utility classes in `@layer utilities`, and CSS outside any cascade layer overrides every layer regardless of specificity. Put global element styles, such as resets and defaults for `body`, headings, `button`, or `input`, inside `@layer base { ... }` so utility classes on those elements still apply. Tailwind's Preflight already applies `box-sizing: border-box`, removes default margins, and sets `font: inherit` on form controls, so do not repeat those rules.

Visual changes should be deliberate: the site's look is defined by the tokens in `src/design-system.css` and the rules in `DESIGN_SYSTEM.md`.

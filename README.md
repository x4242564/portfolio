# Amari Booth: Portfolio

A personal portfolio site for my programming, design and illustration work, with a logged-in admin area for managing that work. Built as my Web Programming final project.

**Live site:** https://amari-portfolio.amari-portfolio.workers.dev

## Assignment requirements

| # | Requirement | How the site meets it |
|---|---|---|
| R1 | Uses a database | Cloudflare D1 (SQLite) stores work pieces, user accounts and login sessions. Every work page loads from the API, which queries D1. |
| R2 | Styled with CSS | Hand-drawn visual style built on CSS design tokens (`src/design-system.css`), site styles (`src/index.css`) and Tailwind CSS v4. |
| R3 | Uses JavaScript | A React single-page app (TypeScript compiled to JavaScript): client-side routing, `fetch` calls to the API, form validation, image uploads and animated slideshows. |
| R4 | At least 6 pages | Home (`/`), Work (`/work/programming`, `/work/design`, `/work/illustration`), Log in (`/login`), Dashboard (`/admin`), Manage Work (`/admin/work`), Work Editor (`/admin/work/new`, `/admin/work/:id`). |
| R5 | Some pages only for logged-in users | Every `/admin` page redirects logged-out visitors to `/login`. The API also returns 401 for admin data without a valid session, so hiding the page isn't the only protection. |
| R6 | CRUD page for logged-in users | **Manage Work** lists every piece (Read) with edit (Update) and delete (Delete); the **Work Editor** creates and updates pieces, including image upload. |
| R7 | Shows the user's name when logged in | The footer on every page shows "hi, *name*", and the dashboard says "welcome back, *name*". |
| R8 | Stays logged in until the browser closes or the user logs out | The session cookie has no expiry date, so the browser deletes it when it closes. "log out" deletes the session on the server and clears the cookie. Reloads and new tabs stay logged in. |

Accounts are invite-only (no public sign-up); they are created with `pnpm user:create`. A demo login for grading is provided separately.

> **Note for testing R8:** if Chrome or Edge has *"Continue where you left off"* turned on, the browser restores session cookies after a restart. Turn that setting off to see the log out on browser close.

## Tech stack

- **Frontend:** React 19, React Router 8 (data mode), TypeScript, Vite, Tailwind CSS v4
- **Backend:** Cloudflare Worker running a Hono API
- **Database:** Cloudflare D1 (SQLite), with versioned migrations in `migrations/`
- **Image storage:** Cloudflare R2, served at `/media/...`
- **Auth:** hand-rolled email and password login: PBKDF2 password hashing, random session tokens stored only as SHA-256 hashes, httpOnly cookies, login rate limiting and an Origin check against cross-site requests
- **Testing:** Vitest running inside the Workers runtime (76 tests)
- **Deployment:** GitHub Actions runs the type check and tests on every push, then migrates the database and deploys `master` to Cloudflare

## Features

- **Public site:** home page with an about section and panning slideshows of each category; work pages for programming projects (with GitHub, website, Devpost, Instagram and other links as icons) and design and illustration galleries.
- **Admin area:** dashboard with work counts; Manage Work list grouped by category; editor with image upload, tools as tags, links picked by type from a dropdown, and a published/hidden switch.
- **Image handling:** uploads are checked by their actual file bytes (PNG, JPEG, WebP, GIF only; SVG rejected), limited to 15 MB, and stored under never-reused names. Unused uploads are removed by a daily scheduled job, or on demand from the dashboard.

## Running locally

Requires Node 22 and pnpm 10 (pinned in `.mise.toml`).

```sh
pnpm install
pnpm db:migrate:local    # create the local database tables
pnpm db:seed:local       # add the portfolio pieces
pnpm user:create         # create a login account
pnpm dev                 # http://localhost:8443
```

Other commands: `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm run deploy`.

## Project layout

- `src/`: the React app (pages, routes, styles)
- `api/`: the Worker: routes, middleware, database modules and services
- `migrations/`: database schema
- `test/`: API tests
- `docs/DESIGN.md`: full design document (architecture, data model, API, security)
- `DESIGN_SYSTEM.md`: visual design rules and component patterns

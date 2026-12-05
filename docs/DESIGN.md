# Interactive Portfolio: Design Document

**Author:** Amari Booth
**Status:** Draft
**Course:** Web Programming, final project. **Due 2026-12-01.**
**Last updated:** 2026-11-13
**Related:** [Project proposal](./Web%20Programming%20Project%20Proposal.pdf) · [Design system](../DESIGN_SYSTEM.md)

---

## 1. Overview

This repo holds my personal portfolio site. Today it is a static, single-page React app: all content is hardcoded, and there is no backend. This document plans its growth into the **web-based interactive portfolio** described in my Web Programming project proposal. That means a full-stack application on **Cloudflare** with two features:

1. **Complete Portfolio:** all my creative and technical work, stored in a database and fetched by the site. New pieces are posted from an admin page on the site, image included, with no code change or redeploy.
2. **Messaging Inbox:** visitors can message me directly, I get an email alert, and I can read messages on the site when logged in.

The proposal's third feature, a **Personal Blog**, has been **cancelled** for this project. Its design is kept in §15 so it can be added in the distant future without starting over.

The **first priority** is moving the portfolio's work pieces into the database and having the site fetch them from an API (§12, milestones 1–2). Posting new work from the site follows once login exists (milestones 4–5).

This project is also my **Web Programming final**. Every course requirement is mapped to the part of the design that satisfies it in §1.1, and the schedule in §12 is built backwards from the due date.

### 1.1 Course Requirements

> *Create a website that uses a database, is styled using CSS and JavaScript. The website should have at least 6 pages and some of the pages should only be viewable to users who are logged in. Your site should also support CRUD functionality, which means there should be a page that allows logged in users to create, update and delete data on the site. The site should show the user's name once the user is logged in, and it should stay logged in until the browser is closed, or the user chooses to log out.*

| # | Requirement | How the design meets it | Where | Milestone |
|---|---|---|---|---|
| R1 | Uses a database | Cloudflare D1 (SQLite) stores work pieces, user accounts, sessions and messages. The site fetches all work from the API, which queries D1. | §5, §6 | 1–2 |
| R2 | Styled with CSS | The existing hand-drawn design: CSS design tokens (`design-system.css`), component styles, and Tailwind CSS v4 | §2, [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) | already met |
| R3 | Uses JavaScript | A React single-page app. It's written in TypeScript, which compiles to JavaScript, and its client-side behaviour includes routing, `fetch` calls to the API, forms and validation, hover cards, and image preview before upload. | §9 | already met, grows each milestone |
| R4 | At least 6 pages | **9 pages**, each with its own URL: 5 public, 4 login-only (table in §9.1) | §9.1 | 3–6 |
| R5 | Some pages viewable only when logged in | `/admin/*` pages check the session and redirect to `/login`. The API also rejects their data requests with 401 without a session, so hiding a page isn't the only protection. | §7.1, §9.1 | 4 |
| R6 | CRUD page for logged-in users | **Manage Work** (`/admin/work`) lists all pieces (Read) and offers edit (Update) and delete (Delete) for each. **Work Editor** (`/admin/work/new`, `/admin/work/:id`) creates and updates pieces. The Inbox also reads, updates (read/unread) and deletes messages. | §6, §8.1 | 5 |
| R7 | Shows the user's name when logged in | Each account has a `display_name`. When logged in, the footer on every page shows "hi, *name*" and a "log out" button where the log in link was, and the dashboard greets the user by name. | §5.1, §9.1 | 4 |
| R8 | Stays logged in until the browser closes or the user logs out | The session cookie is a **browser-session cookie**, with no `Max-Age` or `Expires`, so the browser deletes it when it closes. **Log out** deletes the server session and clears the cookie. Reloads, new tabs and moving between pages keep the user logged in. | §7.1 | 4 |

**Accounts are invite-only.** Several people can have accounts, for example me and a demo account for my instructor, but there's no public sign-up. Accounts are created with `pnpm user:create`. Every logged-in user can manage content: the site has editors, not visitor accounts.

### Goals
- Engineer a live full-stack system, practicing backend routing, database integration, authentication and deployment (from the proposal's "Practical Skill Mastery").
- Build a central, fully owned hub for my work and identity, with no third-party platform limits.
- Keep a modular architecture, so new features (new work categories, comments, analytics) slot in without rewrites.
- Preserve the current hand-drawn visual design exactly. Visual changes are deliberate and follow [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

### Non-goals (for this project)
- Public sign-up or visitor accounts. Accounts are invite-only (§1.1), and visitors browse anonymously.
- Roles and permissions. Every account is an editor.
- The personal blog (cancelled, §15).
- Comments, a newsletter or full-text search. These may come later (§13).
- A native mobile app. The site is responsive web only.

---

## 2. Current State

| Layer | Today |
|---|---|
| UI | React 19 single-page app, TypeScript 5.9 (compiled to JavaScript) |
| Build / dev | Vite 8, pnpm 10, Node 22 (pinned in `.mise.toml`) |
| Styling | Tailwind CSS v4 + custom CSS using design tokens (`src/design-system.css`) |
| Routing | `#hash` view switching inside `App.tsx` (`#programming`, `#design`, `#illustration`, `#login`) |
| Content | Hardcoded in `src/data/work.ts`; images in `public/assets/` (PNGs in Git LFS) |
| Fonts | Self-hosted *Just Me Again Down Here* (`public/fonts/`) |
| Backend / DB / Auth | Cloudflare Worker + Hono (`api/`), local D1 with the auth tables (`migrations/0001_auth.sql`), and working login, sessions, logout, rate limit and Origin check (§7). Work content is not in D1 yet. |
| Hosting | Not yet deployed |
| Tooling | oxfmt (format), `tsc --noEmit` across four TypeScript projects (typecheck), Vitest in the Workers runtime (`pnpm test`) |

It was originally exported from Figma Make and has since been cleaned up: Figma tooling removed, assets renamed, font self-hosted. A full-page screenshot diff (Playwright, desktop and mobile) has confirmed the site looks pixel-identical after each refactor. This technique carries forward as the visual regression check in §11.

---

## 3. Decisions Summary

These decisions are **[Decided]**, made in planning, or **[Recommended]**, defaults that can be changed before implementation.

| Area | Choice | Status |
|---|---|---|
| Platform | **Cloudflare**: one Worker serves the site and the API | Decided |
| Site hosting | **Workers Static Assets** (the Vite build, with SPA fallback) | Recommended |
| API | **Hono** running in the same Worker under `/api/*` | Recommended |
| Database | **Cloudflare D1** (SQLite), queried with **raw SQL** through the D1 binding | Decided |
| Migrations | **Wrangler's built-in D1 migrations** (numbered `.sql` files) | Recommended |
| Image storage | **Cloudflare R2**, served through the Worker at `/media/*` | Decided |
| Accounts | **Invite-only**: several accounts, created by script, each with a display name. No public sign-up. | Decided |
| Auth | **Hand-rolled**: password hash (WebCrypto PBKDF2) + server-side sessions in an httpOnly cookie | Decided (hash choice recommended, §7.1) |
| Session lifetime | **Browser-session cookie**: logged in until the browser closes or the user logs out (R8) | Decided |
| Frontend routing | **React Router** (data mode) with real paths | Decided |
| Work descriptions | **Markdown** with live preview in the admin form, sanitized on render | Decided |
| Personal blog | Not built (design kept in §15) | Cancelled |
| Validation | **Zod** schemas shared by client and server | Recommended |
| Spam protection | **Cloudflare Turnstile** + honeypot field + rate limiting | Recommended |
| Email alerts | **Resend** (HTTP API, works from Workers) | Recommended |
| Local dev | **`@cloudflare/vite-plugin`**: Vite runs the Worker locally, with local D1 and R2 | Recommended |
| Testing | **Vitest 4** (`@cloudflare/vitest-plugin`, the renamed successor of `@cloudflare/vitest-pool-workers`) + **Playwright** (end-to-end + visual regression) | Recommended |

**Why Cloudflare.**
- Hono was designed for Workers, so the API needs no adapter.
- Database, image storage, hosting and spam protection come from one platform and one config file, at no cost at this scale.
- R2 makes "post new work from the site" a normal feature from the start, not a later migration.
- Local development needs no Docker: Wrangler simulates D1 and R2 on disk.

**The trade-offs.**
- **SQLite instead of Postgres.** No enums, arrays or `jsonb`; the substitutes are in §5.2. The SQL skills transfer directly.
- **Platform commitment.** The code is mostly standard (Hono, SQL, Web APIs), but D1 and R2 bindings are Cloudflare-specific. They're isolated in `api/db/` and `api/services/` (§9.2), so moving off later means replacing those modules only.

---

## 4. Architecture

```mermaid
flowchart LR
    subgraph Browser
        SPA["React SPA<br/>(React Router)"]
    end
    subgraph Cloudflare
        subgraph Worker["Worker"]
            Assets["Static assets<br/>(Vite build)"]
            API["Hono app<br/>/api/*, /media/*"]
        end
        D1[("D1<br/>(SQLite)")]
        R2[("R2<br/>(images)")]
        Turnstile["Turnstile"]
    end
    Resend["Resend<br/>(email)"]

    SPA -- "HTML/JS/CSS" --> Assets
    SPA -- "fetch JSON + session cookie" --> API
    SPA -- "img src=/media/..." --> API
    API -- "SQL (prepared statements)" --> D1
    API -- "get / put / delete" --> R2
    API -- "verify token" --> Turnstile
    API -- "new-message alert" --> Resend
```

**Request flow.** A single Worker handles every request on the domain:
- **`/api/*`** goes to the Hono app. It validates the request, runs prepared SQL statements against D1, and returns JSON.
- **`/media/*`** goes to the Hono app, which streams the image from R2. Responses carry long cache headers and use the Cache API, so repeat views come from Cloudflare's edge, not R2.
- **Everything else** is a static asset from the Vite build. Unknown paths fall back to `index.html`, and React Router renders the page.

The browser sends the session cookie automatically, because the site, API and images all share one origin. This avoids CORS entirely.

**Why this shape.**
- It keeps the existing React/Vite code.
- The backend is explicit, so there are real routes, middleware and SQL to write, which matches the proposal's learning goals.
- One deployable unit, one config file (`wrangler.jsonc`), one domain.

**The trade-off.** Pages render client-side, so link previews (Open Graph) for individual work pieces, and SEO, are weaker. The Worker can later inject per-page meta tags into `index.html` using `HTMLRewriter` (§13).

### 4.1 Configuration

```jsonc
// wrangler.jsonc (sketch)
{
    "name": "amari-portfolio",
    "main": "api/worker.ts",
    "compatibility_date": "2026-10-01",
    "assets": {
        "directory": "./dist/client",
        "not_found_handling": "single-page-application",
        "run_worker_first": ["/api/*", "/media/*"]
    },
    "d1_databases": [{ "binding": "DB", "database_name": "portfolio", "database_id": "<from wrangler d1 create>" }],
    "r2_buckets": [{ "binding": "IMAGES", "bucket_name": "portfolio-images" }]
}
```

Bindings arrive in handlers as `c.env.DB` and `c.env.IMAGES`, typed by `wrangler types`.

### 4.2 Local development
- **One dev server.** `pnpm dev` runs Vite with `@cloudflare/vite-plugin`, which runs the Worker inside the dev server. The frontend, API, D1 and R2 are all served from `localhost:8443`, with hot reload.
- **Local data.** D1 and R2 are simulated on disk under `.wrangler/`, which is gitignored. No Docker and no cloud account are needed to develop.
- **Setup.** `pnpm db:migrate:local` then `pnpm db:seed:local` set up the schema and load the current portfolio content. `pnpm user:create` adds a login account (§7.1).
- **Tests.** `pnpm test` runs Vitest once; `pnpm test:watch` reruns on save. Tests get their own empty D1 with the migrations applied, never the dev database.
- **Secrets.** Local secrets go in `.dev.vars`, which is gitignored. A committed `.dev.vars.example` documents every variable.

---

## 5. Data Model

D1 is SQLite. Conventions:
- IDs are `INTEGER PRIMARY KEY`, which SQLite auto-assigns.
- Timestamps are ISO-8601 `TEXT`, defaulting to `STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')`.
- Booleans are `integer` 0/1.
- Lists and objects are JSON `TEXT`, checked with `JSON_VALID`.
- Enums are `CHECK (... IN (...))` constraints.
- `PRAGMA foreign_keys` is on by default in D1.

### 5.1 Tables

Auth was built before the work tables, so migration numbers follow build order: `0001_auth.sql` exists and is applied, and `0002_work.sql` comes with milestones 1–2.

```sql
-- 0002_work.sql (milestone 1)
CREATE TABLE work_item (
    id          INTEGER PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    title       TEXT NOT NULL,
    category    TEXT NOT NULL CHECK (category IN ('programming', 'design', 'illustration', 'game')),
    purpose     TEXT NOT NULL CHECK (purpose IN ('personal', 'school', 'commission', 'professional', 'competition')),
    created_on  TEXT,                                        -- 'YYYY-MM-DD', when the work was made
    summary     TEXT NOT NULL DEFAULT '',                    -- hover card / card text
    body_md     TEXT NOT NULL DEFAULT '',                    -- full description + specs (Markdown)
    tools       TEXT NOT NULL DEFAULT '[]' CHECK (JSON_VALID(tools)),   -- JSON array of strings
    image_src   TEXT NOT NULL,                               -- '/assets/x.png' (repo) or '/media/<key>' (R2)
    image_alt   TEXT NOT NULL,
    links       TEXT NOT NULL DEFAULT '{}' CHECK (JSON_VALID(links)),   -- [{ type, url, label? }] in display order (0004_work_links_list.sql); type is github, website, devpost, instagram or other
    sort_order  INTEGER NOT NULL DEFAULT 0,
    published   INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
    created_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX work_item_listing ON work_item (category, published, sort_order);

-- 0001_auth.sql (milestone 4, built first)
CREATE TABLE user_account (
    id            INTEGER PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name  TEXT NOT NULL,               -- shown in the nav when logged in (R7)
    password_hash TEXT NOT NULL,               -- 'pbkdf2-sha256$<iterations>$<salt b64>$<hash b64>'
    created_at    TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE session (
    id_hash      TEXT PRIMARY KEY,             -- SHA-256 of the cookie token; raw token never stored
    user_id      INTEGER NOT NULL REFERENCES user_account(id) ON DELETE CASCADE,
    created_at   TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
    expires_at   TEXT NOT NULL,                -- server-side safety cap only; the cookie itself ends with the browser (§7.1)
    user_agent   TEXT
);
CREATE INDEX session_expiry ON session (expires_at);

CREATE TABLE rate_limit (
    key          TEXT PRIMARY KEY,             -- e.g. 'login:<ip_hash>', 'message:<ip_hash>'
    count        INTEGER NOT NULL,
    window_start TEXT NOT NULL
);

-- 0003_messages.sql (milestone 6)
CREATE TABLE message (
    id          INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    body        TEXT NOT NULL,
    read_at     TEXT,
    ip_hash     TEXT,                          -- for rate limiting / abuse review, not raw IP
    created_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX message_recent ON message (created_at DESC);
```

### 5.2 Notes
- **Categories.** The proposal lists *art, game, code*, while the site today uses *programming, design, illustration*. The check constraint keeps the current three and adds `game`. SQLite can't alter a check constraint in place, so adding a category later means a small table-rebuild migration. That's rare, and the decision is acceptable.
- **Images.** `image_src` is either a repo path (`/assets/...`) or an R2 path (`/media/<key>`).
  - **Milestones 1–4:** seeded work keeps its current images in `public/assets/`.
  - **Milestone 5:** admin uploads go to R2. Existing work images are copied into R2 by a one-off script, so every work image is managed the same way. After that, `public/assets/` keeps only site chrome: icons, backgrounds, the monogram and the portrait.
  - **R2 keys** look like `work/<slug>-<shortid>.<ext>`. Keys are never reused, so cached copies can't go stale.
- **Mapping today's data.** `src/data/work.ts` maps onto `work_item` as follows:
  - `description` → `summary`
  - `image` → `image_src` (prefixed with `/assets/`)
  - `alt` → `image_alt`
  - `tools` and `links` → JSON text
  - `purpose` and `created_on` get filled in during seeding. `created_on` may stay empty until known.

### 5.3 Migrations and seeding
- **Migrations:** files live in `migrations/` and are created with `wrangler d1 migrations create portfolio <name>`.
  - `pnpm db:migrate:local` runs `wrangler d1 migrations apply portfolio --local`.
  - `pnpm db:migrate:remote` runs the same with `--remote`.
  - Wrangler records applied files in its own `d1_migrations` table and applies each file atomically.
- **Seeding:** `pnpm db:seed:local` and `pnpm db:seed:remote` generate `seed/work.sql` from `seed/work.json`, then run it with `wrangler d1 execute`.
  - The JSON file is generated once from today's `work.ts`.
  - The seed is **idempotent**: `INSERT ... ON CONFLICT(slug) DO UPDATE`.
  - Once seeding works, `src/data/work.ts` is deleted, so the database is the only source of truth.
- **Reset:** `pnpm db:reset:local` deletes the local D1 state, then migrates and seeds. This is for development only.

### 5.4 Data access conventions
- **Prepared statements only:** `c.env.DB.prepare('SELECT ... WHERE slug = ?').bind(slug).first()`. Values are always bound, never concatenated into SQL; string-built SQL is banned in code review.
- **Atomic writes** use `db.batch([...])`. D1 doesn't support interactive `BEGIN` / `COMMIT`.
- **One module per table** under `api/db/` (`work.ts`, `messages.ts`, ...), each exporting typed functions that take the `D1Database`. Route handlers never write SQL directly.
- **Map rows to API types explicitly:** convert `snake_case` to `camelCase`, parse JSON columns, and turn 0/1 into booleans. Never return raw rows.

---

## 6. API Design

The API is REST over JSON under `/api`. Request bodies are validated with Zod (the auth routes check their two fields by hand for now; Zod arrives with the work routes), and errors use a consistent shape: `{ error: { code, message } }`. 🔒 marks routes that require a logged-in session.

| Method | Path | Purpose | Milestone |
|---|---|---|---|
| **Health** ||||
| GET | `/api/health` | Worker is up, and D1 answers `SELECT 1` | 1 |
| **Portfolio** ||||
| GET | `/api/work?category=` | Published items in one category, ordered by `sort_order` | 2 |
| GET | `/api/work/:slug` | One item | 2 |
| GET | `/api/admin/summary` 🔒 | Work counts per category, published and hidden (Dashboard) | 4 |
| GET | `/api/admin/work` 🔒 | All items, including unpublished (for Manage Work) | 5 |
| GET | `/api/admin/work/:id` 🔒 | One item, published or not (for the editor) | 5 |
| POST | `/api/admin/work` 🔒 | Create. The whole piece as JSON, checked field by field in `api/services/work-input.ts`; 409 if the slug is taken. Images are repo paths (`/assets/...`) until uploads exist | 5 |
| PATCH | `/api/admin/work/:id` 🔒 | Update. The editor sends the whole piece, so this replaces every editable field (also used for order and publish) | 5 |
| DELETE | `/api/admin/work/:id` 🔒 | Delete (and, once uploads exist, the item's R2 image) | 5 |

The write routes live under `/api/admin/` rather than `/api/work` so that one `requireUser` mount covers every logged-in route.
| **Media** ||||
| POST | `/api/uploads` 🔒 | `multipart/form-data` image → validated → stored in R2 → returns `{ src: '/media/<key>' }` | 5 |
| GET | `/media/:key+` | Stream an image from R2 (edge-cached, immutable) | 5 |
| **Auth** ||||
| POST | `/api/auth/login` | Email + password, which sets the session cookie and returns `{ user: { name, email } }`. Rate-limited. | 4 |
| POST | `/api/auth/logout` 🔒 | Deletes the session and clears the cookie. Until `requireUser` exists it also succeeds without a session, which is harmless. | 4 |
| GET | `/api/auth/me` | `{ user: { name, email } }`, or `{ user: null }` when logged out. The nav uses this to show the name (R7). | 4 |
| **Messages** ||||
| POST | `/api/messages` | Visitor form submission (Turnstile + honeypot + rate limit) | 6 |
| GET | `/api/messages` 🔒 | Inbox list | 6 |
| PATCH / DELETE | `/api/messages/:id` 🔒 | Mark read or unread, delete | 6 |

**Example response:** `GET /api/work?category=programming`

```json
{
    "items": [
        {
            "slug": "avision",
            "title": "AVision — Hacklanta '26, Social Good",
            "category": "programming",
            "purpose": "personal",
            "summary": "AVision lets anyone in Atlanta photograph an accessibility problem...",
            "tools": ["React 19", "Vite", "Tailwind", "Leaflet", "FastAPI", "Supabase", "Claude", "Auth0"],
            "image": { "src": "/assets/avision-program.png", "alt": "AVision interface" },
            "links": {}
        }
    ]
}
```

**Upload rules.** The upload endpoint enforces three things:
- **Allowed types:** `image/png`, `image/jpeg`, `image/webp` and `image/gif`. The file's magic bytes are checked, not just the header the browser claims. SVG is rejected, because SVG can carry script.
- **Size limit:** 15 MB per file. This is well under the Worker request-body limit.
- **Stored metadata:** the R2 object records `httpMetadata.contentType`, and `/media` serves that exact type with `X-Content-Type-Options: nosniff`.

**Caching.**
- Public `GET /api/*` routes send `Cache-Control: no-cache`, so browsers check with the server on every load. They first sent `public, max-age=60, stale-while-revalidate=600`, which kept deleted or edited pieces on the work pages for up to 11 minutes once editing moved onto the site.
- `/media/*` sends `public, max-age=31536000, immutable`. That's safe because keys are never reused (§5.2).
- Logged-in routes and `/api/auth/*` send `no-store`.

**Middleware chain (Hono).** Each request passes through these in order:
1. request ID and logging;
2. security headers;
3. session lookup;
4. `requireUser` on 🔒 routes;
5. Zod validation;
6. the handler;
7. the error handler.

---

## 7. Authentication & Security

### 7.1 Login and sessions (hand-rolled)
- **Accounts:** invite-only (§1.1). `pnpm user:create` prompts for a display name, an email and a password. It hashes the password with the same code the Worker uses and inserts the account with `wrangler d1 execute` (`--local` or `--remote`). There is no sign-up route.
- **Password hashing:** use **PBKDF2-SHA256 via WebCrypto** (`crypto.subtle.deriveBits`), which Workers support natively, with a 16-byte random salt.
  - Workers allow at most **100,000 iterations**, and the doc uses that maximum. That's below current OWASP guidance (600,000) for PBKDF2.
  - It's acceptable here because there are only a few invite-only accounts with long, unique passwords, login is rate-limited, and hashes never leave D1.
  - **Upgrade path:** argon2id via WebAssembly on the Workers Paid plan, which allows more CPU time per request. The hash string records the algorithm and parameters, so hashes can be upgraded on next login.
- **Session creation:** on login, generate a 32-byte random token (`crypto.getRandomValues`) and store **SHA-256(token)** in `session`. The token itself goes in the cookie, so a leaked database can't be used to hijack sessions.
- **Cookie (R8):** `session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/`.
  - The cookie deliberately has **no `Max-Age` and no `Expires`**, which makes it a browser-session cookie. The browser keeps it across reloads, new tabs and every page of the site, and deletes it when the browser closes. The next visit after that starts logged out.
  - **Caveat:** some browsers' "continue where you left off" startup setting restores session cookies after a restart. That's browser behaviour outside the site's control. For the demo, close the browser normally with that setting off.
- **Server-side expiry:** each session row has `expires_at` = login time + **7 days**. This only cleans up sessions on a machine that's never closed. It's long enough that it never interrupts normal use, so the user stays logged in until the browser closes or they log out. There's no idle timeout, because one would log users out while the browser is still open. Expired rows are pruned on login and by a daily **Cron Trigger**.
- **Logout:** the "log out" button in the footer calls `POST /api/auth/logout`. That deletes the session row and sends `Set-Cookie: session=; Max-Age=0` to clear the cookie, and the UI returns to the home page. Changing a password deletes all of that account's sessions.
- **Timing:** verify against a dummy hash when the email isn't found, and compare hashes in constant time. Return one generic error, "Invalid email or password".
- **Brute force:** at most 5 failed logins per IP hash per 15 minutes, using the `rate_limit` table. The visitor IP comes from the `CF-Connecting-IP` header.
  - The key is `login:` + SHA-256 of the IP. The limit is checked before the password, so a blocked attempt gets 429 with `Retry-After` even when the password is right.
  - Failures are counted with one atomic upsert (`INSERT ... ON CONFLICT DO UPDATE`), and a window older than 15 minutes restarts at 1. A successful login deletes the row.
  - Known limit: the check and the count are separate steps, so a burst of simultaneous requests can get slightly more than 5 tries.

### 7.2 CSRF
- `SameSite=Lax` already stops cross-site POSTs from carrying the cookie.
- **Defense in depth:** every state-changing request must send an `Origin` header matching the site's origin, and a `Content-Type` of `application/json` (or `multipart/form-data` for `/api/uploads` only). The middleware rejects anything else.
  - Implemented in `api/middleware/origin.ts` and mounted on `/api/*`: a wrong or missing `Origin` gets 403 `bad_origin`, and a non-JSON body gets 415. GET, HEAD and OPTIONS skip it.
  - Middleware only protects routes registered after it, so `app.use(...)` must stay above `app.route(...)` in `worker.ts`. A test covers this.

### 7.3 Untrusted content
- **Markdown** (work descriptions) is rendered with `react-markdown` + `rehype-sanitize`. Raw HTML is disabled, and outbound links get `rel="noopener noreferrer" target="_blank"`.
- **Message bodies** are shown as plain text only, never rendered as HTML.
- **Email alerts** escape every visitor-supplied field before building the message.
- **Uploads** must be raster images only, with the type checked from magic bytes (§6).

### 7.4 Configuration & headers
- **Secrets:** set with `wrangler secret put` (`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `IP_HASH_SALT`). Non-secret settings go in `wrangler.jsonc` `vars` (`ADMIN_ALERT_EMAIL`, `TURNSTILE_SITE_KEY`). Local values go in `.dev.vars`, which is gitignored. There are no secrets in the repo.
- **Headers:** the Worker sets these on every response, through Hono middleware for API and media routes and a `_headers` file for static assets:
  - `Content-Security-Policy`: self, plus the Turnstile host.
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `frame-ancestors 'none'`
- **Logging:** IPs are stored only as salted hashes.

---

## 8. Feature Designs

### 8.1 Complete Portfolio (first)
- **Public pages:** the current work pages, now loaded from `/api/work?category=` instead of `work.ts`. The visuals stay the same: project cards for programming, a gallery with hover cards for design and illustration. While data loads, the layout space is reserved, so the page doesn't jump. If the API fails, the page shows a small inline message and a retry button.
- **Detail page:** a new `/work/item/:slug` page shows the full Markdown description and specifications (the proposal's "Descriptions").
- **Before the admin UI exists** (milestones 1–4), adding a work piece takes three steps:
  1. commit the image to `public/assets/`;
  2. add an entry to `seed/work.json`;
  3. run `pnpm db:seed:remote`.
- **Posting from the site** (milestone 5, the CRUD requirement R6): `/admin/work/new` and `/admin/work/:id`.
  - **Image picker:** choose a file, see a preview, and it's uploaded to R2 via `/api/uploads` before the form is saved.
    - **Schedule fallback:** if R2 uploads aren't ready by the milestone 5 date, the picker temporarily lists images already in `public/assets/`. CRUD is fully demonstrable without uploads, and uploads replace the picker afterwards.
  - **Fields:** every field from the proposal:
    - **Category:** art, game or code, mapped onto the allowed values.
    - **Purpose:** school, commission, personal or professional.
    - **Date**
    - title, summary, description (Markdown with preview), tools (tag input), links and alt text (required)
  - **Publish toggle:** saves as a draft (`published = 0`) or publishes immediately.
  - **List page:** `/admin/work` lists every piece, including unpublished ones, with edit and delete buttons and a "new piece" button. Delete asks for confirmation, then removes the R2 object too. Drag-to-reorder (`sort_order`) is a stretch goal; until then, order is set by a number field in the editor.
  - **Live immediately:** a new piece appears on the public site at once, with no redeploy. The public cache is at most 60 s.

### 8.2 Messaging Inbox
1. A visitor fills in the contact form: name, email and message. The form also has a hidden honeypot field and a **Turnstile** widget.
2. `POST /api/messages` handles it on the server:
   - Validate with Zod (length limits, email format).
   - Reject if the honeypot is filled.
   - Verify the Turnstile token with Cloudflare's siteverify API.
   - Check the rate limit: 3 messages per IP hash per hour.
   - Insert into `message`.
   - Send a **Resend** email to me with the full details and `Reply-To` set to the visitor's address, so I can reply straight from my mail client.
3. The email is sent inside `c.executionCtx.waitUntil(...)`, so the visitor's response doesn't wait on the mail provider.
4. If the email fails, the message is still saved, the failure is logged, and the visitor still sees a success message. The inbox stays the source of truth.
5. The admin view at `/admin/messages` lists messages newest first, with unread first, and lets me mark them read or delete them.

*Alternative to Resend:* Cloudflare's `send_email` binding can deliver to my own verified address with no third-party account. However, it requires the domain to use Cloudflare Email Routing. That's worth revisiting once a custom domain exists (§10).

---

## 9. Frontend

### 9.1 Pages and routes (React Router, data mode)

Every page has its own URL, works with the back button, and can be bookmarked or opened directly.

| # | Path | Page | Access | Data | Milestone |
|---|---|---|---|---|---|
| 1 | `/` | **Home**: intro, about, showcase, stack (hidden until its icons are redone) | Public | static | exists |
| 2 | `/work/:category` | **Work**: Programming, Design or Illustration list | Public | `loader` → `/api/work?category=` | 2–3 |
| 3 | `/work/item/:slug` | **Work Detail**: full description and specs | Public | `loader` → `/api/work/:slug` | 3 |
| 4 | `/contact` | **Contact**: message form | Public | `action` → `/api/messages` | 6 (page exists from 3) |
| 5 | `/login` | **Log In** | Public, and redirects to the dashboard if already logged in | `action` → `/api/auth/login` | 4 |
| 6 | `/admin` | **Dashboard**: "Welcome back, *name*", with counts and links | 🔒 Logged in | `loader` → `/api/auth/me` + counts | 4 |
| 7 | `/admin/work` | **Manage Work**: list, edit, delete (CRUD) | 🔒 Logged in | `loader` → `/api/admin/work` | 5 |
| 8 | `/admin/work/new`, `/admin/work/:id` | **Work Editor**: create and update form | 🔒 Logged in | `loader` → `/api/admin/work/:id`; submit → `POST`/`PATCH /api/admin/work` | 5 |
| 9 | `/admin/messages` | **Inbox** | 🔒 Logged in | `loader` → `/api/messages` | 6 |

That's **9 pages: 5 public and 4 that require login** (R4, R5). Pages 1–3 and 5–8 alone already make 7, so the requirement is met even if the inbox slips.

- **Access control (R5):** all `/admin/*` routes share one parent route whose `loader` calls `/api/auth/me`. With no user, it redirects to `/login?next=<path>`, and logging in returns the user to the page they asked for. The API enforces the same rule independently: 🔒 endpoints return 401.
- **Name in the nav (R7):** the app loads `/api/auth/me` once at startup and keeps the result in a root-level context.
  - **Logged in:** the footer on every page shows **"hi, *name*"** (linking to `/admin`) and a **"log out"** button.
  - **Logged out:** the nav is exactly as it is today.

  This is a deliberate visual addition, styled with the existing nav tokens, and only logged-in users see it.
- **Contact page:** the "contact me" nav button goes to `/contact`. The footer keeps the email link and adds a link to the form.
- **Old links:** hash links such as `/#design` redirect to `/work/design`, via a tiny check of `location.hash` on load.
- **SPA fallback:** handled by Workers Static Assets (`not_found_handling: "single-page-application"`).
- **Code splitting:** the admin pages, including the Markdown preview, are lazy-loaded with `React.lazy`, so visitors never download admin code.

### 9.2 Structure

```
src/                     React app (unchanged location)
    main.tsx, router.tsx
    pages/                 Home, WorkCategory, WorkDetail, Contact, Login, admin/{Dashboard, ManageWork, WorkEditor, Inbox}
    components/            Nav, Footer (with user name + log out), Gallery, ProjectList, LinkIcons, MarkdownView, ImageUpload, ...
    lib/                   api client (typed fetch), auth.tsx (AuthProvider + useAuth hook), formatters
    styles/                split from index.css by component (cleanup Part 5)
shared/
    schemas.ts             Zod schemas + inferred types used by BOTH src/ and api/
api/
    worker.ts              Worker entry: exports the Hono app's fetch + scheduled (cron) handlers
    app.ts                 Hono app: middleware + route mounting
    routes/                health.ts, work.ts, uploads.ts, media.ts, auth.ts, messages.ts
    middleware/            session.ts, require-user.ts, origin.ts, headers.ts, errors.ts
    db/                    users.ts, sessions.ts, rate-limits.ts, work.ts, messages.ts   (D1-specific)
    services/              password.ts, session-token.ts, images.ts (R2), email.ts (Resend), turnstile.ts
migrations/              0001_auth.sql, 0002_work.sql, ... (wrangler d1 migrations)
seed/                    work.json (generated once from today's work.ts)
scripts/                 seed.ts, create-user.ts, copy-assets-to-r2.ts
test/                    Vitest files (*.test.ts), apply-migrations.ts setup, env.d.ts; visual/ later
vitest.config.ts
wrangler.jsonc
.dev.vars.example
```

**Built so far:** `api/worker.ts` (the Hono app with the health route; `app.ts` isn't split out yet), `api/types.ts` (the shared `AppEnv` type), `routes/auth.ts`, `middleware/origin.ts`, `middleware/session.ts`, `middleware/require-user.ts`, `db/users.ts`, `db/sessions.ts`, `db/rate-limits.ts`, `services/password.ts`, `services/session-token.ts`, `src/router.tsx` (routes for `/`, `/work/:category` and `/login`; pages still live in `src/App.tsx`, not `pages/`), `src/lib/auth.tsx` and `scripts/create-user.ts`. The rate limiter lives in `db/rate-limits.ts` and is called from the login route, not from a separate middleware. The rest of the tree is planned.

`shared/schemas.ts` is the contract between frontend and backend. A field that changes there changes in both places, and the type checker catches anything that drifts.

---

## 10. Deployment & Environments

| Environment | Where | Data | How |
|---|---|---|---|
| Local | `pnpm dev` (Vite + Cloudflare plugin) | Local D1 + R2 under `.wrangler/` | n/a |
| Preview | Worker preview URL for each branch or PR | Separate `portfolio-preview` D1 database + `portfolio-images-preview` bucket (wrangler `env.preview`) | CI on push |
| Production | `amari-portfolio.<account>.workers.dev`, then a custom domain | `portfolio` D1 + `portfolio-images` R2 | CI on merge to `master` |

- **CI/CD:** a GitHub Actions workflow runs on merge to `master`:
  1. check out with **`lfs: true`**, because the PNGs and the font are in Git LFS;
  2. install dependencies;
  3. typecheck and run the tests;
  4. `pnpm build`;
  5. `wrangler d1 migrations apply portfolio --remote`;
  6. `wrangler deploy`.

  Deploying from Actions means LFS support doesn't depend on Cloudflare's own Git integration. The API token is stored as a GitHub secret.
- **Rollback:** `wrangler rollback` restores the previous Worker version. D1 **Time Travel** can restore the database to any minute in the last 30 days, so a bad migration or accidental delete is recoverable.
- **Backups:** besides Time Travel, a monthly `wrangler d1 export` to a private location. R2 objects are never overwritten (§5.2).
- **Custom domain:** buy or transfer through Cloudflare Registrar (at-cost) and attach it to the Worker. Add SPF/DKIM for the Resend sending domain.
- **Cost:** the free tiers for Workers, D1, R2 and Turnstile cover a personal portfolio comfortably, and R2 has no egress fees. Upgrade to **Workers Paid** only if CPU time becomes a limit, for example for argon2id (§7.1). Check current pricing before relying on these limits.

---

## 11. Testing Strategy

- **Unit (Vitest):** row-to-API mappers, slug generation, Zod schemas, password hashing and verification, session token handling, rate limiter, upload type sniffing.
- **Worker integration (`@cloudflare/vitest-plugin`):** tests run inside the real Workers runtime, with isolated local D1 and R2. `vitest.config.ts` reads `migrations/`, and `test/apply-migrations.ts` applies them in setup. Cover:
  - work listing and filtering;
  - 404s;
  - upload → `/media` round-trip;
  - auth (login, lockout, logout);
  - every 🔒 route returns 401 without a session;
  - message validation and spam rejection.
- **End-to-end (Playwright):** these flows double as the requirements demo script.
  - The work pages render items from the API (R1).
  - Visiting `/admin/work` while logged out redirects to `/login` (R5).
  - Log in → the footer shows "hi, *name*" on every page (R7).
  - Create a work piece with an image → it appears in the public gallery → edit its title → the change shows → delete it → it's gone (R6).
  - Reload and open a new tab → still logged in. Then simulate closing the browser: a new browser context that carries over only persistent cookies, which drops session cookies → logged out (R8).
  - Log out → `/admin` redirects to `/login` (R8).
  - A visitor sends a message → it appears in the inbox.
  - Visit all 9 routes directly by URL → each renders (R4).
- **Visual regression (Playwright):** the existing full-page screenshot diff (desktop 1440px and mobile 375px), now in the repo under `test/visual/`.
  - It proves the move from `work.ts` to D1 changes nothing visually: the seeded data must render identically to today's hardcoded data.
- **Written so far (20 tests):** `test/password.test.ts` and `test/session-token.test.ts` (unit), `test/health.test.ts`, and `test/auth.test.ts`. The auth tests cover login, the cookie flags (HttpOnly, Secure, SameSite=Lax, no Max-Age or Expires), case-insensitive email, identical errors for a wrong password and an unknown email, `/me`, logout invalidating the old cookie, the lockout and its reset, and the Origin and Content-Type checks. Each was confirmed to fail when the code it covers is broken.
- **CI:** GitHub Actions runs `typecheck`, `format --check`, Vitest and Playwright on every PR, then deploys a preview.

---

## 12. Milestones

The schedule runs backwards from the **2026-12-01** due date. It has a buffer before submission, which also covers the Thanksgiving week. Required milestones come first. Anything marked *stretch* can slip without affecting the grade.

| # | Milestone | Target | Done when | Requirements |
|---|---|---|---|---|
| 0 | **Frontend cleanup** | Nov 1 | Data layer simplified. The component split and CSS refactor are folded into milestone 3, where the routing work touches the same code. | n/a |
| 1 | **Worker + D1 skeleton** | Nov 5 | `wrangler.jsonc`, Cloudflare Vite plugin, Hono app with `/api/health`, `0002_work.sql`, `seed/work.json` generated from `work.ts`, local migrate + seed scripts | R1 |
| 2 | **Portfolio fetched from the API** | Nov 9 | `GET /api/work` + `/api/work/:slug`; work pages load from the API; `src/data/work.ts` deleted; visual regression pixel-identical | R1 |
| 3 | **Routing + first deploy** | Nov 13 | React Router with real paths for pages 1–5, `/#hash` redirects, Work Detail page, Contact page shell; live on `workers.dev` via GitHub Actions | R4 |
| 4 | **Accounts + sessions** | Nov 18 | `user_account` + `session`, `pnpm user:create`, Login page, browser-session cookie, logout, `requireUser`, Dashboard with name, footer shows "hi, *name*" + log out, rate-limited login, tests | R5, R7, R8 |
| 5 | **CRUD: post work from the site** | Nov 23 | Manage Work + Work Editor: create, read, update, delete; R2 uploads + `/media` (or the asset-picker fallback, §8.1); end-to-end CRUD test | R6 |
| 6 | **Messaging inbox** | Nov 27 | Contact form with Turnstile, Resend alert, Inbox page | R4 (9th page) |
| 7 | **Buffer + submission** | Nov 30 | Run the requirements checklist (§1.1) on the deployed site; fix gaps; demo account created for the instructor; submit | all |
| — | *Stretch:* polish | after Dec 1 | Custom domain, drag-to-reorder, OG meta injection, existing images copied to R2, CSP tuning | n/a |
| — | ~~Blog~~ | n/a | Cancelled (§15) | n/a |

**Progress (2026-12-03, R2 uploads):** image upload is built. The editor uploads a file to `POST /api/admin/uploads` (multipart; the Origin middleware allows multipart on that one path), which checks the magic bytes (PNG, JPEG, WebP, GIF; never SVG) and the 15 MB limit, then stores it in the `IMAGES` R2 bucket under `work/<name>-<12 hex>.<ext>` with its content type. `GET /media/<key>` serves it with `nosniff` and a one-year immutable cache. Deleting a piece, or replacing its image, deletes the old upload once no other piece uses it. Unused uploads are removed in two ways: the editor deletes an upload it replaced before saving (`DELETE /api/admin/uploads`), and a daily Cron Trigger (09:00 UTC, `api/services/cleanup.ts`) deletes any `work/` upload no piece uses once it's over a day old, plus expired sessions. The dashboard's "remove unused images" button runs the same cleanup on demand. Still open: copying the existing `/assets/` work images into R2.

**Progress (2026-12-04, links):** links are one ordered list per piece, `[{ type, url, label? }]`, in the `links` column. In the editor each link is a row with a type dropdown (GitHub, Website, Devpost, Instagram, Other), the URL, and for Other an optional name; the type picks the icon on the public card (`link-icon.svg` for Other). Migration `0004_work_links_list.sql` merged the old `{ github?, website?, devpost? }` object and the `extra_links` list (as Other, keeping their labels) into it and dropped `extra_links`.

**Progress (2026-12-03, editor fields):** tools are edited as tags (Enter or comma adds one, each has a remove button), and pieces can have up to 10 labelled additional links (`extra_links`, migration 0003), shown as text links on the public programming cards. Image upload is still planned (it will replace the image path field once R2 storage exists).

**Progress (2026-12-03, Manage Work):** milestone 5's CRUD is built and tested (R6): `/admin/work` lists every piece with edit and delete, and `/admin/work/new` and `/admin/work/:id` share one editor form. The API is `GET/POST /api/admin/work` and `GET/PATCH/DELETE /api/admin/work/:id`, with input validation (https-only links, site-only image paths, slug format, enums) and a 409 for a taken slug. Still open in milestone 5: image upload to R2 (the editor takes an `/assets/...` path for now) and drag-to-reorder.

**Progress (2026-12-03, later):** the Dashboard is built: `/admin` behind `requireUserLoader` (redirects to `/login?next=`), lazy-loaded from `src/pages/admin/`, with work counts from `GET /api/admin/summary` (tested, including the 401s). `/login` skips to the dashboard when already logged in, logging in defaults to `/admin`, and the footer greeting links there. Milestone 4 still needs the R8 browser-close Playwright test; Manage Work (milestone 5, R6) is next.

**Progress (2026-12-03):** milestones 1–2 are done for the existing content: `0002_work.sql`, `seed/work.json` and `pnpm db:seed:local`/`db:seed:remote`, `api/db/work.ts`, the public `GET /api/work?category=` and `GET /api/work/:slug` routes with tests, and the work pages loading through a React Router loader. `src/data/work.ts` is deleted. Still open there: `db:reset:local`, the `/work/item/:slug` detail page, and Zod/shared schemas (the `WorkItem` type is duplicated in `api/db/work.ts` and `src/lib/work.ts` for now). Milestone 4 has `requireUser` and React Router; the Dashboard is next.

**Progress (2026-11-13):** milestone 4 was started first and is mostly done: the tables, `pnpm user:create`, the login page wired to the API, the browser-session cookie, logout, "hi, *name*" and log out in the footer, the rate-limited login and its tests. Still open in milestone 4: `requireUser`, the Dashboard and the R8 browser-close Playwright test. Milestone 1 is partly done (`wrangler.jsonc`, the Cloudflare Vite plugin and the Hono app with `/api/health` exist; the work table, seed and seed scripts don't yet). Milestones 2–3 haven't started.

**Critical path:** milestones 1 → 2 → 4 → 5. These carry the database, login, name display, session and CRUD requirements. If time runs short, cut inbox scope first (Resend, then Turnstile), never these.

---

## 13. Future Work
- Per-page Open Graph tags for link previews: the Worker uses `HTMLRewriter` to inject meta tags into `index.html` for `/work/item/:slug`.
- Image optimization: serve responsive sizes and WebP/AVIF through Cloudflare Images transformations (`/cdn-cgi/image/...`). The largest asset today is ~7 MB.
- `slug_redirect` table so renamed work keeps its old URLs.
- View-count analytics (Workers Analytics Engine, or a D1 table).
- The personal blog (§15).

---

## 14. Open Questions
1. **Category taxonomy:** confirm the final list. The proposal names *art, game, code*; the site uses *programming, design, illustration*. The doc assumes the current three plus `game`. Changing it later needs a table-rebuild migration (§5.2).
2. **"Purpose" values:** are *personal, school, commission, professional* the right set? Each existing work piece needs one at seed time.
3. **Work dates:** do I know the creation dates for existing pieces, or should `created_on` stay empty for now?
4. ~~**Contact placement**~~ *Resolved 2026-10-29: a dedicated `/contact` page (it also counts toward the page requirement), linked from the nav and footer.*
5. ~~**The "blog" nav button**~~ *Resolved 2026-10-29: removed. The nav is now home / my work / contact me.*
6. **Domain:** which custom domain, and should it be registered through Cloudflare (simplest DNS, Email Routing and Worker binding)? This isn't needed for the final; `workers.dev` is enough.
7. **Ask the instructor:** does a TypeScript + React codebase satisfy "uses JavaScript" (it compiles to JavaScript), and do client-routed pages count as separate pages? Both are very likely fine. Confirming early removes the risk.
8. **Submission format:** does the instructor want a live URL, the repo, or both? Should a demo account (§1.1) be included in the submission notes?

---

## 15. Cancelled: Personal Blog

**Status:** cancelled on 2026-10-29. It's not part of this project's scope, but it may be added in the distant future. Nothing in the active design depends on it.

This section keeps the design that was planned, so reviving it is an additive change: new tables, new routes, new pages. It needs no rework of the portfolio or inbox.

**Proposal requirements** (slide 4):
- **Auth Control:** admin login required to create or edit posts. Reuses §7 as is.
- **Rich Posts:** native publishing with embedded images and outbound links.
- **Like Counter:** visitors can like a post once, tracked with a device cookie.

**Data model** (a future migration, `000N_blog.sql`):

```sql
CREATE TABLE post (
    id            INTEGER PRIMARY KEY,
    slug          TEXT NOT NULL UNIQUE,
    title         TEXT NOT NULL,
    excerpt       TEXT NOT NULL DEFAULT '',
    body_md       TEXT NOT NULL,
    cover_src     TEXT,
    status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    published_at  TEXT,
    like_count    INTEGER NOT NULL DEFAULT 0,  -- denormalized for fast reads
    created_at    TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at    TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX post_published ON post (status, published_at DESC);

CREATE TABLE post_like (
    post_id     INTEGER NOT NULL REFERENCES post(id) ON DELETE CASCADE,
    visitor_id  TEXT NOT NULL,                 -- UUID from the anonymous visitor cookie
    created_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (post_id, visitor_id)          -- enforces "like once" per device
);
```

**API:**

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/posts?cursor=` | Published posts, newest first, cursor-paginated |
| GET | `/api/posts/:slug` | One post, including `liked` for this visitor |
| POST | `/api/posts/:id/like` | Idempotent like, using the visitor cookie |
| GET | `/api/admin/posts` 🔒 | All posts, including drafts |
| POST / PATCH / DELETE | `/api/posts[/:id]` 🔒 | Create, edit, publish or delete |

**Design notes:**
- **Pages:** `/blog` (list) and `/blog/:slug` (post). Admin pages are `/admin/posts/new` and `/admin/posts/:id`: a Markdown textarea with a live preview, using the same sanitized renderer as work descriptions (§7.3). Posts start as drafts, and publishing sets `published_at`.
- **Images:** dragging or pasting an image into the editor uploads it via the existing `/api/uploads` (key `blog/...`) and inserts `![alt](/media/...)` at the cursor.
- **Likes:** add a visitor-cookie middleware that issues a random UUID `visitor_id` cookie if one is missing. The `(post_id, visitor_id)` key makes a repeat like a no-op, and the like runs as a single atomic `db.batch()`: `INSERT ... ON CONFLICT DO NOTHING`, then recount `like_count`. The UI updates immediately (an optimistic update).
  - This is honest-user protection, not fraud-proof: clearing cookies allows another like.
- **Nav:** a "blog" button pointing to `/blog`.
- **Tests:** like idempotency (Worker tests); end-to-end: admin publishes → visitor likes → refreshes → still liked.
- **Extras considered at the time:** RSS feed, moderated comments, post tags, and per-post Open Graph tags (via the same `HTMLRewriter` approach as work pages).

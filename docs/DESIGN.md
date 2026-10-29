# Interactive Portfolio: Design Document

**Author:** Amari Booth
**Status:** Draft
**Last updated:** 2026-10-29
**Related:** [Project proposal](./Web%20Programming%20Project%20Proposal.pdf) · [Design system](../DESIGN_SYSTEM.md)

---

## 1. Overview

This repo holds my personal portfolio site. Today it is a static, single-page React app: all content is hardcoded, and there is no backend. This document plans its growth into the **web-based interactive portfolio** described in my Web Programming project proposal. That means a full-stack application on **Cloudflare** with two features:

1. **Complete Portfolio:** all my creative and technical work, stored in a database and fetched by the site. New pieces are posted from an admin page on the site, image included, with no code change or redeploy.
2. **Messaging Inbox:** visitors can message me directly, I get an email alert, and I can read messages on the site when logged in.

The proposal's third feature, a **Personal Blog**, has been **cancelled** for this project. Its design is kept in §15 so it can be added in the distant future without starting over.

The **first priority** is moving the portfolio's work pieces into the database and having the site fetch them from an API (§12, milestones 1–2). Posting new work from the site follows once admin login exists (milestones 4–5).

### Goals
- Engineer a live full-stack system, practicing backend routing, database integration, authentication and deployment (from the proposal's "Practical Skill Mastery").
- Build a central, fully owned hub for my work and identity, with no third-party platform limits.
- Keep a modular architecture, so new features (new work categories, comments, analytics) slot in without rewrites.
- Preserve the current hand-drawn visual design exactly. Visual changes are deliberate and follow [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

### Non-goals (for this project)
- Multiple users or public accounts. There is exactly **one admin** (me), and visitors are anonymous.
- The personal blog (cancelled, §15).
- Comments, a newsletter or full-text search. These may come later (§13).
- A native mobile app. The site is responsive web only.

---

## 2. Current State

| Layer | Today |
|---|---|
| UI | React 19 single-page app, TypeScript 5.9 |
| Build / dev | Vite 8, pnpm 10, Node 22 (pinned in `.mise.toml`) |
| Styling | Tailwind CSS v4 + custom CSS using design tokens (`src/design-system.css`) |
| Routing | `#hash` view switching inside `App.tsx` (`#programming`, `#design`, `#illustration`) |
| Content | Hardcoded in `src/data/work.ts`; images in `public/assets/` (PNGs in Git LFS) |
| Fonts | Self-hosted *Just Me Again Down Here* (`public/fonts/`) |
| Backend / DB / Auth | None |
| Hosting | Not yet deployed |
| Tooling | oxfmt (format), `tsc --noEmit` (typecheck) |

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
| Admin auth | **Hand-rolled**: password hash (WebCrypto PBKDF2) + server-side sessions in an httpOnly cookie | Decided (hash choice recommended, §7.1) |
| Frontend routing | **React Router** (data mode) with real paths | Decided |
| Work descriptions | **Markdown** with live preview in the admin form, sanitized on render | Decided |
| Personal blog | Not built (design kept in §15) | Cancelled |
| Validation | **Zod** schemas shared by client and server | Recommended |
| Spam protection | **Cloudflare Turnstile** + honeypot field + rate limiting | Recommended |
| Email alerts | **Resend** (HTTP API, works from Workers) | Recommended |
| Local dev | **`@cloudflare/vite-plugin`**: Vite runs the Worker locally, with local D1 and R2 | Recommended |
| Testing | **Vitest** (`@cloudflare/vitest-pool-workers`) + **Playwright** (end-to-end + visual regression) | Recommended |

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

The browser sends the admin session cookie automatically, because the site, API and images all share one origin. This avoids CORS entirely.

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
- **Setup.** `pnpm db:migrate:local` then `pnpm db:seed:local` set up the schema and load the current portfolio content.
- **Secrets.** Local secrets go in `.dev.vars`, which is gitignored. A committed `.dev.vars.example` documents every variable.

---

## 5. Data Model

D1 is SQLite. Conventions:
- IDs are `integer primary key`, which SQLite auto-assigns.
- Timestamps are ISO-8601 `text`, defaulting to `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`.
- Booleans are `integer` 0/1.
- Lists and objects are JSON `text`, checked with `json_valid`.
- Enums are `check (... in (...))` constraints.
- `PRAGMA foreign_keys` is on by default in D1.

### 5.1 Tables

```sql
-- 0001_work.sql (milestone 1)
create table work_item (
  id          integer primary key,
  slug        text not null unique,
  title       text not null,
  category    text not null check (category in ('programming', 'design', 'illustration', 'game')),
  purpose     text not null check (purpose in ('personal', 'school', 'commission', 'professional')),
  created_on  text,                                        -- 'YYYY-MM-DD', when the work was made
  summary     text not null default '',                    -- hover card / card text
  body_md     text not null default '',                    -- full description + specs (Markdown)
  tools       text not null default '[]' check (json_valid(tools)),   -- JSON array of strings
  image_src   text not null,                               -- '/assets/x.png' (repo) or '/media/<key>' (R2)
  image_alt   text not null,
  links       text not null default '{}' check (json_valid(links)),   -- { github?, website?, devpost? }
  sort_order  integer not null default 0,
  published   integer not null default 1 check (published in (0, 1)),
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index work_item_listing on work_item (category, published, sort_order);

-- 0002_auth.sql (milestone 4)
create table admin_user (
  id            integer primary key,
  email         text not null unique,
  password_hash text not null,               -- 'pbkdf2-sha256$<iterations>$<salt b64>$<hash b64>'
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table session (
  id_hash     text primary key,              -- SHA-256 of the cookie token; raw token never stored
  user_id     integer not null references admin_user(id) on delete cascade,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at  text not null,
  user_agent  text
);
create index session_expiry on session (expires_at);

create table rate_limit (
  key          text primary key,             -- e.g. 'login:<ip_hash>', 'message:<ip_hash>'
  count        integer not null,
  window_start text not null
);

-- 0003_messages.sql (milestone 6)
create table message (
  id          integer primary key,
  name        text not null,
  email       text not null,
  body        text not null,
  read_at     text,
  ip_hash     text,                          -- for rate limiting / abuse review, not raw IP
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index message_recent on message (created_at desc);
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
  - The seed is **idempotent**: `insert ... on conflict(slug) do update`.
  - Once seeding works, `src/data/work.ts` is deleted, so the database is the only source of truth.
- **Reset:** `pnpm db:reset:local` deletes the local D1 state, then migrates and seeds. This is for development only.

### 5.4 Data access conventions
- **Prepared statements only:** `c.env.DB.prepare('select ... where slug = ?').bind(slug).first()`. Values are always bound, never concatenated into SQL; string-built SQL is banned in code review.
- **Atomic writes** use `db.batch([...])`. D1 doesn't support interactive `BEGIN` / `COMMIT`.
- **One module per table** under `api/db/` (`work.ts`, `messages.ts`, ...), each exporting typed functions that take the `D1Database`. Route handlers never write SQL directly.
- **Map rows to API types explicitly:** convert `snake_case` to `camelCase`, parse JSON columns, and turn 0/1 into booleans. Never return raw rows.

---

## 6. API Design

The API is REST over JSON under `/api`. Request bodies are validated with Zod, and errors use a consistent shape: `{ error: { code, message } }`. 🔒 marks routes that require an admin session.

| Method | Path | Purpose | Milestone |
|---|---|---|---|
| **Health** ||||
| GET | `/api/health` | Worker is up, and D1 answers `select 1` | 1 |
| **Portfolio** ||||
| GET | `/api/work?category=` | Published items in one category, ordered by `sort_order` | 2 |
| GET | `/api/work/:slug` | One item | 2 |
| POST | `/api/work` 🔒 | Create (JSON; the image is uploaded first via `/api/uploads`) | 5 |
| PATCH | `/api/work/:id` 🔒 | Update (also used for reorder and publish) | 5 |
| DELETE | `/api/work/:id` 🔒 | Delete, plus the item's R2 image | 5 |
| **Media** ||||
| POST | `/api/uploads` 🔒 | `multipart/form-data` image → validated → stored in R2 → returns `{ src: '/media/<key>' }` | 5 |
| GET | `/media/:key+` | Stream an image from R2 (edge-cached, immutable) | 5 |
| **Auth** ||||
| POST | `/api/auth/login` | Email + password, which sets the session cookie. Rate-limited. | 4 |
| POST | `/api/auth/logout` 🔒 | Deletes the session and clears the cookie | 4 |
| GET | `/api/auth/me` | `{ admin: true/false }` for the UI | 4 |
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
- Public `GET /api/*` routes send `Cache-Control: public, max-age=60, stale-while-revalidate=600`.
- `/media/*` sends `public, max-age=31536000, immutable`. That's safe because keys are never reused (§5.2).
- Admin routes send `no-store`.

**Middleware chain (Hono).** Each request passes through these in order:
1. request ID and logging;
2. security headers;
3. session lookup;
4. `requireAdmin` on 🔒 routes;
5. Zod validation;
6. the handler;
7. the error handler.

---

## 7. Authentication & Security

### 7.1 Admin login (hand-rolled)
- **Password hashing:** use **PBKDF2-SHA256 via WebCrypto** (`crypto.subtle.deriveBits`), which Workers support natively, with a 16-byte random salt.
  - Workers allow at most **100,000 iterations**, and the doc uses that maximum. That's below current OWASP guidance (600,000) for PBKDF2.
  - It's acceptable here because there is a single admin account, the password is long and unique, login is rate-limited, and hashes never leave D1.
  - **Upgrade path:** argon2id via WebAssembly on the Workers Paid plan, which allows more CPU time per request. The hash string records the algorithm and parameters, so hashes can be upgraded on next login.
- **Admin creation:** there's no sign-up route. `pnpm admin:create` prompts for an email and password locally, hashes the password with the same code, and inserts it with `wrangler d1 execute` (`--local` or `--remote`).
- **Session creation:** on login, generate a 32-byte random token (`crypto.getRandomValues`) and store **SHA-256(token)** in `session`. The token itself goes in the cookie, so a leaked database can't be used to hijack sessions.
- **Cookie:** `session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=30d`.
- **Expiry:** sessions slide, being extended when used after half their lifetime. Expired rows are pruned on login and by a daily **Cron Trigger** on the same Worker.
- **Logout** deletes the row. Changing the password deletes all sessions.
- **Timing:** verify against a dummy hash when the email isn't found, and compare hashes in constant time. Return one generic error, "Invalid email or password".
- **Brute force:** at most 5 failed logins per IP hash per 15 minutes, using the `rate_limit` table. The visitor IP comes from the `CF-Connecting-IP` header.

### 7.2 CSRF
- `SameSite=Lax` already stops cross-site POSTs from carrying the cookie.
- **Defense in depth:** every state-changing request must send an `Origin` header matching the site's origin, and a `Content-Type` of `application/json` (or `multipart/form-data` for `/api/uploads` only). The middleware rejects anything else.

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
- **Posting from the site** (milestone 5): `/admin/work/new` and `/admin/work/:id`.
  - **Image picker:** choose a file, see a preview, and it's uploaded to R2 via `/api/uploads` before the form is saved.
  - **Fields:** every field from the proposal:
    - **Category:** art, game or code, mapped onto the allowed values.
    - **Purpose:** school, commission, personal or professional.
    - **Date**
    - title, summary, description (Markdown with preview), tools (tag input), links and alt text (required)
  - **Publish toggle:** saves as a draft (`published = 0`) or publishes immediately.
  - **List page:** `/admin/work` has drag-to-reorder (`sort_order`), edit and delete. Deleting removes the R2 object too.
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

### 9.1 Routes (React Router, data mode)

| Path | Page | Data |
|---|---|---|
| `/` | Home | none (static), or featured work later |
| `/work/:category` | Programming / Design / Illustration list | `loader` → `/api/work?category=` |
| `/work/item/:slug` | Work detail | `loader` → `/api/work/:slug` |
| `/contact` (or the footer form) | Message form | `action` → `/api/messages` |
| `/admin/login` | Login | `action` → `/api/auth/login` |
| `/admin/*` | Dashboard: work, messages | the loader checks `/api/auth/me` and redirects to login if needed |

- **Old links:** hash links such as `/#design` redirect to `/work/design`, via a tiny check of `location.hash` on load.
- **SPA fallback:** handled by Workers Static Assets (`not_found_handling: "single-page-application"`).
- **Code splitting:** the admin pages, including the Markdown preview, are lazy-loaded with `React.lazy`, so visitors never download admin code.

### 9.2 Structure

```
src/                     React app (unchanged location)
  main.tsx, router.tsx
  pages/                 Home, WorkCategory, WorkDetail, Contact, admin/*
  components/            Nav, Footer, Gallery, ProjectList, LinkIcons, MarkdownView, ImageUpload, ...
  lib/                   api client (typed fetch), auth hooks, formatters
  styles/                split from index.css by component (cleanup Part 5)
shared/
  schemas.ts             Zod schemas + inferred types used by BOTH src/ and api/
api/
  worker.ts              Worker entry: exports the Hono app's fetch + scheduled (cron) handlers
  app.ts                 Hono app: middleware + route mounting
  routes/                health.ts, work.ts, uploads.ts, media.ts, auth.ts, messages.ts
  middleware/            session.ts, requireAdmin.ts, rateLimit.ts, origin.ts, headers.ts, errors.ts
  db/                    work.ts, sessions.ts, messages.ts                 (D1-specific)
  services/              images.ts (R2), email.ts (Resend), turnstile.ts, password.ts
migrations/              0001_work.sql, 0002_auth.sql, ... (wrangler d1 migrations)
seed/                    work.json (generated once from today's work.ts)
scripts/                 seed.ts, create-admin.ts, copy-assets-to-r2.ts
wrangler.jsonc
.dev.vars.example
```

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
- **Worker integration (`@cloudflare/vitest-pool-workers`):** tests run inside the real Workers runtime, with isolated local D1 and R2 for each test. Migrations are applied in setup. Cover:
  - work listing and filtering;
  - 404s;
  - upload → `/media` round-trip;
  - auth (login, lockout, logout);
  - every 🔒 route returns 401 without a session;
  - message validation and spam rejection.
- **End-to-end (Playwright):** the work pages render items from the API; admin logs in → posts a new work piece with an image → it appears in the public gallery; a visitor sends a message → it appears in the admin inbox.
- **Visual regression (Playwright):** the existing full-page screenshot diff (desktop 1440px and mobile 375px), now in the repo under `tests/visual/`.
  - It proves the move from `work.ts` to D1 changes nothing visually: the seeded data must render identically to today's hardcoded data.
- **CI:** GitHub Actions runs `typecheck`, `format --check`, Vitest and Playwright on every PR, then deploys a preview.

---

## 12. Milestones

| # | Milestone | Done when |
|---|---|---|
| 0 | **Frontend cleanup** (in progress) | Data layer, component split and CSS refactor done, with screenshots pixel-identical |
| 1 | **Worker + D1 skeleton** | `wrangler.jsonc`, Cloudflare Vite plugin, Hono app with `/api/health`, `0001_work.sql`, `seed/work.json` generated from `work.ts`, local migrate + seed scripts |
| 2 | **Portfolio fetched from the API** | `GET /api/work` + `/api/work/:slug`; work pages load from the API; `src/data/work.ts` deleted; visual regression pixel-identical; Worker tests in CI |
| 3 | **Routing + first deploy** | React Router with real paths, `/#hash` redirects, work detail pages; live on `workers.dev` via GitHub Actions |
| 4 | **Auth** | Admin created, login/logout/sessions, `requireAdmin`, rate-limited login, session-cleanup cron, tests |
| 5 | **Post work from the site** | R2 bucket, `/api/uploads` + `/media`, admin create/edit/delete/reorder; existing work images copied to R2 |
| 6 | **Messaging inbox** | Contact form with Turnstile, Resend alerts, admin inbox |
| 7 | **Polish** | Custom domain, security headers/CSP verified, OG meta injection, error pages |
| — | ~~Blog~~ | Cancelled (§15) |

Milestones 1–2 deliver the core requirement: **work pieces live in a database, and the site fetches them.** Milestone 5 delivers **posting new work from the site**.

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
4. **Contact placement:** a dedicated `/contact` page, or the form embedded in the footer on every page?
5. **The "blog" nav button:** it currently scrolls to the home showcase. With the blog cancelled, should it be removed or renamed (for example "showcase")? Either is a small visual change to make deliberately.
6. **Domain:** which custom domain, and should it be registered through Cloudflare (simplest DNS, Email Routing and Worker binding)?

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
create table post (
  id            integer primary key,
  slug          text not null unique,
  title         text not null,
  excerpt       text not null default '',
  body_md       text not null,
  cover_src     text,
  status        text not null default 'draft' check (status in ('draft', 'published')),
  published_at  text,
  like_count    integer not null default 0,  -- denormalized for fast reads
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index post_published on post (status, published_at desc);

create table post_like (
  post_id     integer not null references post(id) on delete cascade,
  visitor_id  text not null,                 -- UUID from the anonymous visitor cookie
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (post_id, visitor_id)          -- enforces "like once" per device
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
- **Likes:** add a visitor-cookie middleware that issues a random UUID `visitor_id` cookie if one is missing. The `(post_id, visitor_id)` key makes a repeat like a no-op, and the like runs as a single atomic `db.batch()`: `insert ... on conflict do nothing`, then recount `like_count`. The UI updates immediately (an optimistic update).
  - This is honest-user protection, not fraud-proof: clearing cookies allows another like.
- **Nav:** a "blog" button pointing to `/blog`.
- **Tests:** like idempotency (Worker tests); end-to-end: admin publishes → visitor likes → refreshes → still liked.
- **Extras considered at the time:** RSS feed, moderated comments, post tags, and per-post Open Graph tags (via the same `HTMLRewriter` approach as work pages).

-- Migration number: 0002 	 2026-12-03T00:00:00.000Z

-- One row per portfolio piece. Replaces the hardcoded src/data/work.ts (DESIGN 5.1)
CREATE TABLE work_item (
    id          INTEGER     PRIMARY KEY,
    slug        TEXT        NOT NULL UNIQUE,
    title       TEXT        NOT NULL,
    category    TEXT        NOT NULL CHECK (category IN ('programming', 'design', 'illustration', 'game')),
    purpose     TEXT        NOT NULL CHECK (purpose IN ('personal', 'school', 'commission', 'professional', 'competition')),
    created_on  TEXT,
    summary     TEXT        NOT NULL DEFAULT '',
    body_md     TEXT        NOT NULL DEFAULT '',
    tools       TEXT        NOT NULL DEFAULT '[]' CHECK (JSON_VALID(tools)),
    image_src   TEXT        NOT NULL,
    image_alt   TEXT        NOT NULL,
    links       TEXT        NOT NULL DEFAULT '{}' CHECK (JSON_VALID(links)),
    sort_order  INTEGER     NOT NULL DEFAULT 0,
    published   INTEGER     NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
    created_at  TEXT        NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at  TEXT        NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Serves the public listing: one category, published only, in display order
CREATE INDEX work_item_listing ON work_item (category, published, sort_order);

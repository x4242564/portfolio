-- Migration number: 0003 	 2026-12-03T00:00:00.000Z

-- Links beyond github, website and devpost, each with its own label: [{ "label": "Slides", "url": "https://..." }].
-- A new column instead of a change to 0002, which may already be applied in production
ALTER TABLE work_item ADD COLUMN extra_links TEXT NOT NULL DEFAULT '[]' CHECK (JSON_VALID(extra_links));

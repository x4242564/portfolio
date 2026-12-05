-- Migration number: 0004 	 2026-12-04T00:00:00.000Z

-- Links become one ordered list of { type, url, label? } in the links column, where type picks the
-- icon (github, website, devpost, instagram or other). The old { github?, website?, devpost? } object
-- and the extra_links list (which become type "other", keeping their label) are merged into it
UPDATE work_item SET links = (
    SELECT JSON_GROUP_ARRAY(JSON(link)) FROM (
        SELECT JSON_OBJECT('type', key, 'url', value) AS link
        FROM JSON_EACH(work_item.links)
        WHERE key IN ('github', 'website', 'devpost') AND type = 'text'
        UNION ALL
        SELECT JSON_OBJECT('type', 'other', 'url', JSON_EXTRACT(value, '$.url'), 'label', JSON_EXTRACT(value, '$.label')) AS link
        FROM JSON_EACH(work_item.extra_links)
    )
);

-- Everything it held now lives in links
ALTER TABLE work_item DROP COLUMN extra_links;

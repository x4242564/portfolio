@AGENTS.md

## Comments

- Always write comments in the house style: match the tone, density, and phrasing of existing comments in the surrounding code.
- Never use em-dashes (—) in comments. Use commas, colons, parentheses, or separate sentences instead.

## SQL

- Write SQL keywords, functions, and types in uppercase (`CREATE TABLE`, `NOT NULL`, `INTEGER`, `TEXT`, `STRFTIME`). Keep table, column, and index names in lowercase snake_case.
- This applies everywhere SQL appears: migrations, seed files, and query strings in `api/db/`.

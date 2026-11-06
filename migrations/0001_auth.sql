-- Migration number: 0001 	 2026-11-06T01:43:00.130Z

CREATE TABLE user_account (
id              INTEGER    PRIMARY KEY,
email           TEXT       NOT NULL UNIQUE COLLATE NOCASE,
display_name    TEXT       NOT NULL,
password_hash   TEXT       NOT NULL,
created_at      TEXT       NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE session (
id_hash        TEXT        PRIMARY KEY,
user_id        INTEGER     NOT NULL REFERENCES user_account(id) ON DELETE CASCADE,
created_at     TEXT        NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
expires_at     TEXT        NOT NULL,
user_agent     TEXT
);

CREATE INDEX session_expiry ON session (expires_at);

CREATE TABLE rate_limit (
key             TEXT        PRIMARY KEY,
count           INTEGER     NOT NULL,
window_start    TEXT        NOT NULL
);
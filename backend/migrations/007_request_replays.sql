-- 007_request_replays.sql
-- Persist opt-in request payloads for support / debugging.

CREATE TABLE IF NOT EXISTS request_replays (
    id VARCHAR(36) PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    route VARCHAR(255) NOT NULL DEFAULT '',
    method VARCHAR(16) NOT NULL DEFAULT 'POST',
    payload JSON,
    outcome VARCHAR(32) NOT NULL DEFAULT 'error',
    status_code INTEGER NOT NULL DEFAULT 500,
    error TEXT DEFAULT '',
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_request_replays_request_id ON request_replays (request_id);
CREATE INDEX IF NOT EXISTS ix_request_replays_outcome ON request_replays (outcome);
CREATE INDEX IF NOT EXISTS ix_request_replays_created_at ON request_replays (created_at DESC);

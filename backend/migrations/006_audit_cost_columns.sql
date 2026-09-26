-- 006_audit_cost_columns.sql
-- Adds per-request LLM cost accounting to audit_logs.

ALTER TABLE audit_logs ADD COLUMN prompt_tokens INTEGER NOT NULL DEFAULT 0;
ALTER TABLE audit_logs ADD COLUMN completion_tokens INTEGER NOT NULL DEFAULT 0;
ALTER TABLE audit_logs ADD COLUMN cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0.0;

CREATE INDEX IF NOT EXISTS ix_audit_logs_cost ON audit_logs (cost_usd);

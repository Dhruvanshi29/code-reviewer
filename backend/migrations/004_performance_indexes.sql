-- Performance indexes for high-cardinality lookup columns.
-- All CREATE INDEX statements use IF NOT EXISTS so the migration is idempotent.

CREATE INDEX IF NOT EXISTS idx_security_scan_results_repo_key
    ON security_scan_results (repository_key);
CREATE INDEX IF NOT EXISTS idx_security_scan_results_created_at
    ON security_scan_results (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_policy_results_repo_key
    ON policy_results (repository_key);
CREATE INDEX IF NOT EXISTS idx_policy_results_policy_name
    ON policy_results (policy_name);

CREATE INDEX IF NOT EXISTS idx_analysis_snapshots_repo_key
    ON analysis_snapshots (repository_key);
CREATE INDEX IF NOT EXISTS idx_analysis_snapshots_created_at
    ON analysis_snapshots (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_async_jobs_status
    ON async_jobs (status);
CREATE INDEX IF NOT EXISTS idx_async_jobs_type_status
    ON async_jobs (job_type, status);
CREATE INDEX IF NOT EXISTS idx_async_jobs_repo_key
    ON async_jobs (repository_key);
CREATE INDEX IF NOT EXISTS idx_async_jobs_created_at
    ON async_jobs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_workflow_runs_status
    ON workflow_runs (status);
CREATE INDEX IF NOT EXISTS idx_workflow_runs_type_repo
    ON workflow_runs (workflow_type, repository_key);
CREATE INDEX IF NOT EXISTS idx_workflow_runs_created_at
    ON workflow_runs (created_at DESC);

-- Bug Intelligence Engine Database Schema
-- Migration: 003_bug_intelligence_engine.sql

-- Repository Scans Table
CREATE TABLE IF NOT EXISTS repository_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_key VARCHAR(255) NOT NULL,
    scan_type VARCHAR(100) DEFAULT 'bug_intelligence',
    status VARCHAR(50) DEFAULT 'completed',
    result JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bug Reports Table
CREATE TABLE IF NOT EXISTS bug_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_key VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    issue_type VARCHAR(100) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    risk_score INTEGER NOT NULL,
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Risk Scores Table
CREATE TABLE IF NOT EXISTS risk_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_key VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    risk_score INTEGER NOT NULL,
    risk_level VARCHAR(50) NOT NULL,
    confidence INTEGER NOT NULL,
    metrics JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cross-File Findings Table
CREATE TABLE IF NOT EXISTS cross_file_findings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_key VARCHAR(255) NOT NULL,
    issue_id VARCHAR(100) NOT NULL,
    issue_type VARCHAR(100) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    files_involved JSONB DEFAULT '[]',
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Root Cause Reports Table
CREATE TABLE IF NOT EXISTS root_cause_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_key VARCHAR(255) NOT NULL,
    issue TEXT NOT NULL,
    root_cause TEXT NOT NULL,
    affected_files JSONB DEFAULT '[]',
    recommended_fix TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Health Reports Table
CREATE TABLE IF NOT EXISTS health_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_key VARCHAR(255) NOT NULL,
    scan_type VARCHAR(100) NOT NULL,
    scores JSONB DEFAULT '{}',
    overall_score FLOAT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_repository_scans_key ON repository_scans(repository_key);
CREATE INDEX IF NOT EXISTS idx_repository_scans_created ON repository_scans(created_at);
CREATE INDEX IF NOT EXISTS idx_bug_reports_key ON bug_reports(repository_key);
CREATE INDEX IF NOT EXISTS idx_bug_reports_severity ON bug_reports(severity);
CREATE INDEX IF NOT EXISTS idx_bug_reports_file ON bug_reports(file_name);
CREATE INDEX IF NOT EXISTS idx_risk_scores_key ON risk_scores(repository_key);
CREATE INDEX IF NOT EXISTS idx_risk_scores_file ON risk_scores(file_name);
CREATE INDEX IF NOT EXISTS idx_risk_scores_level ON risk_scores(risk_level);
CREATE INDEX IF NOT EXISTS idx_cross_file_key ON cross_file_findings(repository_key);
CREATE INDEX IF NOT EXISTS idx_cross_file_severity ON cross_file_findings(severity);
CREATE INDEX IF NOT EXISTS idx_root_cause_key ON root_cause_reports(repository_key);
CREATE INDEX IF NOT EXISTS idx_health_reports_key ON health_reports(repository_key);
CREATE INDEX IF NOT EXISTS idx_health_reports_type ON health_reports(scan_type);
CREATE INDEX IF NOT EXISTS idx_bug_reports_risk_score ON bug_reports(risk_score);
CREATE INDEX IF NOT EXISTS idx_risk_scores_risk_score ON risk_scores(risk_score);
CREATE INDEX IF NOT EXISTS idx_cross_file_issue_type ON cross_file_findings(issue_type);

-- Add comments for documentation
COMMENT ON TABLE repository_scans IS 'Stores all repository scan results for bug intelligence analysis';
COMMENT ON TABLE bug_reports IS 'Individual bug reports with risk scores and severity';
COMMENT ON TABLE risk_scores IS 'Detailed risk scores for each file with metrics';
COMMENT ON TABLE cross_file_findings IS 'Issues that span multiple files';
COMMENT ON TABLE root_cause_reports IS 'Root cause analysis for identified issues';
COMMENT ON TABLE health_reports IS 'Overall health scores for repositories';

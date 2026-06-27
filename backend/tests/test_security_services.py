from services.analysis_runtime import build_analysis_diff
from services.evidence_support import extract_evidence
from services.patch_verifier import parse_unified_diff, verify_patch_safety
from services.security_command_center import evaluate_policies, run_security_scan
from services.security_foundation import redact_sensitive_content
from platform_schemas import SecurityPolicy


def test_redaction_masks_secrets_and_pii():
    result = redact_sensitive_content("email=test@example.com\npassword='supersecret'")
    assert "[REDACTED_EMAIL]" in result.content
    assert "[REDACTED_GENERIC_SECRET]" in result.content
    assert result.redacted_pii == 1
    assert result.redacted_secrets == 1


def test_evidence_extraction_returns_file_context(sample_files):
    evidence = extract_evidence(
        sample_files,
        file_path="backend/app.py",
        needle="API_KEY",
        source="secret_exposure",
        extractor="unit-test",
    )
    assert evidence.file_path == "backend/app.py"
    assert evidence.line_start == 1
    assert "API_KEY" in evidence.snippet


def test_security_scan_produces_evidence_backed_findings(sample_files):
    response = run_security_scan(
        "repo-a",
        sample_files,
        ["secret", "dependency", "license", "iac", "container", "prompt_injection", "sbom"],
        changed_files=["backend/app.py"],
        cached=False,
        policies=[],
    )
    assert response.overview.total_findings >= 5
    assert all(finding.evidence for finding in response.findings)
    assert response.redaction_summary["redacted_secrets"] >= 1


def test_policy_evaluation_flags_blocked_findings(sample_files):
    response = run_security_scan(
        "repo-a",
        sample_files,
        ["secret", "dependency"],
        changed_files=[],
        cached=False,
        policies=[],
    )
    policies = [
        SecurityPolicy.model_validate(
            {
                "name": "No high severity",
                "rules": [{"rule_type": "max_severity", "value": "medium"}],
            }
        )
    ]
    results = evaluate_policies(response.findings, policies)
    assert results[0].passed is False
    assert results[0].violations


def test_incremental_diff_marks_changed_files(sample_files):
    previous = {"backend/app.py": "stale-hash"}
    diff = build_analysis_diff(sample_files, previous_hashes=previous)
    assert "backend/app.py" in diff.changed_files
    assert diff.snapshot_key


def test_patch_verifier_produces_per_file_risk_scores():
    patch = """diff --git a/backend/main.py b/backend/main.py
index 123..456 100644
--- a/backend/main.py
+++ b/backend/main.py
@@ -1,2 +1,5 @@
 import os
+def dangerous():
+    os.system('rm -rf /')
diff --git a/.github/workflows/deploy.yml b/.github/workflows/deploy.yml
index 111..222 100644
--- a/.github/workflows/deploy.yml
+++ b/.github/workflows/deploy.yml
@@ -1,1 +1,2 @@
+name: deploy
"""
    parsed = parse_unified_diff(patch)
    result = verify_patch_safety(patch)
    assert len(parsed) == 2
    assert result["file_risks"]
    assert any(file_risk["path"] == ".github/workflows/deploy.yml" for file_risk in result["file_risks"])
    assert any(file_risk["risk_level"] in {"high", "critical"} for file_risk in result["file_risks"])

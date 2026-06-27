from __future__ import annotations

import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from models import FileEntry
from platform_schemas import (
    CommonFinding,
    PolicyEvaluationResult,
    PolicyRule,
    PolicyViolation,
    SBOMExportResponse,
    SecurityOverview,
    SecurityPolicy,
    SecurityScanResponse,
)
from services.evidence_support import extract_evidence
from services.security_foundation import SECRET_PATTERNS, detect_prompt_injection, sanitize_files_for_llm


SEVERITY_ORDER = {"critical": 4, "high": 3, "medium": 2, "low": 1, "info": 0}
KNOWN_VULNERABLE_DEPENDENCIES = {
    "lodash": ("Prototype pollution risk in older lodash branches", "high"),
    "requests<2.32.0": ("Upgrade requests to a patched release line", "medium"),
    "pyyaml": ("Unsafe loader usage often pairs with older PyYAML usage", "medium"),
}
RISKY_LICENSES = {"AGPL-3.0": "high", "GPL-3.0": "medium"}


def _make_finding(
    *,
    finding_type: str,
    severity: str,
    title: str,
    summary: str,
    file_path: str,
    files: list[FileEntry],
    needle: str,
    reasoning: str,
    suggested_fix: str,
    tags: list[str],
    fallback_snippet: str = "",
) -> CommonFinding:
    evidence = extract_evidence(
        files,
        file_path=file_path,
        needle=needle,
        source=finding_type,
        extractor="regex-security-scanner",
        fallback_snippet=fallback_snippet,
    )
    return CommonFinding(
        id=str(uuid4()),
        type=finding_type,
        severity=severity,  # type: ignore[arg-type]
        title=title,
        summary=summary,
        file_path=file_path,
        line_start=evidence.line_start,
        line_end=evidence.line_end,
        snippet=evidence.snippet,
        confidence_score=round(max(evidence.relevance_score, 0.62), 2),
        reasoning=reasoning,
        suggested_fix=suggested_fix,
        tags=tags,
        evidence=[evidence],
    )


def scan_for_secrets(files: list[FileEntry]) -> list[CommonFinding]:
    findings: list[CommonFinding] = []
    for file in files:
        for pattern_name, pattern in SECRET_PATTERNS.items():
            match = pattern.search(file.content)
            if not match:
                continue
            findings.append(
                _make_finding(
                    finding_type="secret_exposure",
                    severity="critical" if pattern_name != "generic_secret" else "high",
                    title=f"Potential secret detected: {pattern_name}",
                    summary="A value matching a known secret pattern appears committed in repository content.",
                    file_path=file.name,
                    files=files,
                    needle=match.group(0),
                    reasoning="Static secret patterns matched literal content in a tracked file, which creates credential leakage risk.",
                    suggested_fix="Rotate the secret, remove it from source control, and load it from environment or a secret manager.",
                    tags=["security", "secret", pattern_name],
                    fallback_snippet=match.group(0),
                )
            )
    return findings


def scan_dependencies(files: list[FileEntry]) -> list[CommonFinding]:
    findings: list[CommonFinding] = []
    for file in files:
        lower_name = file.name.lower()
        if lower_name.endswith("requirements.txt"):
            for line in file.content.splitlines():
                stripped = line.strip()
                if not stripped or stripped.startswith("#"):
                    continue
                dep_name = stripped.split("==")[0]
                if dep_name.lower() == "pyyaml":
                    findings.append(
                        _make_finding(
                            finding_type="dependency_vulnerability",
                            severity="medium",
                            title="PyYAML dependency requires review",
                            summary="PyYAML appears in the dependency list and commonly introduces unsafe loader exposure when not upgraded carefully.",
                            file_path=file.name,
                            files=files,
                            needle=dep_name,
                            reasoning="The dependency list contains a package with a history of unsafe deserialization issues.",
                            suggested_fix="Pin PyYAML to a current safe version and verify all loaders use safe_load where possible.",
                            tags=["security", "dependency", dep_name.lower()],
                        )
                    )
        if lower_name.endswith("package.json"):
            try:
                payload = json.loads(file.content)
            except json.JSONDecodeError:
                continue
            dependencies = payload.get("dependencies", {})
            for dep_name in dependencies.keys():
                if dep_name == "lodash":
                    findings.append(
                        _make_finding(
                            finding_type="dependency_vulnerability",
                            severity="high",
                            title="Lodash dependency should be validated",
                            summary="Lodash is present and older branches have a long history of prototype pollution advisories.",
                            file_path=file.name,
                            files=files,
                            needle=dep_name,
                            reasoning="The current manifest references a dependency with several historically exploited vulnerable release lines.",
                            suggested_fix="Verify the resolved lodash version is patched and document the minimum safe version in the manifest or lockfile.",
                            tags=["security", "dependency", dep_name],
                        )
                    )
    return findings


def generate_sbom(files: list[FileEntry], repository_key: str) -> SBOMExportResponse:
    components: list[dict[str, Any]] = []
    for file in files:
        lower_name = file.name.lower()
        if lower_name.endswith("requirements.txt"):
            for line in file.content.splitlines():
                stripped = line.strip()
                if stripped and not stripped.startswith("#"):
                    name, _, version = stripped.partition("==")
                    components.append({"name": name, "version": version or "unknown", "source": file.name, "ecosystem": "pip"})
        elif lower_name.endswith("package.json"):
            try:
                payload = json.loads(file.content)
            except json.JSONDecodeError:
                continue
            for section in ("dependencies", "devDependencies"):
                for name, version in payload.get(section, {}).items():
                    components.append({"name": name, "version": version, "source": file.name, "ecosystem": "npm"})
    return SBOMExportResponse(repository_key=repository_key, generated_at=datetime.now(timezone.utc), components=components)


def detect_license_risks(files: list[FileEntry]) -> list[CommonFinding]:
    findings: list[CommonFinding] = []
    license_file = next((file for file in files if Path(file.name).name.lower().startswith("license")), None)
    if license_file is None:
        findings.append(
            _make_finding(
                finding_type="license_risk",
                severity="medium",
                title="Repository license file is missing",
                summary="No top-level license artifact was found, which makes downstream redistribution and compliance reviews harder.",
                file_path="LICENSE",
                files=files,
                needle="",
                reasoning="A repository-wide license declaration is missing from the provided file set.",
                suggested_fix="Add a top-level LICENSE file and align dependency usage with the chosen distribution policy.",
                tags=["compliance", "license"],
            )
        )
    for file in files:
        if file.name.lower().endswith("package.json"):
            try:
                payload = json.loads(file.content)
            except json.JSONDecodeError:
                continue
            license_name = payload.get("license")
            if license_name in RISKY_LICENSES:
                findings.append(
                    _make_finding(
                        finding_type="license_risk",
                        severity=RISKY_LICENSES[license_name],
                        title=f"Manifest declares {license_name}",
                        summary="The project manifest declares a reciprocal license that may create distribution or SaaS obligations.",
                        file_path=file.name,
                        files=files,
                        needle=license_name,
                        reasoning="Reciprocal licenses should be reviewed against commercial deployment expectations and third-party policy.",
                        suggested_fix="Review the declared license with legal/compliance owners and confirm it matches the intended delivery model.",
                        tags=["compliance", "license", license_name.lower()],
                    )
                )
    return findings


def scan_iac(files: list[FileEntry]) -> list[CommonFinding]:
    findings: list[CommonFinding] = []
    risky_patterns = [
        (re.compile(r"privileged\s*:\s*true", re.IGNORECASE), "high", "Privileged container in IaC"),
        (re.compile(r"0\.0\.0\.0/0"), "medium", "Open network range in IaC"),
        (re.compile(r"public\s*=\s*true", re.IGNORECASE), "medium", "Public infrastructure resource"),
    ]
    for file in files:
        if not any(file.name.lower().endswith(ext) for ext in (".tf", ".yaml", ".yml", ".json")):
            continue
        for pattern, severity, title in risky_patterns:
            match = pattern.search(file.content)
            if match:
                findings.append(
                    _make_finding(
                        finding_type="iac_security",
                        severity=severity,
                        title=title,
                        summary="Infrastructure configuration contains a pattern that increases exposure or privilege.",
                        file_path=file.name,
                        files=files,
                        needle=match.group(0),
                        reasoning="A static IaC rule matched content commonly associated with overexposed infrastructure.",
                        suggested_fix="Reduce privilege or scope, and document the exception if the exposure is intentional.",
                        tags=["security", "iac"],
                    )
                )
    return findings


def scan_container_security(files: list[FileEntry]) -> list[CommonFinding]:
    findings: list[CommonFinding] = []
    for file in files:
        if Path(file.name).name.lower() != "dockerfile":
            continue
        if "user " not in file.content.lower():
            findings.append(
                _make_finding(
                    finding_type="container_security",
                    severity="high",
                    title="Dockerfile runs as default root user",
                    summary="The container build does not switch to a non-root user, which widens runtime blast radius.",
                    file_path=file.name,
                    files=files,
                    needle="FROM",
                    reasoning="No USER instruction was found in the Dockerfile content.",
                    suggested_fix="Create a dedicated non-root user and switch to it before the runtime command.",
                    tags=["security", "container"],
                )
            )
        latest_match = re.search(r"FROM\s+\S+:latest", file.content, re.IGNORECASE)
        if latest_match:
            findings.append(
                _make_finding(
                    finding_type="container_security",
                    severity="medium",
                    title="Docker base image uses mutable latest tag",
                    summary="Using the latest tag weakens reproducibility and may silently introduce vulnerable base layers.",
                    file_path=file.name,
                    files=files,
                    needle=latest_match.group(0),
                    reasoning="Container builds should pin trusted image versions or digests for repeatable security posture.",
                    suggested_fix="Pin the base image to an explicit version or digest and refresh it through scheduled patch upgrades.",
                    tags=["security", "container", "supply-chain"],
                )
            )
    return findings


def scan_prompt_injection(files: list[FileEntry]) -> list[CommonFinding]:
    findings: list[CommonFinding] = []
    for file in files:
        if detect_prompt_injection(file.content):
            findings.append(
                _make_finding(
                    finding_type="prompt_injection",
                    severity="high",
                    title="Prompt injection pattern detected",
                    summary="Repository content contains text likely to influence or override downstream LLM instructions.",
                    file_path=file.name,
                    files=files,
                    needle="ignore previous instructions",
                    reasoning="Known prompt injection patterns were found in repository content that may be included in future model context.",
                    suggested_fix="Sanitize untrusted content before model calls and isolate instruction channels from repository text.",
                    tags=["security", "llm", "prompt-injection"],
                )
            )
    return findings


def evaluate_policies(findings: list[CommonFinding], policies: list[SecurityPolicy]) -> list[PolicyEvaluationResult]:
    results: list[PolicyEvaluationResult] = []
    severity_rank = {"info": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}
    for policy in policies:
        violations: list[PolicyViolation] = []
        for rule in policy.rules:
            if rule.rule_type == "max_severity":
                blocked = [f for f in findings if severity_rank[f.severity] > severity_rank.get(rule.value, 4)]
                if blocked:
                    violations.append(
                        PolicyViolation(
                            rule_type=rule.rule_type,
                            message=f"Found {len(blocked)} findings above allowed severity {rule.value}.",
                            finding_ids=[finding.id for finding in blocked],
                        )
                    )
            elif rule.rule_type == "blocked_tag":
                blocked = [f for f in findings if rule.value in f.tags]
                if blocked:
                    violations.append(
                        PolicyViolation(
                            rule_type=rule.rule_type,
                            message=f"Blocked tag '{rule.value}' appears in findings.",
                            finding_ids=[finding.id for finding in blocked],
                        )
                    )
            elif rule.rule_type == "required_scan":
                scan_present = any(f.type.startswith(rule.value) or f.type == rule.value for f in findings)
                if not scan_present:
                    violations.append(
                        PolicyViolation(
                            rule_type=rule.rule_type,
                            message=f"Required scan '{rule.value}' did not produce evidence or was not executed.",
                            finding_ids=[],
                        )
                    )
        results.append(
            PolicyEvaluationResult(
                id=str(uuid4()),
                policy_name=policy.name,
                passed=not violations,
                violations=violations,
                summary="Passed" if not violations else f"{len(violations)} policy rule(s) failed.",
            )
        )
    return results


def build_security_overview(
    findings: list[CommonFinding],
    *,
    scans_run: list[str],
    changed_files: list[str],
    cached: bool,
    policy_results: list[PolicyEvaluationResult],
) -> SecurityOverview:
    counts = Counter(finding.severity for finding in findings)
    return SecurityOverview(
        total_findings=len(findings),
        critical=counts.get("critical", 0),
        high=counts.get("high", 0),
        medium=counts.get("medium", 0),
        low=counts.get("low", 0),
        info=counts.get("info", 0),
        scans_run=scans_run,
        changed_files=changed_files,
        cached=cached,
        policy_failures=sum(1 for result in policy_results if not result.passed),
    )


def run_security_scan(
    repository_key: str,
    files: list[FileEntry],
    scan_types: list[str],
    changed_files: list[str],
    cached: bool,
    policies: list[SecurityPolicy],
) -> SecurityScanResponse:
    findings: list[CommonFinding] = []
    sbom = {}
    sanitized_files, redaction_summary = sanitize_files_for_llm(files)
    selected = set(scan_types)

    if "secret" in selected:
        findings.extend(scan_for_secrets(files))
    if "dependency" in selected:
        findings.extend(scan_dependencies(files))
    if "license" in selected:
        findings.extend(detect_license_risks(files))
    if "iac" in selected:
        findings.extend(scan_iac(files))
    if "container" in selected:
        findings.extend(scan_container_security(files))
    if "prompt_injection" in selected:
        findings.extend(scan_prompt_injection(sanitized_files))
    if "sbom" in selected:
        sbom_response = generate_sbom(files, repository_key)
        sbom = sbom_response.model_dump()

    policy_results = evaluate_policies(findings, policies)
    overview = build_security_overview(
        findings,
        scans_run=sorted(selected),
        changed_files=changed_files,
        cached=cached,
        policy_results=policy_results,
    )
    return SecurityScanResponse(
        scan_id=str(uuid4()),
        repository_key=repository_key,
        findings=findings,
        sbom=sbom,
        overview=overview,
        redaction_summary=redaction_summary,
        policy_results=policy_results,
    )

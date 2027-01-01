"""Rule-based review used when no AI model can be reached.

It only reports what a rule actually matched, so a review never turns into
invented findings. Results are labelled `engine: "static"`.
"""
from __future__ import annotations

import ast
import re
from typing import Any, Dict, List

from services.static_graph import parse_python

_ANY = ()
_PY = ("python",)
_JS = ("javascript", "typescript")

# (languages, pattern, category, severity, problem, suggestion)
_RULES = [
    (_ANY, r"(?i)\b(?:api[_-]?key|secret|passw(?:or)?d|token)\b\s*[:=]\s*['\"][^'\"\s]{6,}['\"]", "Security", "High",
     "A credential appears to be hard-coded.", "Load it from an environment variable or secret manager, and rotate it."),
    (_ANY, r"(?i)['\"]\s*(?:select|insert into|update|delete from)\b[^'\"\n]*['\"]\s*(?:\+|%\s*[\w(]|\.format\()", "Security", "High",
     "SQL is built by joining strings, which allows SQL injection.", "Use a parameterized query and pass values separately."),
    (_PY, r"(?i)\bf['\"]\s*(?:select|insert into|update|delete from)\b[^'\"\n]*\{", "Security", "High",
     "SQL is built with an f-string, which allows SQL injection.", "Use a parameterized query and pass values separately."),
    (_JS, r"(?i)`\s*(?:select|insert into|update|delete from)\b[^`]*\$\{", "Security", "High",
     "SQL is built with a template literal, which allows SQL injection.", "Use a parameterized query and pass values separately."),
    (_PY + _JS, r"(?<![\w.])eval\s*\(", "Security", "High",
     "eval() runs arbitrary code.", "Parse the input explicitly, for example with JSON or a lookup table."),
    (_PY, r"\bshell\s*=\s*True\b", "Security", "High",
     "shell=True can allow command injection.", "Pass the command as a list and leave shell off."),
    (_PY, r"\bpickle\.loads?\s*\(", "Security", "Medium",
     "Unpickling untrusted data can run arbitrary code.", "Use JSON, or only unpickle data you created."),
    (_PY, r"\bverify\s*=\s*False\b", "Security", "High",
     "TLS certificate checks are turned off.", "Remove verify=False, or point it at your CA bundle."),
    (_PY, r"\byaml\.load\s*\((?![^)\n]{0,300}Safe)", "Security", "Medium",
     "yaml.load can construct arbitrary objects.", "Use yaml.safe_load."),
    (_PY, r"^[ \t]*except\s*:", "Bugs", "Medium",
     "A bare except also hides KeyboardInterrupt and real bugs.", "Catch the specific exceptions you expect."),
    (_PY, r"[=!]=\s*None\b", "Style", "Low", "None is compared with == or !=.", "Use `is None` or `is not None`."),
    (_JS, r"\.innerHTML\s*=(?!=)", "Security", "High",
     "Assigning innerHTML can allow cross-site scripting.", "Use textContent, or sanitize the HTML first."),
    (_JS, r"\bdangerouslySetInnerHTML\b", "Security", "Medium",
     "Raw HTML is rendered in React.", "Sanitize it first, or render it as text."),
    (_JS, r"(?<![=!<>])[=!]=(?!=)\s*(?!null\b)", "Bugs", "Low",
     "Loose equality converts types before comparing.", "Use === or !==."),
    (_JS, r"^[ \t]*var\s", "Style", "Low", "var is function-scoped and easy to misuse.", "Use const or let."),
    (_JS, r"\bconsole\.log\s*\(", "Best Practices", "Low", "Leftover console.log call.", "Remove it or use a logger."),
    (("java",), r"\.printStackTrace\s*\(", "Best Practices", "Low",
     "printStackTrace writes to stderr and loses context.", "Log the exception with a logger."),
    (("java", "kotlin"), r"catch\s*\([^)]{0,300}\)\s*\{\s*\}", "Bugs", "Medium",
     "An exception is swallowed silently.", "Handle it, or log and rethrow."),
    (_ANY, r"\b(?:TODO|FIXME|HACK)\b", "Best Practices", "Low", "Unfinished work is marked here.", "Resolve it or track it as an issue."),
]
_COMPILED = [(langs, re.compile(pattern, re.MULTILINE), *rest) for langs, pattern, *rest in _RULES]
_COST = {"High": 2.5, "Medium": 1.25, "Low": 0.5}
_SCORE_KEYS = {"Bugs": "bugs", "Security": "security", "Performance": "performance",
               "Style": "style", "Best Practices": "best_practices"}
_MAX_PER_RULE = 5


def _python_ast_issues(code: str) -> List[Dict[str, Any]]:
    try:
        tree = parse_python(code)
    except (SyntaxError, ValueError, RecursionError, MemoryError) as exc:
        line = getattr(exc, "lineno", None) or 1
        reason = getattr(exc, "msg", None) or "invalid source"
        return [_issue(line, "Bugs", "High", f"This does not parse as Python: {reason}.", "Fix the syntax error first.")]
    issues = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            defaults = node.args.defaults + [d for d in node.args.kw_defaults if d]
            if any(isinstance(d, (ast.List, ast.Dict, ast.Set)) for d in defaults):
                issues.append(_issue(node.lineno, "Bugs", "Medium",
                                     f"`{node.name}` has a mutable default argument shared between calls.",
                                     "Default to None and create the value inside the function."))
            length = (node.end_lineno or node.lineno) - node.lineno + 1
            if length > 60:
                issues.append(_issue(node.lineno, "Best Practices", "Medium",
                                     f"`{node.name}` is {length} lines long.", "Split it into smaller functions."))
        elif (isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod))
              and isinstance(node.right, ast.Call) and getattr(node.right.func, "id", "") == "len"):
            issues.append(_issue(node.lineno, "Bugs", "Medium",
                                 "Dividing by len() fails when the collection is empty.",
                                 "Handle the empty case before dividing."))
    return issues


def _issue(line: int, category: str, severity: str, problem: str, suggestion: str) -> Dict[str, Any]:
    return {"line": max(1, line), "category": category, "severity": severity,
            "problem": problem, "suggestion": suggestion}


def static_review(code: str, language: str) -> Dict[str, Any]:
    lang = language.lower()
    issues = _python_ast_issues(code) if lang == "python" else []
    for langs, pattern, category, severity, problem, suggestion in _COMPILED:
        if langs and lang not in langs:
            continue
        for count, match in enumerate(pattern.finditer(code)):
            if count >= _MAX_PER_RULE:
                break
            start = match.start() + len(match.group()) - len(match.group().lstrip())
            issues.append(_issue(code.count("\n", 0, start) + 1, category, severity, problem, suggestion))
    issues.sort(key=lambda i: (("High", "Medium", "Low").index(i["severity"]), i["line"]))

    scores = {key: 10.0 for key in _SCORE_KEYS.values()}
    for issue in issues:
        key = _SCORE_KEYS[issue["category"]]
        scores[key] = max(0.0, scores[key] - _COST[issue["severity"]])
    found = f"{len(issues)} possible issue{'' if len(issues) == 1 else 's'} found" if issues else "No known patterns matched"
    return {
        "overall_score": round(sum(scores.values()) / len(scores), 1),
        "language": language,
        "summary": f"The AI model could not be reached, so only the built-in pattern checks ran. {found}. "
                   "These checks do not understand your code's logic, so run the review again later for a full result.",
        "scores": scores,
        "issues": issues,
        "engine": "static",
    }

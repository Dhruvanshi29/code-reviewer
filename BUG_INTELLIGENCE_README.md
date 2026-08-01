# AI Bug Intelligence Engine

A production-grade AI-powered bug intelligence system that analyzes entire repositories to identify high-risk areas, calculate risk scores, and provide actionable recommendations.

## Overview

The Bug Intelligence Engine extends the existing AI Engineering Copilot platform with comprehensive repository-wide analysis capabilities. It doesn't just detect bugs—it explains **why** they exist, estimates their **impact**, prioritizes them based on **business risk**, and provides **actionable fixes**.

## Core Features

### 1. Repository Scanner
- Recursively scans every folder, file, and module
- Extracts imports, function calls, API calls, database access
- Identifies environment variables and shared utilities
- Builds complete dependency maps

### 2. AI Bug Risk Engine
Calculates comprehensive risk scores (0-100) for every file based on:
- Cyclomatic Complexity
- File Size
- Number of Dependencies
- Incoming/Outgoing Imports
- Frequency of Changes
- Code Duplication
- Long Functions
- Deep Nesting
- TODO/FIXME comments
- Missing Exception Handling
- Missing Tests
- Hardcoded Secrets
- Unsafe SQL
- Memory Leaks
- Race Conditions

### 3. Root Cause Analysis
For every detected issue, provides:
- **WHAT**: The observed problem
- **WHY**: The underlying cause
- **WHERE**: Affected files and modules
- **HOW TO FIX**: Actionable recommendations

### 4. Cross File Bug Detection
Analyzes relationships across multiple files:
- Authentication inconsistencies
- Duplicate validation logic
- Circular imports
- Inconsistent naming
- Broken dependency flows
- Shared security vulnerabilities

### 5. Failure Propagation Analysis
Simulates failure scenarios:
- Identifies single points of failure
- Traces failure chains through dependencies
- Calculates business impact
- Estimates recovery time
- Provides mitigation strategies

### 6. AI Bug Explanation
When clicking a bug, displays:
- Problem description
- Root cause
- Business impact
- Affected modules
- Risk level
- Recommended fix
- Estimated fix difficulty
- Estimated development time
- Estimated testing time

### 7. Bug Heatmap
Visualizes repository risk across multiple dimensions:
- Security
- Complexity
- Bug Risk
- Maintainability
- Performance
- Testing

### 8. Repository Health Score
Generates comprehensive health metrics:
- Security Score (0-10)
- Performance Score (0-10)
- Complexity Score (0-10)
- Maintainability Score (0-10)
- Testing Score (0-10)
- Architecture Score (0-10)
- Overall Engineering Health (0-100)

### 9. AI Bug Chat
Ask questions about your repository:
- "Why is payment_service risky?"
- "Which file should I fix first?"
- "Which bug has the highest impact?"
- "Which module is hardest to maintain?"
- "Explain this security issue."
- "Which bug could affect production?"
- "Which files need immediate refactoring?"

### 10. Interactive Frontend
Modern dashboard with:
- Professional engineering UI
- Dark mode support
- Interactive charts
- Expandable issue cards
- Search and filters
- Repository comparison
- Responsive layout

## AI Agents

The engine runs multiple specialized LangGraph agents in parallel:

1. **Security Agent** - Finds vulnerabilities
2. **Performance Agent** - Finds bottlenecks
3. **Testing Agent** - Finds missing tests
4. **Complexity Agent** - Calculates complexity
5. **Bug Risk Agent** - Generates risk scores
6. **Root Cause Agent** - Explains why issues exist
7. **Impact Agent** - Estimates repository impact

Outputs are merged into a single Engineering Intelligence Report.

## Backend Services

### New Services Created

1. **bug_intelligence_engine.py**
   - Main analysis engine
   - Comprehensive repository analysis
   - Risk score calculation
   - Health score generation

2. **repository_scanner.py**
   - Recursive file scanning
   - Import/dependency extraction
   - API endpoint detection
   - Database access analysis

3. **failure_analysis.py**
   - Failure propagation analysis
   - Critical path identification
   - Business impact estimation
   - Mitigation recommendations

4. **cross_file_bug_engine.py**
   - Cross-file issue detection
   - Authentication inconsistency detection
   - Duplicate logic detection
   - Circular import detection

### Database Tables

| Table | Description |
|-------|-------------|
| `repository_scans` | Stores all scan results |
| `bug_reports` | Individual bug reports |
| `risk_scores` | Detailed risk metrics per file |
| `cross_file_findings` | Multi-file issues |
| `root_cause_reports` | Root cause analysis |
| `health_reports` | Overall health scores |

## API Endpoints

### Bug Intelligence
```
POST /repo/bug-intelligence
Request: { files: FileEntry[] }
Response: BugIntelligenceResponse
```

### Repository Scan
```
POST /repo/scan
Request: { files: FileEntry[] }
Response: RepositoryScanResponse
```

### Failure Propagation
```
POST /repo/failure-propagation
Request: { files: FileEntry[], traversal_data: object }
Response: FailurePropagationResponse
```

### Cross-File Bugs
```
POST /repo/cross-file-bugs
Request: { files: FileEntry[], traversal_data: object }
Response: CrossFileBugResponse
```

## Frontend Pages

### Bug Intelligence Dashboard
- **Overview Tab**: Overall risk score, health scores, critical files, recommendations
- **Risks Tab**: Detailed file risk analysis with metrics
- **Propagation Tab**: Failure chain visualization
- **Cross-File Tab**: Multi-file issue analysis

## Risk Score Calculation

Risk scores are calculated using a weighted formula:

```
Risk Score = (
  (Complexity × 0.25) +
  (File Size × 0.15) +
  (Dependencies × 0.15) +
  (Low Test Coverage × 0.20) +
  (Security Issues × 0.15) +
  (Code Duplication × 0.10)
)
```

### Risk Levels
- **Critical**: 80-100
- **High**: 60-79
- **Medium**: 40-59
- **Low**: 0-39

## Health Score Calculation

Health scores are calculated per dimension:

```
Health Score = 10 - (Risk Score / 10)
```

## Installation

1. Ensure backend is running:
```bash
cd backend
pip install -r requirements.txt
python main.py
```

2. Frontend will automatically connect to the backend API

3. Run database migrations:
```bash
psql -d your_database -f backend/migrations/003_bug_intelligence_engine.sql
```

## Usage

### From Frontend
1. Navigate to `/bug-intelligence`
2. Import or drag files into the workspace
3. Click "Analyze Repository"
4. View comprehensive risk analysis
5. Explore different tabs for detailed insights

### From API
```python
import requests

files = [
    {"name": "payment_service.py", "content": "..."},
    {"name": "auth_controller.py", "content": "..."}
]

response = requests.post(
    "http://localhost:8000/repo/bug-intelligence",
    json={"files": files}
)

print(response.json())
```

## Example Output

```json
{
  "repository_analysis": {
    "overall_risk_score": 72,
    "risk_level": "High",
    "files_analyzed": 15,
    "issues_found": 23,
    "critical_issues": 3,
    "high_risk_files": ["payment_service.py", "auth_controller.py"],
    "medium_risk_files": ["user_service.py"],
    "low_risk_files": ["utils.py", "constants.py"]
  },
  "file_risks": [
    {
      "file": "payment_service.py",
      "risk_score": 91,
      "risk_level": "Critical",
      "confidence": 94,
      "reasons": [
        "Large class with 450+ lines",
        "No unit tests (0% coverage)",
        "Hardcoded secrets detected"
      ],
      "metrics": {
        "cyclomatic_complexity": 45,
        "file_size_lines": 450,
        "dependencies_count": 18,
        "test_coverage": 0
      }
    }
  ],
  "health_scores": {
    "security_score": 4.5,
    "performance_score": 6.8,
    "complexity_score": 5.2,
    "maintainability_score": 4.8,
    "testing_score": 2.1,
    "architecture_score": 6.5,
    "overall_engineering_health": 5.2
  }
}
```

## Integration with Existing Platform

The Bug Intelligence Engine seamlessly integrates with existing features:
- Works with GitHub repository imports
- Uses existing Groq AI for analysis
- Stores results in PostgreSQL database
- Integrates with existing workflow engine
- Compatible with all existing file types

## Production Readiness

The engine is designed for production use with:
- Error handling and fallback mechanisms
- Rate limiting and request validation
- Secure credential management
- Comprehensive logging
- Health check endpoints
- Async job support
- Caching mechanisms

## Future Enhancements

- Real-time monitoring and alerting
- Historical trend analysis
- Team-level risk aggregation
- Custom risk weightings
- Automated remediation suggestions
- Integration with CI/CD pipelines
- Slack/Email notifications for critical issues

## License

MIT License - See LICENSE file for details

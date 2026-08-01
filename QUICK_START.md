# Quick Start Guide - AI Bug Intelligence Engine

## 30-Second Setup

### 1. Run Database Migration
```bash
psql -d your_database -f backend/migrations/003_bug_intelligence_engine.sql
```

### 2. Start Backend
```bash
cd backend
python main.py
```

### 3. Start Frontend
```bash
cd frontend
npm run dev
```

### 4. Access Dashboard
Open browser: `http://localhost:5173/bug-intelligence`

## What You'll See

1. **Overview Tab**: Overall risk score, health scores, critical files
2. **Risks Tab**: Detailed file risk analysis with metrics
3. **Propagation Tab**: Failure chain visualization
4. **Cross-File Tab**: Multi-file issue analysis

## Example Analysis

When you import files, you'll get:

```json
{
  "overall_risk_score": 72,
  "risk_level": "High",
  "health_scores": {
    "security_score": 4.5,
    "testing_score": 2.1,
    "overall_engineering_health": 5.2
  },
  "file_risks": [
    {
      "file": "payment_service.py",
      "risk_score": 91,
      "risk_level": "Critical"
    }
  ]
}
```

## API Quick Start

```python
import requests

files = [
    {"name": "payment_service.py", "content": "..."}
]

response = requests.post(
    "http://localhost:8000/repo/bug-intelligence",
    json={"files": files}
)

print(response.json())
```

## That's It!

The engine is now analyzing your repository and providing comprehensive bug intelligence.

## Need More Help?

- Full Documentation: `BUG_INTELLIGENCE_README.md`
- Implementation Details: `IMPLEMENTATION_PLAN.md`
- Summary: `IMPLEMENTATION_SUMMARY.md`

## Common Questions

**Q: How are risk scores calculated?**
A: Based on complexity, file size, dependencies, test coverage, security issues, and code duplication.

**Q: What's a good risk score?**
A: Below 40 is Low, 40-59 is Medium, 60-79 is High, 80-100 is Critical.

**Q: How often should I run analysis?**
A: After major code changes, before releases, and weekly for ongoing monitoring.

## Next Steps

1. Import your repository files
2. Review the risk analysis
3. Fix critical issues first
4. Set up regular scans
5. Monitor health scores over time

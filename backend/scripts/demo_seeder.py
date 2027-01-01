import os

import psycopg2
import json

conn_string = os.environ["DATABASE_URL"]

def seed_demo_data():
    try:
        conn = psycopg2.connect(conn_string)
        conn.autocommit = True
        cur = conn.cursor()

        print("Seeding Repository Intelligence...")
        cur.execute("""
            INSERT INTO repository_intelligence (project_type, frontend, backend, database_type, authentication, apis, dependencies, risk_areas)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id;
        """, (
            "E-Commerce Platform", "React", "FastAPI", "PostgreSQL", "JWT", 
            json.dumps(["Stripe API", "SendGrid API"]), 
            json.dumps(["react-router", "psycopg2", "langgraph"]), 
            json.dumps(["Hardcoded Secrets in payments.py", "No rate limiting on login"])
        ))

        print("Seeding Agent Findings...")
        findings = [
            ("Security Agent", "High", "SQL Injection vulnerability in search", "Use parameterized queries", "cursor.execute('SELECT * FROM items WHERE name = %s', (query,))"),
            ("Performance Agent", "Medium", "N+1 Query in order history", "Use eager loading", "query.options(joinedload(Order.items))"),
            ("Architecture Agent", "High", "Tight coupling between payments and user auth", "Extract PaymentService", "class PaymentService: ...")
        ]
        for f in findings:
            cur.execute("""
                INSERT INTO agent_findings (agent_name, severity, problem, recommendation, suggested_fix)
                VALUES (%s, %s, %s, %s, %s);
            """, f)

        print("Seeding Technical Debt Metrics...")
        cur.execute("""
            INSERT INTO technical_debt_metrics (maintainability_score, code_quality_score, complexity_score, testability_score, security_score, overall_health_score, top_issues)
            VALUES (%s, %s, %s, %s, %s, %s, %s);
        """, (7.5, 8.0, 6.5, 5.0, 7.0, 6.8, json.dumps(["Missing Unit Tests", "Duplicate Logic"])))

        print("Demo data seeded successfully!")
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error seeding demo data: {e}")

if __name__ == "__main__":
    seed_demo_data()

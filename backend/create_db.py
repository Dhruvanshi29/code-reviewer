import psycopg2
import urllib.parse

# Need to urlencode the password because it contains an '@'
password = urllib.parse.quote_plus('Dhruvanshi@1234')
conn_string = f"postgresql://postgres:{password}@db.wccinnggmsefvwiwqgdi.supabase.co:5432/postgres"

def setup_db():
    try:
        conn = psycopg2.connect(conn_string)
        conn.autocommit = True
        cur = conn.cursor()

        # Create reviews table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS reviews (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID,
                language TEXT NOT NULL,
                score NUMERIC NOT NULL,
                summary TEXT,
                code TEXT NOT NULL,
                review_data JSONB NOT NULL,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)
        cur.execute("ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;")
        cur.execute("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_policies
                       WHERE schemaname = 'public'
                      AND tablename = 'reviews'
                      AND policyname = 'Users can read their own reviews'
                ) THEN
                    CREATE POLICY "Users can read their own reviews"
                    ON reviews
                    FOR SELECT
                    USING (auth.uid() = user_id);
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_policies
                    WHERE schemaname = 'public'
                      AND tablename = 'reviews'
                      AND policyname = 'Users can insert their own reviews'
                ) THEN
                    CREATE POLICY "Users can insert their own reviews"
                    ON reviews
                    FOR INSERT
                    WITH CHECK (auth.uid() = user_id);
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_policies
                    WHERE schemaname = 'public'
                      AND tablename = 'reviews'
                      AND policyname = 'Users can delete their own reviews'
                ) THEN
                    CREATE POLICY "Users can delete their own reviews"
                    ON reviews
                    FOR DELETE
                    USING (auth.uid() = user_id);
                END IF;
            END
            $$;
        """)
        
        cur.execute("""
            CREATE TABLE IF NOT EXISTS repository_intelligence (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                project_type TEXT,
                frontend TEXT,
                backend TEXT,
                database_type TEXT,
                authentication TEXT,
                apis JSONB,
                dependencies JSONB,
                risk_areas JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS agent_findings (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                agent_name TEXT,
                severity TEXT,
                problem TEXT,
                recommendation TEXT,
                suggested_fix TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS technical_debt_metrics (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                maintainability_score NUMERIC,
                code_quality_score NUMERIC,
                complexity_score NUMERIC,
                testability_score NUMERIC,
                security_score NUMERIC,
                overall_health_score NUMERIC,
                top_issues JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS repository_traversals (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                repository_url TEXT,
                repository_structure JSONB,
                folders JSONB,
                files JSONB,
                imports JSONB,
                dependencies JSONB,
                relationships JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS cross_file_findings (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                issue_type TEXT,
                severity TEXT,
                problem TEXT,
                files_involved JSONB,
                recommended_fixes JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS dead_code_metrics (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                file_name TEXT,
                entity_type TEXT,
                entity_name TEXT,
                confidence NUMERIC,
                reason TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS impact_simulations (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                target_file TEXT,
                affected_files JSONB,
                affected_endpoints JSONB,
                affected_workflows JSONB,
                blast_radius TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS repository_health_history (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                security_score NUMERIC,
                architecture_score NUMERIC,
                performance_score NUMERIC,
                maintainability_score NUMERIC,
                complexity_score NUMERIC,
                dependency_risk_score NUMERIC,
                technical_debt_score NUMERIC,
                engineering_health_score NUMERIC,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS repository_scans (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                repository_url TEXT,
                security_score NUMERIC,
                architecture_score NUMERIC,
                technical_debt_score NUMERIC,
                complexity_score NUMERIC,
                maintainability_score NUMERIC,
                risk_score NUMERIC,
                findings JSONB,
                recommendations JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS scan_history (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                repository_url TEXT,
                scan_id UUID,
                previous_scan_id UUID,
                score_changes JSONB,
                files_improved JSONB,
                files_degraded JSONB,
                risk_changes JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS repository_metrics (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                repository_url TEXT,
                complexity_trend JSONB,
                dependency_count INTEGER,
                change_frequency JSONB,
                test_coverage NUMERIC,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        """)
        # We don't enforce foreign key to auth.users immediately if we want flexibility, 
        # but in Supabase, user_id from auth.users is best practice.
        # Let's add RLS policies if we want, or just keep it simple.

        print("Database tables created successfully!")
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    setup_db()

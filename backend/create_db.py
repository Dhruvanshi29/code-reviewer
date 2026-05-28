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

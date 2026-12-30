# CodeSpectra AI

AI code review for a file, a zip or a whole GitHub repository. It scores the code, lists issues with line numbers, writes fixes you can accept or discard, and answers questions about the code.

- **App:** https://code-reviewer-iota-neon.vercel.app
- **API:** https://code-reviewer-h1tn.onrender.com (sleeps when idle, so the first request can take about a minute)

## Run it locally

Backend (Python 3.11 or newer):

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env      # add NVIDIA_API_KEY or GROQ_API_KEY
uvicorn main:app --reload --port 8000
```

Frontend (Node 20 or newer):

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Without an AI key, reviews use built-in static checks and say so. The other AI pages need a key.

## Tests

```bash
cd backend && pytest tests
cd frontend && npm run lint && npm run build
```

## Deployment

| Part | Host | How |
| --- | --- | --- |
| `frontend/` | Vercel | Deploys from `main`. Set `VITE_API_URL` to the backend URL. |
| `backend/` | Render | Uses `backend/render.yaml`. Set the variables below in the Render dashboard. |

| Render variable | Value |
| --- | --- |
| `NVIDIA_API_KEY` or `GROQ_API_KEY` | One working key. If both are set, the second takes over when the first fails. |
| `CORS_ORIGINS` | The frontend URL |
| `DATABASE_URL` | Postgres URL. If missing or unreachable, the app uses temporary storage that is cleared on each restart. |
| `USE_MOCK` | `false`. `true` returns sample data instead of real results. |

All settings are described in [backend/.env.example](backend/.env.example).

To check a deployment, open `/health` (is it up?) and `/health/deep` (are the database and AI ready?).

## Known limits

- Repository Timeline, Trend Analysis and Team Aggregation run on sample data and are labelled that way.
- Sign-in is hidden until `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set in Vercel.

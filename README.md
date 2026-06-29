# Signal — Burnout Prediction App 📡

> Reads your patterns and warns you **before** the crash, not after.

Signal tracks sleep, screen time, work output, takeout orders, mood, and social interactions across 14 days. A weighted multi-signal engine detects pre-burnout trends and gives you a 0–100 risk score that updates every time you log.

---

## How it works

The burnout engine uses 6 signals, each with different weights based on research:

| Signal | Weight | Why |
|--------|--------|-----|
| Sleep | 28% | Sleep changes precede burnout by 5–7 days |
| Work output | 20% | Declining output = tank draining |
| Screen time | 18% | Compensatory scrolling / doom-spiraling |
| Mood | 15% | Self-reported trajectory over time |
| Takeout ordering | 12% | Proxy for "too depleted to cook" |
| Social withdrawal | 7% | Late-stage but important warning |

The model uses **trend analysis** not point-in-time snapshots — a worsening trajectory over 3 days scores worse than a stable low number. Three or more signals simultaneously elevated triggers a convergence multiplier.

Risk levels: 🟢 Low (0–29) · 🟡 Moderate (30–54) · 🟠 Elevated (55–74) · 🔴 Critical (75–100)

---

## Stack

```
frontend/   React 18 + Vite + React Router (mobile-first)
backend/    Node.js + Express + better-sqlite3
            ↳ SQLite file — no external database needed
```

---

## Local development setup

### 1. Clone and install

```bash
git clone <your-repo>
cd burnout-app

# Backend
cd backend
cp .env.example .env
npm install

# Frontend (new terminal)
cd ../frontend
npm install
```

### 2. Start both servers

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev   # starts on http://localhost:3001
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev   # starts on http://localhost:5173
```

Open http://localhost:5173 on your phone (use your local IP, e.g. http://192.168.x.x:5173) or in browser.

> The Vite dev server proxies `/api` calls to the backend — no CORS config needed.

### 3. Add to home screen (mobile)

- **iOS:** Safari → Share → Add to Home Screen
- **Android:** Chrome → ⋮ menu → Add to Home Screen

---

## Production deployment

### Option A: Docker (self-hosted, easiest)

Requirements: a VPS with Docker (DigitalOcean Droplet $6/mo, Hetzner CX11 €4/mo, etc.)

```bash
# On your VPS
git clone <your-repo> && cd burnout-app
docker compose up -d

# App runs at http://your-server-ip:80
```

That's it. SQLite data persists in a Docker volume.

**To add HTTPS** (recommended for mobile):
```bash
# Install Caddy (auto-manages Let's Encrypt certs)
apt install caddy

# /etc/caddy/Caddyfile:
yourdomain.com {
    reverse_proxy localhost:80
}

systemctl reload caddy
```

### Option B: Render.com (free tier, zero-ops)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → New → Blueprint
3. Connect your repo → Render reads `render.yaml` and sets everything up
4. Add your domain in the Render dashboard

Free tier note: the backend spins down after 15 min inactivity (cold start ~30s). Upgrade to $7/mo to keep it always-on.

### Option C: Railway.app (~$5/mo, simplest)

```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

Railway auto-detects Node.js, sets `PORT`, and gives you a URL instantly.

### Option D: Fly.io (free allowance)

```bash
# Install flyctl, then:
cd backend && fly launch
cd ../frontend && fly launch
```

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3001 | API server port |
| `FRONTEND_URL` | http://localhost:5173 | Allowed CORS origin |
| `DB_PATH` | ./data/burnout.db | SQLite file location |
| `NODE_ENV` | development | Set to `production` when deployed |

---

## API reference

```
POST /api/users                   Create user
GET  /api/users/:id               Get user

POST /api/logs/:userId            Save/update daily log
GET  /api/logs/:userId?days=14    Get recent logs
GET  /api/logs/:userId/:date      Get specific day's log

GET  /api/score/:userId           Get current burnout score
GET  /api/score/:userId/history   Get score history (30 days)
GET  /api/insights/:userId        Get pattern insights
```

### Log payload

```json
{
  "log_date": "2024-03-15",
  "sleep_hours": 6.5,
  "sleep_quality": 3,
  "screen_time_hours": 5.0,
  "work_output_score": 4,
  "takeout_ordered": true,
  "social_interactions": 1,
  "exercise_minutes": 0,
  "mood_score": 4,
  "notes": "Really struggled to focus today"
}
```

---

## Extending Signal

### Add a new signal (e.g. caffeine intake)

1. Add column to `daily_logs` in `backend/models/db.js`
2. Add it to the `WEIGHTS` and `OPTIMAL` objects in `burnoutEngine.js`
3. Add the scoring logic in `analyzeLogs()`
4. Add a slider in `frontend/src/pages/LogDay.jsx`

### Connect real data sources (future)

- **Sleep**: Apple Health / Google Fit via HealthKit API or Google Fit REST
- **Screen time**: iOS Screen Time API (requires native app wrapper like Capacitor)
- **Work output**: GitHub commits, Linear issues closed, Notion pages edited
- **Takeout**: Uber Eats / DoorDash email parsing

### Make it a native app

Wrap with [Capacitor](https://capacitorjs.com/):
```bash
npm install @capacitor/core @capacitor/cli
npx cap init
npx cap add ios  # or android
npx cap open ios
```

---

## Data & privacy

- All data stored in a local SQLite file — nothing goes to third parties
- User IDs are UUIDs stored in `localStorage`
- No analytics, no tracking, no cloud sync by default
- Back up `burnout.db` to keep your history

---

## Project structure

```
burnout-app/
├── backend/
│   ├── models/db.js          # SQLite schema + connection
│   ├── services/
│   │   └── burnoutEngine.js  # Prediction algorithm
│   ├── routes/api.js         # All API endpoints
│   ├── server.js             # Express entry point
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx # Main score view
│   │   │   ├── LogDay.jsx    # Daily input form
│   │   │   ├── Insights.jsx  # Pattern analysis
│   │   │   ├── History.jsx   # Log history
│   │   │   └── Onboarding.jsx
│   │   ├── components/
│   │   │   ├── Nav.jsx
│   │   │   ├── ScoreGauge.jsx
│   │   │   └── SignalBars.jsx
│   │   ├── utils/api.js      # API client
│   │   └── index.css         # Design system
│   └── nginx.conf
├── docker-compose.yml
├── render.yaml
└── README.md
```

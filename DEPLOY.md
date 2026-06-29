# Signal — Deployment Guide

## Quickstart: Railway (recommended, ~5 min)

Railway gives you persistent disk (critical for SQLite), automatic deploys on push, and a free starter plan.

### Step 1 — Push to GitHub

```bash
cd burnout-app
git init
git add .
git commit -m "initial"
gh repo create signal-burnout --private --push
# or: git remote add origin https://github.com/YOU/signal-burnout && git push -u origin main
```

### Step 2 — Create Railway project

1. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub repo
2. Select your `signal-burnout` repo
3. Railway auto-detects `railway.toml` and creates two services: `burnout-api` and `burnout-frontend`

### Step 3 — Set environment variables

In Railway → `burnout-api` service → Variables tab, add:

```
NODE_ENV=production
DB_PATH=/data/burnout.db
TZ=America/Los_Angeles           ← set to your timezone

# Generate VAPID keys (run this locally):
# node -e "const wp=require('web-push'); const k=wp.generateVAPIDKeys(); console.log(k)"

VAPID_PUBLIC_KEY=<your_generated_public_key>
VAPID_PRIVATE_KEY=<your_generated_private_key>
VAPID_EMAIL=you@yourdomain.com
```

For `FRONTEND_URL`: after the frontend deploys, copy its Railway URL (e.g. `https://burnout-frontend-production.up.railway.app`) and add it to the backend variables. Then redeploy the backend.

### Step 4 — Add persistent volume for SQLite

In Railway → `burnout-api` → Settings → Add Volume:
- Mount path: `/data`
- Size: 1GB (free tier)

### Step 5 — Generate your domain

In each service → Settings → Networking → Generate Domain. You'll get:
- Backend: `https://burnout-api-production.up.railway.app`
- Frontend: `https://burnout-frontend-production.up.railway.app`

You're live. Every `git push` auto-deploys.

---

## Alternative: DigitalOcean Droplet (self-hosted, full control)

Best if you want HTTPS on your own domain, zero cold starts, and pay-once $6/mo.

### 1 — Create Droplet

- Ubuntu 24.04 LTS, Basic, 1GB RAM ($6/mo), any datacenter near you
- Add your SSH key during setup

### 2 — Server setup

```bash
ssh root@YOUR_DROPLET_IP

# Install Docker + Compose
curl -fsSL https://get.docker.com | sh
apt install -y docker-compose-plugin git

# Install Caddy (auto-HTTPS)
apt install -y caddy

# Clone your repo
git clone https://github.com/YOU/signal-burnout /opt/signal
cd /opt/signal
```

### 3 — Create .env

```bash
cat > /opt/signal/backend/.env << EOF
NODE_ENV=production
PORT=3001
DB_PATH=/data/burnout.db
FRONTEND_URL=https://yourdomain.com
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_EMAIL=you@yourdomain.com
TZ=America/Los_Angeles
EOF
```

### 4 — docker-compose.yml (already in repo)

```bash
cd /opt/signal
docker compose up -d
```

### 5 — Configure Caddy for HTTPS

Edit `/etc/caddy/Caddyfile`:

```caddy
yourdomain.com {
    # Frontend
    root * /opt/signal/frontend/dist
    file_server

    # Proxy API to backend container
    handle /api/* {
        reverse_proxy localhost:3001
    }

    handle /vapid-public-key {
        reverse_proxy localhost:3001/api/vapid-public-key
    }

    # SPA fallback
    try_files {path} /index.html
}
```

Build frontend locally and rsync, or build on the server:

```bash
cd /opt/signal/frontend
npm install && npm run build
```

```bash
systemctl reload caddy
```

Your app is now at `https://yourdomain.com` with auto-renewed Let's Encrypt cert.

### 6 — Auto-deploy on push (optional)

```bash
# On server, set up a deploy hook
cat > /opt/signal/deploy.sh << 'DEPLOY'
#!/bin/bash
cd /opt/signal
git pull origin main
cd frontend && npm install && npm run build
cd ..
docker compose restart backend
DEPLOY
chmod +x /opt/signal/deploy.sh

# GitHub Actions workflow (in repo at .github/workflows/deploy.yml):
```

```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.DROPLET_IP }}
          username: root
          key: ${{ secrets.SSH_PRIVATE_KEY }}
          script: /opt/signal/deploy.sh
```

---

## Push notifications: how it actually works

```
User opens app
  ↓
Browser asks: "Allow notifications?"
  ↓ (user taps Allow)
Browser generates a push subscription
  { endpoint: "https://fcm.googleapis.com/...", keys: { p256dh, auth } }
  ↓
Frontend POSTs this to /api/subscribe/:userId
  ↓ (saved in SQLite push_subscriptions table)

Later — 8:30pm cron job fires:
  ↓
Backend checks: who hasn't logged today?
  ↓
Sends push via VAPID to each browser's endpoint
  ↓
Browser receives push, service worker shows notification
  ↓ (even if app is closed)
User taps "Log now" → opens /log directly
```

### Testing push notifications

```bash
# After deploying, create a user and subscribe, then:
curl -X POST https://your-api.railway.app/api/push/test/YOUR_USER_ID

# You should get a notification on your phone within a few seconds
```

### Troubleshooting push

| Issue | Fix |
|-------|-----|
| "Server not configured" | VAPID_PUBLIC_KEY not set in backend env |
| Notifications not showing | Make sure site is HTTPS (push requires it) |
| iOS not working | Must be added to home screen (PWA) on iOS 16.4+ |
| Android Chrome works but no notification sound | Check device DND / notification settings |
| "Subscription expired" errors in logs | Normal — stale subs auto-delete |

### iOS specific

iOS 16.4+ supports web push, but only for PWAs added to the home screen:
1. Open your site in Safari
2. Tap the Share button → Add to Home Screen
3. Open from home screen (not Safari)
4. Now notifications will work

---

## Environment variables reference

| Variable | Where | Required | Description |
|----------|-------|----------|-------------|
| `PORT` | backend | no | API port (Railway sets this automatically) |
| `NODE_ENV` | backend | yes | Set to `production` |
| `DB_PATH` | backend | yes | Path to SQLite file (`/data/burnout.db`) |
| `FRONTEND_URL` | backend | yes | Your frontend domain (CORS allow-list) |
| `VAPID_PUBLIC_KEY` | backend | for push | From web-push keygen |
| `VAPID_PRIVATE_KEY` | backend | for push | From web-push keygen |
| `VAPID_EMAIL` | backend | for push | Contact email for push service |
| `TZ` | backend | for push | Server timezone for cron (e.g. `America/New_York`) |

---

## Generating VAPID keys

Run this once locally (requires `web-push` installed in backend):

```bash
cd backend
node -e "
const wp = require('web-push');
const keys = wp.generateVAPIDKeys();
console.log('VAPID_PUBLIC_KEY=' + keys.publicKey);
console.log('VAPID_PRIVATE_KEY=' + keys.privateKey);
"
```

Paste the output into your Railway/server environment variables. These never change — don't regenerate or existing subscriptions will break.

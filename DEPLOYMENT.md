# StreamPulse Live Streaming Platform — Production Deployment Guide

This guide describes how to deploy the StreamPulse streaming platform across the two-server architecture.

---

## 1. ARCHITECTURE OVERVIEW

```
+-------------------------------------------------------------+
|                        VIEWER BROWSER                       |
+-------------------------------------------------------------+
             |                                 |
   HTTPS / Inertia / React            HLS Video Playback
             |                                 |
             v                                 v
+--------------------------+      +--------------------------+
|          VPS 1           |      |          VPS 2           |
|    Application Server    |      |     Streaming Server     |
|   (https://example.com)  |      | (https://stream.example) |
|                          |      |                          |
|  - Laravel 11 (PHP 8.3)  |      |  - MediaMTX              |
|  - MySQL 8.0             |      |  - RTMP Ingest (:1935)   |
|  - Redis / Queue Worker  |      |  - LL-HLS Engine         |
|  - Admin & Dashboard     |      |  - 1080p VOD Storage     |
|  - Authentication API    |      |  - Nginx Reverse Proxy   |
+--------------------------+      +--------------------------+
             ^                                 |
             |                                 |
             +--- MediaMTX HTTP Auth Webhook --+
                  POST /api/mediamtx/auth
```

All video data travels directly between viewers and VPS 2. No video traffic is proxied through Laravel.

---

## 2. VPS 1 — APPLICATION SERVER SETUP (Ubuntu 24.04 LTS)

### Step 1: Install System Dependencies
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx php8.3-fpm php8.3-mysql php8.3-mbstring php8.3-xml \
    php8.3-bcmath php8.3-curl php8.3-zip php8.3-redis composer nodejs npm \
    certbot python3-certbot-nginx mysql-server redis-server
```

### Step 2: Clone and Configure Project
```bash
git clone https://github.com/your-org/twitch-stream.git /var/www/twitch-stream
cd /var/www/twitch-stream
cp .env.example .env
```

Configure `.env`:
```env
APP_NAME=StreamPulse
APP_ENV=production
APP_DEBUG=false
APP_URL=https://example.com

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=streampulse
DB_USERNAME=streampulse_user
DB_PASSWORD=YOUR_STRONG_PASSWORD

MEDIAMTX_HOST=stream.example.com
MEDIAMTX_RTMP_PORT=1935
MEDIAMTX_HLS_BASE_URL=https://stream.example.com
MEDIAMTX_CONTROL_URL=http://VPS2_PRIVATE_IP:9997
MEDIAMTX_CONTROL_SECRET=YOUR_CONTROL_SECRET
RECORDING_DISK=local
RECORDING_PATH=/var/lib/mediamtx/recordings
```

### Step 3: Composer & Frontend Build
```bash
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force
npm install
npm run build
```

### Step 4: Permissions & Nginx
```bash
sudo chown -R www-data:www-data /var/www/twitch-stream/storage /var/www/twitch-stream/bootstrap/cache
sudo cp nginx/vps1-app.conf /etc/nginx/sites-available/streampulse.conf
sudo ln -s /etc/nginx/sites-available/streampulse.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com -d www.example.com
```

### Step 5: Queue Worker Service
```bash
sudo cp systemd/laravel-worker.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now laravel-worker
```

The worker is required: go-live emails/push, poll closing and prediction locking all run as queued jobs.
The scheduler must also run (viewer counts, per-minute analytics snapshots, and a safety net that closes
expired polls/predictions):
```bash
# crontab -e (as www-data)
* * * * * cd /var/www/twitch-stream && php artisan schedule:run >> /dev/null 2>&1
```

### Step 6: Go-live alerts, 2FA and recordings
```bash
# Browser push keys: copy the two printed lines into .env, then php artisan config:cache
php artisan webpush:vapid
```
- Set a real mailer (`MAIL_MAILER=smtp` + credentials); with `log`, go-live and stream-key-reset emails only go to the log.
- Set `RECORDING_TIMEZONE` to the streaming server's timezone if it isn't UTC (VOD chapters and chat replay depend on it).
- Admin two-factor: each admin turns it on under Profile → Security; then Admin → Settings → "Require two-factor login for all admins".
- OBS overlays (alerts, follower goal, chat box) and the embed code: Dashboard → Overlays & Embed.

### Step 7: Emotes, notification centre and embeddable player
```bash
php artisan migrate --force   # emotes, chat replies, follower goal, notifications table
php artisan storage:link      # emote images are served from /storage (skip if public/storage already exists)
```
- The notification bell updates instantly over Reverb on a private channel (`/broadcasting/auth`); without Reverb it refreshes every 2 minutes.
- The embeddable player (`/embed/{channel}`) must be allowed in iframes on other sites: make sure nginx does **not** send
  `X-Frame-Options` or a `frame-ancestors` CSP for `/embed/` (check with `curl -sI https://example.com/embed/your-channel`).

---

## 3. VPS 2 — STREAMING SERVER SETUP (Ubuntu 24.04 LTS)

### Step 1: Install MediaMTX & Dependencies
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx certbot python3-certbot-nginx curl wget

# Download MediaMTX (releases: https://github.com/bluenviron/mediamtx/releases)
MTX_VERSION=vX.Y.Z   # replace with the version you run (>= v1.18 needs the hlsCDNSecret step in Step 3b)
wget https://github.com/bluenviron/mediamtx/releases/download/${MTX_VERSION}/mediamtx_${MTX_VERSION}_linux_amd64.tar.gz
tar -xzf mediamtx_${MTX_VERSION}_linux_amd64.tar.gz
sudo mv mediamtx /usr/local/bin/

# Create user & storage directory
sudo useradd -r -s /bin/false mediamtx
sudo mkdir -p /etc/mediamtx /var/lib/mediamtx/recordings /var/log
sudo chown -R mediamtx:mediamtx /var/lib/mediamtx /var/log/mediamtx.log 2>/dev/null || true
```

### Step 2: Install Configuration
```bash
sudo cp mediamtx.yml /etc/mediamtx/mediamtx.yml
sudo chown mediamtx:mediamtx /etc/mediamtx/mediamtx.yml
sudo cp systemd/mediamtx.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now mediamtx
```

### Step 3: Nginx Reverse Proxy for HLS & SSL
```bash
sudo cp nginx/vps2-streaming.conf /etc/nginx/sites-available/stream.conf
sudo ln -s /etc/nginx/sites-available/stream.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d stream.example.com
```

### Step 3b: HLS CDN secret (REQUIRED for MediaMTX >= 1.18)
MediaMTX 1.18+ tracks HLS viewers with cookies / `?session=` query params. Behind nginx with a
cross-origin player this breaks playback (302 `cookieCheck`, 401 `session not found`, 404 /
cancelled `*_init.mp4` + segments, video freezes after ~5s). Make nginx a trusted "CDN":
```bash
SECRET=$(openssl rand -hex 24)
sudo sed -i "s/CHANGE_ME_HLS_CDN_SECRET/$SECRET/" /etc/mediamtx/mediamtx.yml /etc/nginx/sites-available/stream.conf
sudo systemctl restart mediamtx && sudo nginx -t && sudo systemctl reload nginx
```
The same secret must be in `hlsCDNSecret` (mediamtx.yml) and `proxy_set_header Authorization "Bearer ..."` (nginx).
Verify: `curl -i https://stream.example.com/CHANNEL_1080/index.m3u8` must NOT return a 302 `cookieCheck`.

### Step 4: Firewall Configuration
```bash
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP (Certbot)
sudo ufw allow 443/tcp   # HTTPS (HLS Playback)
sudo ufw allow 1935/tcp  # RTMP Ingest (OBS Broadcasters)

# Allow MediaMTX Control API ONLY from VPS 1 Private IP
sudo ufw allow from <VPS_1_PRIVATE_IP> to any port 9997 proto tcp
sudo ufw enable
```

---

## 4. OBS STUDIO BROADCASTER CONFIGURATION

Broadcasters configure OBS Studio to publish 4 independent qualities:

| Setting | Value |
|---|---|
| **Server** | `rtmp://stream.example.com:1935` |
| **Stream Key** | Your authorized channel stream key (e.g. `live_sk_...`) |
| **Video Codec** | H.264 (x264 or NVENC) |
| **Audio Codec** | AAC, 128 Kbps |
| **FPS** | 30 or 60 |
| **Keyframe Interval** | **2 seconds** (strictly required) |

### 4 Output Paths:
- **1080p Output**: `{channel}_1080` (1920x1080, 4500 Kbps) — Recorded if VOD enabled
- **720p Output**: `{channel}_720` (1280x720, 2500 Kbps)
- **480p Output**: `{channel}_480` (854x480, 1200 Kbps)
- **360p Output**: `{channel}_360` (640x360, 700 Kbps)

---

## 5. DEFAULT ADMINISTRATOR CREDENTIALS

- **URL**: `https://example.com/admin`
- **Email**: `admin@streampulse.tv`
- **Password**: `password123`
- **Role**: `super_admin`

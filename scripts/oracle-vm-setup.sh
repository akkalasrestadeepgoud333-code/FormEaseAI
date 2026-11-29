#!/usr/bin/env bash
set -euo pipefail

PUBLIC_IP="${1:-}"
if [ -z "$PUBLIC_IP" ]; then
  echo "Usage: $0 <public-ip>" >&2
  exit 1
fi

DOMAIN="${PUBLIC_IP}.sslip.io"
APP_DIR="${APP_DIR:-/opt/formeaseai}"

case "$(uname -m)" in
  aarch64|arm64) CADDY_ARCH="arm64" ;;
  x86_64|amd64) CADDY_ARCH="amd64" ;;
  *)
    echo "Unsupported architecture: $(uname -m)" >&2
    exit 1
    ;;
esac

sudo apt-get update
sudo apt-get install -y ca-certificates curl git

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo systemctl enable --now docker

if command -v ufw >/dev/null 2>&1; then
  sudo ufw allow 80/tcp >/dev/null 2>&1 || true
  sudo ufw allow 443/tcp >/dev/null 2>&1 || true
fi

if [ ! -d "$APP_DIR/.git" ]; then
  sudo git clone https://github.com/akkalasrestadeepgoud333-code/FormEaseAI.git "$APP_DIR"
else
  sudo git -C "$APP_DIR" pull --ff-only
fi

sudo docker build -t formeaseai "$APP_DIR"
sudo mkdir -p "$APP_DIR/backend/data"
sudo docker rm -f formeaseai >/dev/null 2>&1 || true
sudo docker run -d --name formeaseai --restart unless-stopped \
  -p 127.0.0.1:8000:7860 \
  -e FORMEASE_SECURE_COOKIES=1 \
  -v "$APP_DIR/backend/data:/app/backend/data" \
  formeaseai

if ! command -v caddy >/dev/null 2>&1; then
  curl -fsSL "https://caddyserver.com/api/download?os=linux&arch=${CADDY_ARCH}" -o /tmp/caddy
  sudo install -m 0755 /tmp/caddy /usr/local/bin/caddy
fi

sudo mkdir -p /etc/caddy
printf '%s\n' "$DOMAIN" '{' '  reverse_proxy 127.0.0.1:8000' '}' | sudo tee /etc/caddy/Caddyfile >/dev/null
sudo tee /etc/systemd/system/caddy.service >/dev/null <<'UNIT'
[Unit]
Description=Caddy HTTP server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/local/bin/caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
ExecReload=/usr/local/bin/caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
Restart=always
RestartSec=2
LimitNOFILE=1048576

[Install]
WantedBy=multi-user.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now caddy

echo "FormEase backend started at https://$DOMAIN"
echo "First boot can take several minutes while Ollama models download."
echo "Build the APK with: FORMEASE_SERVER_URL=https://$DOMAIN npm run mobile:apk"

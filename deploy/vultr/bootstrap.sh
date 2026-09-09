#!/bin/bash
set -euo pipefail

# Run on the Vultr VPS as root. Postgres stays on localhost only.

if ! command -v docker >/dev/null 2>&1; then
  apt-get update
  apt-get install -y docker.io docker-compose-v2
  systemctl enable --now docker
fi

cd "$(dirname "$0")"

if [ ! -f .env ]; then
  cp .env.example .env
  PASS="$(openssl rand -base64 24 | tr -d '/+=' | head -c 32)"
  sed -i "s/change-this-long-random-password/$PASS/g" .env
  echo "Wrote deploy/vultr/.env with a new password."
fi

docker compose up -d
docker compose ps
echo
echo "Postgres is up on 127.0.0.1:5432"
echo "Next: from your laptop, tunnel in and import stories."
echo "  ssh -N -L 5432:127.0.0.1:5432 root@YOUR_VPS_IP"

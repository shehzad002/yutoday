#!/bin/bash
# Run on the Vultr VPS as root after desk.env is in place.
set -euo pipefail

APP=/opt/yutoday/app
REPO="${YUTODAY_REPO:-https://github.com/shehzad002/yutoday.git}"

if [ ! -f /opt/yutoday/desk.env ]; then
  echo "Create /opt/yutoday/desk.env from deploy/vultr/desk.env.example first."
  exit 1
fi

if [ ! -d "$APP/.git" ]; then
  rm -rf "$APP"
  git clone "$REPO" "$APP"
else
  git -C "$APP" pull --ff-only origin main
fi

cd "$APP"
npm ci
cp deploy/vultr/yutoday-desk.service deploy/vultr/yutoday-desk.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable yutoday-desk.timer
systemctl start yutoday-desk.timer
systemctl list-timers yutoday-desk.timer --no-pager
echo "Desk timer enabled. Logs: journalctl -u yutoday-desk.service -f"

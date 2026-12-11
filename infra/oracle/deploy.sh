#!/usr/bin/env bash
# Pull the latest code, rebuild, and restart the API and the web app. Run on the server:  sudo /srv/leadveed/app/infra/oracle/deploy.sh
set -euo pipefail
APP=/srv/leadveed
cd $APP/app
sudo -u leadveed git pull --ff-only
set -a; source /etc/leadveed/leadveed.env; set +a
# Schema changes need a brief exclusive lock on busy tables. Never queue behind a long query, because every visitor's
# search would then queue behind us. A statement that can't get its lock in 5 s is skipped (psql carries on, as it
# always has on errors here); the schema file is idempotent, so the next deploy applies it.
sudo -u leadveed env PGOPTIONS="-c lock_timeout=5s" psql "$DATABASE_URL" -q -f db/schema.sql
sudo -u leadveed npm ci --workspace apps/api --workspace apps/web --include-workspace-root
sudo -u leadveed npm run build -w apps/api
sudo -u leadveed bash -c "set -a; source /etc/leadveed/web.env; set +a; npm run build -w apps/web"
sudo -u leadveed $APP/venv/bin/pip install -q -r pipeline/requirements.txt
cp infra/oracle/systemd/*.service infra/oracle/systemd/*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl restart leadveed-api leadveed-web
sleep 2 && curl -fsS http://127.0.0.1:4000/health && echo " deployed $(git rev-parse --short HEAD)"
# Ping search engines about new and changed pages; never fail the deploy over it.
(sleep 20; ./infra/oracle/indexnow.sh) || true

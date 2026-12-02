#!/usr/bin/env bash
# Whop setup helper. Reads WHOP_API_KEY from /etc/leadveed/leadveed.env.
#   whop-setup.sh            list the business's plans (ids, product, price) - nothing secret is printed
#   whop-setup.sh --webhook  also create the webhook and save its secret as WHOP_WEBHOOK_SECRET (never printed)
set -euo pipefail
ENV=/etc/leadveed/leadveed.env
BIZ="${WHOP_COMPANY_ID:-biz_CpF9eWGIBMzDHJ}"
set -a; . "$ENV"; set +a
[ -n "${WHOP_API_KEY:-}" ] || { echo "WHOP_API_KEY is not set in $ENV"; exit 1; }
WHOP_ENV="$ENV" BIZ="$BIZ" MODE="${1:-}" python3 - <<'PY'
import json, os, re, urllib.request, urllib.error
key = os.environ["WHOP_API_KEY"]; biz = os.environ["BIZ"]; env = os.environ["WHOP_ENV"]
def call(method, path, body=None):
    req = urllib.request.Request("https://api.whop.com/api/v1" + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "leadveed-setup"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> {e.code}: {e.read().decode()[:400]}")
plans = call("GET", f"/plans?company_id={biz}&first=50")
for p in plans.get("data", plans if isinstance(plans, list) else []):
    prod = p.get("product") or {}
    print(p.get("id"), "|", prod.get("title") or prod.get("name") or prod.get("id"), "|",
          p.get("plan_type"), p.get("initial_price"), p.get("renewal_price"), p.get("billing_period"), p.get("currency"))
if os.environ.get("MODE") == "--webhook":
    hook = call("POST", "/webhooks", {"url": "https://api.leadveed.com/webhooks/whop", "resource_id": biz,
        "events": ["payment.succeeded", "membership.activated", "membership.updated", "refund.created"]})
    secret = hook.get("webhook_secret") or hook.get("secret")
    if not secret: raise SystemExit("webhook created but no secret returned: " + ", ".join(hook.keys()))
    text = open(env).read()
    line = f"WHOP_WEBHOOK_SECRET={secret}"
    text = re.sub(r"^WHOP_WEBHOOK_SECRET=.*$", line, text, flags=re.M) if re.search(r"^WHOP_WEBHOOK_SECRET=", text, re.M) else text.rstrip("\n") + "\n" + line + "\n"
    open(env, "w").write(text)
    print("webhook", hook.get("id"), "created; secret saved to", env)
PY

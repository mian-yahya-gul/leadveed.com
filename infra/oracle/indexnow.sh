#!/usr/bin/env bash
# Tell Bing, Yandex and other IndexNow engines (ChatGPT search uses Bing) about every URL in the sitemap.
# Run after a deploy. The key file is served at https://leadveed.com/dfa66549ce01488299d375b5bed2ea77.txt
set -euo pipefail
KEY=dfa66549ce01488299d375b5bed2ea77
URLS=$(curl -fsS https://leadveed.com/sitemap.xml | grep -o '<loc>[^<]*</loc>' | sed 's/<[^>]*>//g' | head -10000)
python3 - "$KEY" <<'PY' $URLS
import json, sys, urllib.error, urllib.request
key, urls = sys.argv[1], sys.argv[2:]
body = json.dumps({"host": "leadveed.com", "key": key, "keyLocation": f"https://leadveed.com/{key}.txt", "urlList": urls}).encode()
for endpoint in ("https://www.bing.com/indexnow", "https://api.indexnow.org/indexnow"):
    req = urllib.request.Request(endpoint, data=body, headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "LeadVeed-IndexNow/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print("IndexNow", endpoint, r.status, len(urls), "urls")
    except urllib.error.HTTPError as e:
        print("IndexNow", endpoint, e.code, e.read()[:300].decode("utf-8", "replace"))
PY

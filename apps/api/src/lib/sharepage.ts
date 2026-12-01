import { grade, type LeadRow } from "./leads.js";

export interface Brand {
  name?: string;
  website?: string;
  email?: string;
  phone?: string;
  note?: string;
  color?: string;
}

const esc = (s: unknown) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const httpUrl = (u: string | null | undefined) => {
  if (!u) return "";
  const v = /^https?:\/\//i.test(u) ? u : `https://${u}`;
  try { const x = new URL(v); return x.protocol === "http:" || x.protocol === "https:" ? x.href : ""; } catch { return ""; }
};

/**
 * A single self-contained web page with the leads inside it: search, sort, print.
 * It loads nothing from anywhere, so it can be emailed, opened offline or put on any host.
 * With white-label on, the header names the agency ("Prepared by"); otherwise LeadVeed.
 */
export function sharePage(rows: LeadRow[], opts: { title: string; brand: Brand | null; siteUrl: string; generatedAt?: Date }): string {
  const data = rows.map((r) => ({
    n: r.name, c: r.category_label ?? "", ci: r.city ?? "", co: r.country ?? "", a: [r.street, r.postcode].filter(Boolean).join(", "),
    p: r.phones?.[0] ?? "", e: r.emails?.[0] ?? "", w: httpUrl(r.websites?.[0]), d: r.domain ?? "",
    s: r.pagespeed_mobile, q: r.quality_score, g: grade(r.quality_score),
  }));
  // JSON inside <script>: stop "</script>" and HTML comments from ending the block early.
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const b = opts.brand;
  const color = b?.color && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : "#4f46e5";
  const when = (opts.generatedAt ?? new Date()).toISOString().slice(0, 10);
  const withPhone = rows.filter((r) => r.phones?.length).length;
  const withEmail = rows.filter((r) => r.emails?.length).length;
  const withSite = rows.filter((r) => r.domain).length;
  const site = httpUrl(b?.website);

  const by = b?.name
    ? `<div class="by"><span>Prepared by</span><b>${esc(b.name)}</b>${[
        site ? `<a href="${esc(site)}" rel="noopener">${esc(b.website)}</a>` : "",
        b.email ? `<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>` : "",
        b.phone ? `<span>${esc(b.phone)}</span>` : "",
      ].filter(Boolean).join(" · ")}</div>`
    : `<div class="by"><span>Made with</span><a href="${esc(opts.siteUrl)}" rel="noopener"><b>LeadVeed</b></a></div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(opts.title)}</title>
<style>
:root{--c:${color};--ink:#0f172a;--mut:#64748b;--line:#e2e8f0;--bg:#f8fafc}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--bg)}
header{background:#fff;border-bottom:3px solid var(--c);padding:24px 28px}
h1{margin:0 0 6px;font-size:22px}.by{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;color:var(--mut)}.by b{color:var(--ink)}
.by a{color:var(--c);text-decoration:none}.note{margin:10px 0 0;color:var(--ink);max-width:70ch}
.stats{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 0}.stat{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 14px}
.stat b{display:block;font-size:18px}.stat span{color:var(--mut);font-size:12px}
main{padding:20px 28px}.bar{display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
input{flex:1;min-width:220px;padding:9px 12px;border:1px solid var(--line);border-radius:10px;font:inherit}
button{padding:9px 14px;border:1px solid var(--line);border-radius:10px;background:#fff;font:inherit;cursor:pointer}
.wrap{overflow:auto;background:#fff;border:1px solid var(--line);border-radius:12px}
table{border-collapse:collapse;width:100%;min-width:900px}th,td{padding:9px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{position:sticky;top:0;background:#f1f5f9;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);cursor:pointer;user-select:none}
td a{color:var(--c);text-decoration:none}.muted{color:var(--mut);font-size:12px}
.pill{display:inline-block;min-width:34px;text-align:center;border-radius:999px;padding:1px 8px;font-weight:600;font-size:12px}
.lo{background:#fee2e2;color:#b91c1c}.mid{background:#fef3c7;color:#92400e}.hi{background:#dcfce7;color:#166534}
footer{padding:18px 28px 30px;color:var(--mut);font-size:12px}
@media print{.bar{display:none}header{border-bottom-width:2px}th{position:static}body{background:#fff}}
</style>
</head>
<body>
<header>
<h1>${esc(opts.title)}</h1>
${by}
${b?.note ? `<p class="note">${esc(b.note)}</p>` : ""}
<div class="stats">
<div class="stat"><b>${rows.length.toLocaleString("en-US")}</b><span>businesses</span></div>
<div class="stat"><b>${withPhone.toLocaleString("en-US")}</b><span>with phone</span></div>
<div class="stat"><b>${withEmail.toLocaleString("en-US")}</b><span>with email</span></div>
<div class="stat"><b>${withSite.toLocaleString("en-US")}</b><span>with own website</span></div>
</div>
</header>
<main>
<div class="bar"><input id="q" type="search" placeholder="Search name, category, city, website…" aria-label="Search"><span id="n" class="muted"></span><button onclick="window.print()">Print</button></div>
<div class="wrap"><table>
<thead><tr><th data-k="n">Business</th><th data-k="c">Category</th><th data-k="ci">Location</th><th data-k="p">Phone</th><th data-k="e">Email</th><th data-k="d">Website</th><th data-k="s">Site speed</th><th data-k="q">Quality</th></tr></thead>
<tbody id="t"></tbody>
</table></div>
</main>
<footer>Generated ${when}. Business data © Overture Maps Foundation and All The Places contributors (CDLA-Permissive-2.0 / Apache-2.0 / CC0-1.0). Contacting these businesses is governed by GDPR, PECR, CAN-SPAM and local law.</footer>
<script>
var D=${json};
var t=document.getElementById("t"),q=document.getElementById("q"),n=document.getElementById("n"),key="q",dir=-1;
function td(tr,v,cls){var c=document.createElement("td");if(cls)c.className=cls;if(v instanceof Node)c.appendChild(v);else c.textContent=v==null?"":v;tr.appendChild(c);return c}
function link(h,txt){var a=document.createElement("a");a.href=h;a.textContent=txt;a.rel="noopener nofollow";a.target="_blank";return a}
function pill(s){if(s==null)return "";var e=document.createElement("span");e.className="pill "+(s<50?"lo":s<90?"mid":"hi");e.textContent=s;return e}
function draw(){
  var f=q.value.trim().toLowerCase();
  var rows=D.filter(function(r){return !f||[r.n,r.c,r.ci,r.co,r.d,r.e,r.p].join(" ").toLowerCase().indexOf(f)>=0});
  rows.sort(function(a,b){var x=a[key],y=b[key];if(x==null||x==="")return 1;if(y==null||y==="")return -1;return (x>y?1:x<y?-1:0)*dir});
  t.textContent="";
  rows.forEach(function(r){var tr=document.createElement("tr");
    var nm=td(tr,r.n);var sm=document.createElement("div");sm.className="muted";sm.textContent=r.a;nm.appendChild(sm);
    td(tr,r.c);td(tr,[r.ci,r.co].filter(Boolean).join(", "));
    td(tr,r.p?link("tel:"+r.p.replace(/[^\\d+]/g,""),r.p):"");td(tr,r.e?link("mailto:"+r.e,r.e):"");
    td(tr,r.w?link(r.w,r.d||r.w.replace(/^https?:\\/\\/(www\\.)?/,"")):"");td(tr,pill(r.s));td(tr,r.q+" ("+r.g+")");
    t.appendChild(tr)});
  n.textContent=rows.length.toLocaleString("en-US")+" shown";
}
document.querySelectorAll("th").forEach(function(th){th.onclick=function(){var k=th.getAttribute("data-k");dir=key===k?-dir:(k==="q"?-1:1);key=k;draw()}});
q.oninput=draw;draw();
</script>
</body>
</html>`;
}

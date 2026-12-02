// Makes public/categories.json for the industry picker: { key: [label, parentKey | null] }.
// Input: hier.json, a list of [hierarchy, count] pairs counted from the `taxonomy.hierarchy`
// column of an Overture places release (any tool works; we used pyarrow on the public S3 bucket).
//   node scripts/categories.mjs hier.json > public/categories.json
import fs from "node:fs";

const MIN = 20; // drop categories with fewer places than this worldwide
const rows = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const total = new Map(), parents = new Map();
for (const [path, n] of rows) {
  path.forEach((k, i) => {
    total.set(k, (total.get(k) ?? 0) + n);
    const p = i ? path[i - 1] : null, m = parents.get(k) ?? new Map();
    m.set(p, (m.get(p) ?? 0) + n);
    parents.set(k, m);
  });
}
const SMALL = new Set(["and", "or", "of", "for", "the", "a", "an", "in", "on", "to", "with", "by"]);
const UPPER = new Set(["atm", "b2b", "bbq", "diy", "dj", "ev", "hvac", "it", "rv", "tv", "ups", "uk", "us", "vr"]);
const label = (k) => k.split("_").map((w, i) => (UPPER.has(w) ? w.toUpperCase() : i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(" ");
const RENAME = { services_and_business: "Business services", lifestyle_services: "Beauty and lifestyle", travel_and_transportation: "Auto, travel and transport",
  food_and_drink: "Food and drink", health_care: "Health care", shopping: "Shops and retail", lodging: "Hotels and lodging",
  sports_and_recreation: "Sports and fitness", arts_and_entertainment: "Arts and entertainment", community_and_government: "Community and government",
  cultural_and_historic: "Culture and heritage", education: "Education" };

const out = {};
for (const [k, n] of total) {
  if (n < MIN) continue;
  const p = [...parents.get(k)].sort((a, b) => b[1] - a[1])[0][0];
  out[k] = [RENAME[k] ?? label(k), p];
}
// a kept node whose parent was dropped hangs from its nearest kept ancestor
for (const k of Object.keys(out)) { let p = out[k][1]; while (p && !out[p]) p = [...parents.get(p)].sort((a, b) => b[1] - a[1])[0][0]; out[k][1] = p; }
// places, not businesses: our importer skips them too
const root = (k) => { while (out[k]?.[1]) k = out[k][1]; return k; };
for (const k of Object.keys(out)) if (root(k) === "geographic_entities") delete out[k];
process.stdout.write(JSON.stringify(out));
console.error(`${Object.keys(out).length} categories, ${Object.values(out).filter((v) => !v[1]).length} top-level`);

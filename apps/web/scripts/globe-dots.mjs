// Makes public/globe-dots.json for the home page globe: evenly spaced dots on land, grouped by country.
// Run once in a scratch folder: npm i world-atlas@2 topojson-client d3-geo i18n-iso-countries && node globe-dots.mjs
// Country shapes: Natural Earth via world-atlas (public domain).
import fs from "fs";
import { feature } from "topojson-client";
import { geoContains, geoBounds } from "d3-geo";
import countries from "i18n-iso-countries";
const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/countries-50m.json"));
const fc = feature(topo, topo.objects.countries).features;
const feats = fc.map(f => ({ f, iso: countries.numericToAlpha2(String(f.id).padStart(3, "0")) ?? "", b: geoBounds(f) }));
const N = 40000; // dots on the whole sphere; about a quarter land on land, out = {};
const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < N; i++) {
  const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
  const lat = Math.asin(y) * 180 / Math.PI, lon = ((Math.atan2(Math.sin(th) * r, Math.cos(th) * r) * 180 / Math.PI));
  if (lat < -58) continue; // skip Antarctica
  for (const c of feats) {
    const [[x0, y0], [x1, y1]] = c.b;
    if (lat < y0 - 1 || lat > y1 + 1) continue;
    if (x0 <= x1 && (lon < x0 - 1 || lon > x1 + 1)) continue;
    if (geoContains(c.f, [lon, lat])) { (out[c.iso] ??= []).push(Math.round(lat * 10), Math.round(lon * 10)); break; }
  }
}
const total = Object.values(out).reduce((a, v) => a + v.length / 2, 0);
fs.writeFileSync("globe-dots.json", JSON.stringify(out));
console.log("dots", total, "countries", Object.keys(out).length, "bytes", fs.statSync("globe-dots.json").size, "PK", out.PK?.length/2, "QA", out.QA?.length/2, "AE", out.AE?.length/2);

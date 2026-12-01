/**
 * Rest-of-world search: countries outside the main markets are kept as compact Parquet
 * files (pipeline/leadveed_pipeline/world.py) and searched here with DuckDB.
 *
 * Rows a search returns are copied into Postgres `places`, so the lead page, unlocks,
 * exports, audits and the free plan's country check work exactly as for main markets.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "../config.js";
import { pool } from "./db.js";
import type { Facet, SearchQuery, SearchResult, Summary } from "./search.js";

type Conn = { runAndReadAll(sql: string, values?: unknown[]): Promise<{ getRowObjectsJson(): Record<string, unknown>[] }> };
type Instance = { connect(): Promise<Conn & { closeSync?(): void; disconnectSync?(): void }> };

let instance: Promise<Instance> | null = null;

async function db(): Promise<Instance> {
  instance ??= (async () => {
    const { DuckDBInstance } = await import("@duckdb/node-api");
    const inst = await DuckDBInstance.create(":memory:", {
      memory_limit: config.worldMemory,
      threads: String(config.worldThreads),
    });
    // Only the world folder is readable: no network, no other files. These are global settings.
    const c = await inst.connect();
    const dir = config.worldDir.replace(/'/g, "''");
    await c.run(`SET allowed_directories = ['${dir}']`);
    await c.run("SET enable_external_access = false");
    await c.run("SET lock_configuration = true");
    c.closeSync();
    return inst as unknown as Instance;
  })().catch((e) => { instance = null; throw e; });
  return instance;
}

const CC = /^[A-Z]{2}$/;

/** Countries the world files hold (folder names country=XX). */
export function worldCountries(): string[] {
  if (!config.worldDir || !existsSync(config.worldDir)) return [];
  return readdirSync(config.worldDir)
    .map((d) => d.match(/^country=([A-Z]{2})$/)?.[1])
    .filter((c): c is string => !!c);
}

/** A search goes to the world files when it names only countries outside the main markets. */
export function useWorld(q: SearchQuery): boolean {
  if (!config.worldDir || config.mainCountries.length === 0 || q.country.length === 0) return false;
  return q.country.every((c) => !config.mainCountries.includes(c.toUpperCase()));
}

function source(countries: string[]): string | null {
  const dirs = countries.map((c) => c.toUpperCase()).filter((c) => CC.test(c))
    .map((c) => join(config.worldDir, `country=${c}`)).filter((d) => existsSync(d));
  if (dirs.length === 0) return null;
  const globs = dirs.map((d) => `'${join(d, "*.parquet").replace(/'/g, "''")}'`).join(", ");
  return `read_parquet([${globs}], hive_partitioning = true)`;
}

const DIST = (latP: string, lonP: string) =>
  `(2 * 6371000 * asin(sqrt(pow(sin(radians(lat - ${latP}) / 2), 2) + cos(radians(${latP})) * cos(radians(lat)) * pow(sin(radians(lon - ${lonP}) / 2), 2))))`;

/** WHERE clause and its values, mirroring postgresWhere for the columns the files carry. */
export function worldWhere(q: SearchQuery): { where: string; params: unknown[]; dist: string | null } {
  const w: string[] = [];
  const p: unknown[] = [];
  const v = (x: unknown) => { p.push(x); return `$${p.length}`; };
  if (q.q) {
    const t = v(q.q.toLowerCase());
    w.push(`(contains(name_norm, ${t}) OR contains(lower(name), ${t}) OR contains(lower(coalesce(category_label, '')), ${t}))`);
  }
  if (q.city.length) w.push(`lower(city) IN (${q.city.map((c) => v(c.toLowerCase())).join(", ")})`);
  if (q.category.length) w.push(`list_has_any(categories, [${q.category.map((c) => v(c)).join(", ")}]::VARCHAR[])`);
  if (q.group.length) w.push(`category_group IN (${q.group.map((g) => v(g)).join(", ")})`);
  const has = { has_website: "websites", has_phone: "phones", has_email: "emails", has_socials: "socials" } as const;
  for (const [k, col] of Object.entries(has) as Array<[keyof typeof has, string]>) {
    if (q[k] !== undefined) w.push(q[k] ? `len(${col}) > 0` : `len(${col}) = 0`);
  }
  if (q.real_website !== undefined) w.push(q.real_website ? "domain IS NOT NULL" : "domain IS NULL");
  // Website audits and "new in N days" exist only for leads in the database; world files
  // have no audits yet and no history, so those filters match nothing (or everything).
  if (q.audited === true || q.pagespeed_max !== undefined || q.new_days !== undefined) w.push("FALSE");
  if (q.min_confidence !== undefined) w.push(`confidence >= ${v(q.min_confidence)}`);
  if (q.min_quality !== undefined) w.push(`quality_score >= ${v(q.min_quality)}`);
  let dist: string | null = null;
  if (q.lat !== undefined && q.lon !== undefined) {
    const la = v(q.lat), lo = v(q.lon);
    dist = DIST(la, lo);
    if (q.radius_km) {
      const r = q.radius_km;
      const dLat = r / 111, dLon = r / (111 * Math.max(0.01, Math.cos((q.lat * Math.PI) / 180)));
      w.push(`lat BETWEEN ${v(q.lat - dLat)} AND ${v(q.lat + dLat)}`);
      w.push(`lon BETWEEN ${v(q.lon - dLon)} AND ${v(q.lon + dLon)}`);
      w.push(`${dist} <= ${v(r * 1000)}`);
    }
  }
  return { where: w.length ? "WHERE " + w.join(" AND ") : "", params: p, dist };
}

const ROW_COLS = `id, name, name_norm, category, category_label, category_group, categories, brand, street, city, region,
  postcode, country, lat, lon, phones, websites, emails, socials, domain, opening_hours, operating_status, sources,
  source_count, quality_score, quality, release`;

async function run(sql: string, params: unknown[]): Promise<Record<string, unknown>[]> {
  const c = await (await db()).connect();
  try {
    return (await c.runAndReadAll(sql, params)).getRowObjectsJson();
  } finally {
    (c.closeSync ?? c.disconnectSync)?.call(c);
  }
}

const empty = (q: SearchQuery, t0: number): SearchResult => ({
  found: 0, page: q.page, perPage: q.per_page, ids: [], facets: {}, tookMs: Date.now() - t0, backend: "world",
  summary: { matching: 0, withPhone: 0, withWebsite: 0, realWebsite: 0, withEmail: 0, cities: 0, categories: 0 },
});

export async function worldSearch(q: SearchQuery, withSummary = true): Promise<SearchResult> {
  const t0 = Date.now();
  const from = source(q.country);
  if (!from) return empty(q, t0);
  const { where, params, dist } = worldWhere(q);
  const order =
    q.sort === "name" ? "name ASC, id" :
    q.sort === "distance" && dist ? `${dist} ASC, id` :
    q.q && q.sort === "relevance"
      ? `(name_norm = $1) DESC, starts_with(name_norm, $1) DESC, quality_score DESC, id`
      : "quality_score DESC, id";
  const offset = (q.page - 1) * q.per_page;

  // DuckDB runs one query per connection at a time; these run one after another.
  const rows = await run(`SELECT ${ROW_COLS} FROM ${from} ${where} ORDER BY ${order} LIMIT ${q.per_page} OFFSET ${offset}`, params);
  let found = offset + rows.length;
  let summary: Summary = { ...empty(q, t0).summary, matching: found };
  const facets: Record<string, Facet[]> = {};
  if (withSummary) {
    const [c] = await run(
      `SELECT count(*) AS n, count(*) FILTER (WHERE len(phones) > 0) AS phone, count(*) FILTER (WHERE len(websites) > 0) AS web,
              count(*) FILTER (WHERE domain IS NOT NULL) AS dom, count(*) FILTER (WHERE len(emails) > 0) AS email,
              count(DISTINCT lower(city)) AS cities, count(DISTINCT category) AS cats
       FROM ${from} ${where}`, params);
    found = Number(c.n);
    summary = {
      matching: found, withPhone: Number(c.phone), withWebsite: Number(c.web), realWebsite: Number(c.dom),
      withEmail: Number(c.email), cities: Number(c.cities), categories: Number(c.cats),
    };
    const fr = await run(
      `SELECT CASE WHEN GROUPING(country) = 0 THEN 'country' WHEN GROUPING(city) = 0 THEN 'city'
                   WHEN GROUPING(category_label) = 0 THEN 'category_label' ELSE 'category' END AS facet,
              coalesce(country, city, category_label, category) AS value, count(*) AS count
       FROM ${from} ${where}
       GROUP BY GROUPING SETS ((country), (city), (category_label), (category))
       HAVING coalesce(country, city, category_label, category) IS NOT NULL`, params);
    for (const r of fr) (facets[String(r.facet)] ??= []).push({ value: String(r.value), count: Number(r.count) });
    for (const k of Object.keys(facets)) facets[k] = facets[k].sort((a, b) => b.count - a.count).slice(0, 12);
  }
  const ids = await materialize(rows);
  return { found, summary, page: q.page, perPage: q.per_page, ids, facets, tookMs: Date.now() - t0, backend: "world" };
}

/**
 * Copy rows into Postgres so every lead feature works on them. Keeps first_seen, audits and
 * unlocks of rows copied before. Returns ids in result order, minus removed businesses.
 */
export async function materialize(rows: Record<string, unknown>[]): Promise<string[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => String(r.id));
  const { rows: sup } = await pool.query<{ place_id: string }>(
    "SELECT place_id FROM suppressions WHERE place_id = ANY($1)", [ids]);
  const gone = new Set(sup.map((s) => s.place_id));
  const keep = rows.filter((r) => !gone.has(String(r.id))).map((r): Record<string, unknown> => ({
    ...r,
    sources: typeof r.sources === "string" ? JSON.parse(r.sources) : r.sources ?? [],
    quality: typeof r.quality === "string" ? JSON.parse(r.quality) : r.quality ?? {},
  }));
  if (keep.length === 0) return [];
  await pool.query(
    `INSERT INTO places AS p (id, name, name_norm, category, category_label, category_group, categories, brand, street, city,
       region, postcode, country, lat, lon, phones, websites, emails, socials, domain, opening_hours, operating_status,
       sources, source_count, quality_score, quality, release)
     SELECT id, name, coalesce(name_norm, lower(name)), category, category_label, category_group, coalesce(categories, '{}'),
       brand, street, city, region, postcode, country, lat, lon, coalesce(phones, '{}'), coalesce(websites, '{}'),
       coalesce(emails, '{}'), coalesce(socials, '{}'), domain, opening_hours, operating_status, sources, source_count,
       quality_score, quality, release
     FROM jsonb_to_recordset($1::jsonb) AS x(id text, name text, name_norm text, category text, category_label text,
       category_group text, categories text[], brand text, street text, city text, region text, postcode text, country text,
       lat double precision, lon double precision, phones text[], websites text[], emails text[], socials text[], domain text,
       opening_hours text, operating_status text, sources jsonb, source_count smallint, quality_score smallint, quality jsonb,
       release text)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name, name_norm = EXCLUDED.name_norm, category = EXCLUDED.category,
       category_label = EXCLUDED.category_label, category_group = EXCLUDED.category_group, categories = EXCLUDED.categories,
       brand = EXCLUDED.brand, street = EXCLUDED.street, city = EXCLUDED.city, region = EXCLUDED.region,
       postcode = EXCLUDED.postcode, country = EXCLUDED.country, lat = EXCLUDED.lat, lon = EXCLUDED.lon,
       phones = EXCLUDED.phones, websites = EXCLUDED.websites, emails = EXCLUDED.emails, socials = EXCLUDED.socials,
       pagespeed_checked_at = CASE WHEN p.domain IS DISTINCT FROM EXCLUDED.domain THEN NULL ELSE p.pagespeed_checked_at END,
       domain = EXCLUDED.domain, opening_hours = EXCLUDED.opening_hours, operating_status = EXCLUDED.operating_status,
       sources = EXCLUDED.sources, source_count = EXCLUDED.source_count, quality_score = EXCLUDED.quality_score,
       quality = EXCLUDED.quality, release = EXCLUDED.release, last_seen = current_date, missed_releases = 0, updated_at = now()
     WHERE p.release IS DISTINCT FROM EXCLUDED.release`,
    // Postgres text cannot hold NUL characters; a few source records contain them.
    [JSON.stringify(keep).replace(/\\u0000/g, "")]);
  return keep.map((r) => String(r.id));
}

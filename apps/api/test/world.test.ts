/**
 * Rest-of-world search over a small synthetic Parquet file (fake test businesses).
 * The routing tests always run; the search tests need TEST_DATABASE_URL (see api.test.ts),
 * because results are copied into Postgres.
 */
import { mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { config } from "../src/config.js";
import { SearchQuery } from "../src/lib/search.js";
import { useWorld, worldWhere } from "../src/lib/world.js";

describe("world routing", () => {
  it("sends searches for countries outside the main markets to the world files", () => {
    Object.assign(config, { mainCountries: ["PK", "AE"], worldDir: "/tmp/world" });
    expect(useWorld(SearchQuery.parse({ country: "br" }))).toBe(true);
    expect(useWorld(SearchQuery.parse({ country: "BR,DE" }))).toBe(true);
    expect(useWorld(SearchQuery.parse({ country: "PK" }))).toBe(false);
    expect(useWorld(SearchQuery.parse({ country: "PK,BR" }))).toBe(false);
    expect(useWorld(SearchQuery.parse({}))).toBe(false);
    Object.assign(config, { mainCountries: [] });
    expect(useWorld(SearchQuery.parse({ country: "BR" }))).toBe(false);
  });
  it("binds every user value as a parameter", () => {
    const { where, params } = worldWhere(SearchQuery.parse({ q: "x' OR 1=1 --", city: "Rio", category: "dentist", min_quality: "50" }));
    expect(where).not.toContain("OR 1=1");
    expect(params).toEqual(["x' or 1=1 --", "rio", "dentist", 50]);
  });
  it("matches nothing for filters world files cannot answer", () => {
    expect(worldWhere(SearchQuery.parse({ new_days: "45" })).where).toContain("FALSE");
    expect(worldWhere(SearchQuery.parse({ audited: "false" })).where).toBe("");
  });
});

const DB = process.env.TEST_DATABASE_URL;
(DB ? describe : describe.skip)("world search", async () => {
  process.env.DATABASE_URL = DB;
  const dir = mkdtempSync(join(tmpdir(), "lv-world-"));
  const { pool } = await import("../src/lib/db.js");
  const { worldSearch } = await import("../src/lib/world.js");
  const ids: string[] = [];

  beforeAll(async () => {
    Object.assign(config, { mainCountries: ["PK"], worldDir: dir });
    mkdirSync(join(dir, "country=ZZ"));
    const { DuckDBInstance } = await import("@duckdb/node-api");
    const c = await (await DuckDBInstance.create(":memory:")).connect();
    await c.run(`COPY (
      SELECT 'lv_test' || lpad(i::VARCHAR, 9, '0') AS id, 'Test Dental ' || i AS name, 'test dental ' || i AS name_norm,
        CASE WHEN i % 2 = 0 THEN 'dentist' ELSE 'cafe' END AS category,
        CASE WHEN i % 2 = 0 THEN 'Dentist' ELSE 'Cafe' END AS category_label,
        CASE WHEN i % 2 = 0 THEN 'health_care' ELSE 'food_and_drink' END AS category_group,
        CASE WHEN i % 2 = 0 THEN ['health_care', 'dentist'] ELSE ['food_and_drink', 'cafe'] END AS categories,
        NULL::VARCHAR AS brand, i || ' Test Road' AS street, CASE WHEN i % 3 = 0 THEN 'Testopolis' ELSE 'Mocktown' END AS city,
        NULL::VARCHAR AS region, '00000' AS postcode, 10.0 + i / 1000.0 AS lat, 20.0 + i / 1000.0 AS lon,
        CASE WHEN i % 4 = 0 THEN [] ELSE ['+999 555 ' || lpad(i::VARCHAR, 4, '0')] END AS phones,
        CASE WHEN i % 5 = 0 THEN ['https://t' || i || '.example'] ELSE [] END AS websites,
        []::VARCHAR[] AS emails, []::VARCHAR[] AS socials, CASE WHEN i % 5 = 0 THEN 't' || i || '.example' END AS domain,
        NULL::VARCHAR AS opening_hours, NULL::VARCHAR AS operating_status,
        '[{"dataset":"overture","id":"fx","confidence":0.8}]' AS sources, 1 AS source_count, 0.8::REAL AS confidence,
        (i % 100)::SMALLINT AS quality_score, '{"phone":10}' AS quality, []::VARCHAR[] AS phone_keys, 'test-release' AS release
      FROM range(1, 201) t(i)) TO '${join(dir, "country=ZZ", "b0_0.parquet")}' (FORMAT parquet)`);
  });
  afterAll(async () => {
    await pool.query("DELETE FROM places WHERE id LIKE 'lv_test%'");
    await pool.end();
  });

  it("filters, counts and pages", async () => {
    const r = await worldSearch(SearchQuery.parse({ country: "zz", city: "testopolis", category: "dentist", per_page: "5" }));
    expect(r.backend).toBe("world");
    expect(r.found).toBe(33);                       // even multiples of 3 up to 200
    expect(r.ids).toHaveLength(5);
    expect(r.facets.city).toEqual([{ value: "Testopolis", count: 33 }]);
    expect(r.summary.realWebsite).toBe(6);          // multiples of 30
    ids.push(...r.ids);
  });
  it("copies results into Postgres for unlocks and lead pages", async () => {
    const { rows } = await pool.query("SELECT id, country, categories, sources->0->>'dataset' AS ds FROM places WHERE id = ANY($1)", [ids]);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({ country: "ZZ", categories: ["health_care", "dentist"], ds: "overture" });
  });
  it("searches by name and sorts best first", async () => {
    const r = await worldSearch(SearchQuery.parse({ country: "ZZ", q: "dental 19", sort: "quality" }));
    expect(r.found).toBe(11);                       // 19 and 190..199
    const { rows } = await pool.query("SELECT quality_score FROM places WHERE id = $1", [r.ids[0]]);
    expect(rows[0].quality_score).toBe(99);
  });
  it("returns nothing for a country with no file", async () => {
    const r = await worldSearch(SearchQuery.parse({ country: "QQ" }));
    expect(r.found).toBe(0);
  });
});

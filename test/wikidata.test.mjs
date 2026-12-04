// ptf-wikidata verify against a local stand-in for Wikidata: retries on 429/503.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const TOOL = fileURLToPath(new URL("../tools/ptf-wikidata.mjs", import.meta.url));

function library(ids) {
  const dir = mkdtempSync(join(tmpdir(), "ptf-wd-"));
  mkdirSync(join(dir, "elements"));
  writeFileSync(join(dir, "elements", "a.md"),
    `---\ntype: Learning Element\nabout:\n${ids.map((id) => `  - wikidata: ${id}\n    label: thing ${id}`).join("\n")}\n---\n# Core\n`);
  return dir;
}

/** Answers each item with `failures` errors (status, Retry-After 0) before the entity. */
async function server(failures, status = 429) {
  const seen = {};
  const srv = createServer((req, res) => {
    const id = req.url.match(/EntityData\/(Q\d+)\.json/)?.[1];
    if (!id) { res.writeHead(404).end(); return; }
    seen[id] = (seen[id] ?? 0) + 1;
    if (seen[id] <= failures) { res.writeHead(status, { "Retry-After": "0" }).end("slow down"); return; }
    res.writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify({ entities: { [id]: { id, labels: { en: { value: `thing ${id}` } } } } }));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { srv, seen, url: `http://127.0.0.1:${srv.address().port}` };
}

function run(url, dir) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [TOOL, "verify", dir], { env: { ...process.env, PTF_WIKIDATA_URL: url, PTF_WIKIDATA_PACE_MS: "0" } });
    let stdout = "", stderr = "";
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => (stderr += d));
    p.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

test("verify retries after 429 and 503 and then passes", async () => {
  for (const status of [429, 503]) {
    const { srv, seen, url } = await server(2, status);
    try {
      const r = await run(url, library(["Q1", "Q2"]));
      assert.equal(r.code, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /2 item\(s\) · 0 error\(s\), 0 warning\(s\)/);
      assert.match(r.stderr, new RegExp(`answered ${status}; retrying`));
      assert.deepEqual(seen, { Q1: 3, Q2: 3 });
    } finally { srv.close(); }
  }
});

test("verify gives up after the retries are used up", async () => {
  const { srv, seen, url } = await server(99);
  try {
    const r = await run(url, library(["Q1"]));
    assert.notEqual(r.code, 0);
    assert.match(r.stderr, /Wikidata answered 429 for Q1/);
    assert.equal(seen.Q1, 5);   // first attempt + 4 retries
  } finally { srv.close(); }
});

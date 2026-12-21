import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("result reader preserves partial failures, indexes large reports and pages without losing Unicode", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "matt-result-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "status.json");
  const read = (...args) => execFileSync(process.execPath, ["scripts/read-result.mjs", path, ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const results = [{ key: "standards", ok: true, structuredOutput: { verdict: "ISSUES",
    findings: [{ severity: "P1", title: "问题", evidence: "证据📌".repeat(1100) }] } },
  { key: "spec", ok: false, error: "offline" }];
  await writeFile(path, JSON.stringify({ state: "failed", workflow: {
    emits: [{ type: "pi-x-matt.stage-results", results }],
  } }));
  const summary = JSON.parse(read());
  assert.equal(summary.summaryOnly, true);
  assert.equal(summary.index[0].findings[0][2], "问题");
  assert.equal(JSON.parse(read("spec")).lanes[0].error, "offline");
  const pages = [read("standards", "1"), read("standards", "1", "2")];
  assert.ok(pages.every((page) => Buffer.byteLength(page) < 8000));
  const item = JSON.parse(pages.map((page) => page.split("\n")[1]).join("")).item;
  assert.deepEqual(item, results[0].structuredOutput.findings[0]);
  assert.throws(() => read("standards", "2"), /Unknown finding/);
  assert.throws(() => read("absent"), /Unknown lane/);
  assert.throws(() => read("", "1"), /Usage/);
  assert.throws(() => read("standards", "1", "3"), /Page out of range/);
});

test("large results retain the right summary across all six workflow shapes", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "matt-summary-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "status.json");
  const read = (...args) => execFileSync(process.execPath, ["scripts/read-result.mjs", path, ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const large = "x".repeat(8200);
  const receipt = { implementation: "COMPLETE", verification: "FAILED", passed: 0, total: 1 };
  for (const [key, fields] of Object.entries({
    research: { findings: [{ claim: "claim", evidence: large, sourceUrls: ["https://example.org"] }] },
    standards: { findings: [{ severity: "P1", title: "bug" }], verdict: "ISSUES" },
    implement: { status: "COMPLETE", residualRisks: ["risk"] },
    prototype: { status: "BUILT" }, scan: { status: "REPORTED" }, minimal: { status: "COMPLETE" },
  })) {
    const row = { key, ok: true, structuredOutput: { summary: large, ...fields } };
    const emits = [];
    if (key === "implement") {
      row.hostVerification = { ok: false, results: [{ ok: false, tail: "failed test" }] };
      emits.push({ type: "pi-x-matt.stage-results", receipt, results: [row] });
    }
    await writeFile(path, JSON.stringify({ state: "complete", workflow: { value: [row], emits } }));
    const summary = JSON.parse(read());
    assert.equal(summary.summaryOnly, true);
    assert.equal(summary.lanes[0].key, key);
    if (key === "research") assert.equal(summary.index[0].findings[0][2], "claim");
    if (key === "implement") {
      assert.deepEqual(summary.receipt, receipt);
      assert.equal(summary.verification.failed, 1);
      const full = [read(key), read(key, "all", "2")].map((v) => v.split("\n")[1]).join("");
      assert.deepEqual(JSON.parse(full).lanes[0], row);
    }
  }
  await writeFile(path, JSON.stringify({ state: "failed", error: "offline " + large }));
  assert.match(JSON.parse(read()).error, /^offline/);
  await writeFile(path, JSON.stringify({ state: "complete", workflow: { value: [
    { key: "scan", ok: true, structuredOutput: { summary: large.slice(0, 4000) } },
  ] } }));
  assert.throws(() => read("scan", "all", "2"), /Page out of range/);
});

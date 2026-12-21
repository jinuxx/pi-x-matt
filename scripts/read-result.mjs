import { readFile } from "node:fs/promises";
import { workflowReceipt, workflowResults } from "../lib/dispatch-runtime.mjs";

const [path, lane, finding, page = "1", ...extra] = process.argv.slice(2);
const positive = (value) => /^[1-9]\d*$/.test(value);
if (!path || lane === "" || extra.length || !positive(page) ||
    (finding !== undefined && finding !== "all" && !positive(finding))) {
  throw new Error("Usage: node read-result.mjs <status.json> [lane [all|finding-number [page]]]");
}
const status = JSON.parse(await readFile(path, "utf8"));
const rows = workflowResults(status);
const receipt = workflowReceipt(status);
const selected = rows.filter((row) => !lane || row.key === lane);
if (lane && !selected.length) throw new Error(`Unknown lane: ${lane}`);
const details = selected.map(({ key, ok, runId, structuredOutput, hostVerification, error }) =>
  ({ key, ok, runId, structuredOutput, hostVerification, error }));
let result = { state: status.state, error: status.error, receipt: receipt.receipt, lanes: details };
if (finding && finding !== "all") {
  const item = selected[0].structuredOutput?.findings?.[Number(finding) - 1];
  if (!item) throw new Error(`Unknown finding: ${finding}`);
  result = { state: status.state, lane, finding: Number(finding), item };
}

// Local output budget, not a host limit. Split serialized JSON only at code point boundaries.
const limit = 7600;
const preview = (text, size) => text && Array.from(text).slice(0, size).join("");
let text = JSON.stringify(result);
if (!lane && Buffer.byteLength(text) > limit) {
  const { verification } = receipt;
  const summary = {
    ...receipt, summaryOnly: true, error: preview(status.error, 240),
    lanes: receipt.lanes.map((row) => ({ ...row, error: preview(row.error, 160) })),
    verification: verification && { ok: verification.ok, error: preview(verification.error, 160),
      failed: verification.results.filter((r) => !r.ok).length, total: verification.results.length },
  };
  const index = rows.map(({ key, structuredOutput: output }) => ({
    key, summary: preview(output?.summary, 240),
    findings: output?.findings?.map(({ severity, title, claim }, i) =>
      [i + 1, severity, preview(title ?? claim, 100)]),
  }));
  text = JSON.stringify({ ...summary, index });
  if (Buffer.byteLength(text) > limit) text = JSON.stringify(summary);
}
const bytes = Buffer.from(text);
const pages = [];
for (let start = 0; start < bytes.length;) {
  let end = Math.min(start + limit, bytes.length);
  while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
  pages.push(bytes.toString("utf8", start, end));
  start = end;
}
if (Number(page) > pages.length) throw new Error("Page out of range");
if (pages.length > 1) console.log(`JSON fragment ${page}/${pages.length}`);
console.log(pages[Number(page) - 1]);

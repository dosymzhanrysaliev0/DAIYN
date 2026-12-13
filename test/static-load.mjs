import assert from "node:assert/strict";

const endpoint = new URL(process.env.DAIYN_PREVIEW_URL || "http://127.0.0.1:4175/");
assert.ok(["127.0.0.1", "localhost"].includes(endpoint.hostname), "Use the local preview.");
const manifest = await fetch(new URL("/data/manifest.json", endpoint)).then((response) => response.json());
assert.equal(manifest.buildMode, "private-preview");
const bankIds = new Set([...manifest.mandatorySubjectIds, ...manifest.combos[0]]);
const resources = [
  "/", "/styles.css", "/app.js", "/core.js", "/progress-store.js", "/data/manifest.json",
  "/data/exam-config.json", "/data/history-events.json",
  ...manifest.subjects.filter(({ id }) => bankIds.has(id)).map(({ file }) => `/data/${file}`),
];
assert.equal(resources.length, 13);

const concurrency = 16;
const requestCount = 1000;
const durations = [];
let transferredBytes = 0;
const started = performance.now();
await Promise.all(Array.from({ length: concurrency }, async (_, slot) => {
  for (let index = slot; index < requestCount; index += concurrency) {
    const resource = resources[index % resources.length];
    const requestedAt = performance.now();
    const response = await fetch(new URL(resource, endpoint), { signal: AbortSignal.timeout(5000) });
    const data = await response.arrayBuffer();
    assert.equal(response.status, 200, resource);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff", resource);
    assert.ok(data.byteLength > 0, resource);
    transferredBytes += data.byteLength;
    durations.push(performance.now() - requestedAt);
  }
}));
durations.sort((a, b) => a - b);
const p95 = durations[Math.ceil(durations.length * 0.95) - 1];
console.log(JSON.stringify({
  requestCount, concurrency, successful: durations.length, transferredBytes,
  elapsedMs: Math.round(performance.now() - started), p95Ms: Math.round(p95),
}));

// Path A: Tobler's own browser reader (js/osmsnapshot.js), run in Node, with every HTTP request logged.
// Usage: node profile-a.mjs <lon> <lat> <radius_km> [label]
const { osmSnapshot, forgetManifests } = await import(`${process.env.TOBLER || "../tobler"}/js/osmsnapshot.js`); // path to a pushpingeo/tobler checkout
const [lon, lat, rkm, label = "site"] = [+process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
const dLat = rkm / 111.32, dLon = rkm / (111.32 * Math.cos(lat * Math.PI / 180));
const box = [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
const KINDS = ["power line","substation","pipeline","wind turbine","main road","b road","railway","aerodrome","homes","school","health care","building","water body","watercourse"];
const log = []; const realFetch = globalThis.fetch; const t0 = performance.now();
globalThis.fetch = async (url, opts = {}) => {
  const s = performance.now(); const r = await realFetch(url, opts);
  const buf = await r.arrayBuffer(); const e = performance.now();
  log.push({ url: String(url).split("/osm/")[1], range: opts?.headers?.Range || opts?.headers?.range || null, status: r.status, bytes: buf.byteLength, start: s - t0, ms: e - s });
  return new Response(buf, { status: r.status, headers: r.headers });
};
async function once(tag) {
  log.length = 0; const s = performance.now();
  const res = await osmSnapshot({ markets: ["uk"], base: "https://data.asktobler.com/osm/", timeoutMs: 120000 })(KINDS, () => box);
  const total = performance.now() - s;
  const netMs = log.reduce((a, x) => a + x.ms, 0);
  // Wall time with a request in flight (overlapping requests counted once).
  const iv = log.map((x) => [x.start, x.start + x.ms]).sort((a, b) => a[0] - b[0]); let busy = 0, end = -1;
  for (const [a, b] of iv) { if (b > end) { busy += b - Math.max(a, end); end = b; } }
  const byGroup = {}; for (const x of log) { const g = (x.url.match(/\/(\w+)\.fgb/) || [, "manifest"])[1]; (byGroup[g] ??= { n: 0, bytes: 0, ms: 0 }); byGroup[g].n++; byGroup[g].bytes += x.bytes; byGroup[g].ms += x.ms; }
  const out = { tag, label, box, total_s: +(total / 1000).toFixed(2), requests: log.length, mb: +(log.reduce((a, x) => a + x.bytes, 0) / 1e6).toFixed(1),
    network_wall_s: +((busy) / 1000).toFixed(2), not_network_s: +((total - busy) / 1000).toFixed(2), median_request_ms: Math.round(log.map((x) => x.ms).sort((a, b) => a - b)[log.length >> 1]),
    features: res.elements.length, capped: res.capped, capped_kinds: res.capped_kinds, byGroup };
  (await import("fs")).appendFileSync("a-results.jsonl", JSON.stringify(out)+"\n"); return out;
}
await once("cold"); forgetManifests(); await once("warm");

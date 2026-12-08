const { osmSnapshot } = await import(`${process.env.TOBLER || "../tobler"}/js/osmsnapshot.js`); // path to a pushpingeo/tobler checkout
import fs from "fs";
const [lon, lat, rkm] = [-3.52, 55.886, 15];
const dLat = rkm / 111.32, dLon = rkm / (111.32 * Math.cos(lat * Math.PI / 180));
const box = [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
const KINDS = ["power line","substation","pipeline","wind turbine","main road","b road","railway","aerodrome","homes","school","health care","water body","watercourse"];
const r = await osmSnapshot({ markets: ["uk"], base: "https://data.asktobler.com/osm/", timeoutMs: 120000 })(KINDS, () => box);
fs.writeFileSync("a-ids.json", JSON.stringify({ box, ids: r.elements.map((e) => `${e.type}/${e.id}`) }));

// Film one conversation from the replay page as an MP4 (for the lab site) and a GIF (where video won't autoplay).
// The page's clock is virtual: this steps it frame by frame and takes a still each time, so the clip is smooth
// whatever the machine, and nothing depends on a tab staying in front.
//
//   node scripts/conv-film.mjs --label=smoke --run=D/r1/39102.json [--speed=2] [--fps=24] [--chrome=/path/to/chrome]
//
// Needs ffmpeg and a Chrome or Chromium. Writes eval/conv-runs/<label>/clips/<arm>-r<k>-<site>.mp4 and .gif.
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const label = arg("label"), run = arg("run");
if (!label || !run) throw new Error("Usage: node scripts/conv-film.mjs --label=<run set> --run=<arm>/r<k>/<site>.json");
const speed = +arg("speed", "2"), fps = +arg("fps", "24");
const chrome = arg("chrome", ["/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync));

let chromium;
try { ({ chromium } = await import("playwright-core")); } catch {
  try { ({ chromium } = await import("playwright")); } catch { throw new Error("Needs playwright-core: npm i -D playwright-core"); }
}

// A small static server for the lab folder, so the page loads as it does on the site.
const root = resolve(".");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  const p = join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" });
  res.end(readFileSync(p));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

const outDir = `eval/conv-runs/${label}/clips`;
mkdirSync(outDir, { recursive: true });
const name = run.replace(/\.json$/, "").replace(/\//g, "-");
const frames = join(tmpdir(), `conv-film-${process.pid}`);
mkdirSync(frames, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, headless: true });
try {
  // 540×675 CSS pixels at 2× = 1080×1350, a 4:5 clip that suits LinkedIn's feed and the lab's notes.
  const page = await browser.newPage({ viewport: { width: 540, height: 675 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${server.address().port}/conv-replay.html?film=1&label=${encodeURIComponent(label)}&run=${encodeURIComponent(run)}`);
  await page.evaluate(() => window.__replay.ready);
  const dur = await page.evaluate(() => window.__replay.duration());
  if (!dur) throw new Error("The page found nothing to play for that run.");
  const n = Math.ceil((dur / speed) * fps);
  console.log(`${run}: ${dur.toFixed(1)} s of replay at ${speed}× is a ${(n / fps).toFixed(1)} s clip, ${n} frames`);
  for (let f = 0; f <= n; f++) {
    await page.evaluate((x) => window.__replay.seek(x), (f / fps) * speed);
    await page.screenshot({ path: join(frames, `f${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 90 });
  }
} finally {
  await browser.close();
  server.close();
}

const input = ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(frames, "f%05d.jpg")];
execFileSync("ffmpeg", [...input, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${outDir}/${name}.mp4`]);
execFileSync("ffmpeg", [...input, "-vf", "fps=12,scale=540:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer", `${outDir}/${name}.gif`]);
rmSync(frames, { recursive: true, force: true });
for (const ext of ["mp4", "gif"]) console.log(`${outDir}/${name}.${ext}  ${(statSync(`${outDir}/${name}.${ext}`).size / 1e6).toFixed(1)} MB`);

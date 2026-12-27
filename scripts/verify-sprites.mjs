#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let failures = 0;

function pass(msg) {
  console.log(`[PASS] ${msg}`);
}

function fail(msg) {
  failures += 1;
  console.error(`[FAIL] ${msg}`);
}

function skip(msg) {
  console.log(`[SKIP] ${msg}`);
}

function parseSetIds(src, constName) {
  const re = new RegExp(`export const ${constName}\\s*=\\s*new Set<FormId>\\(\\[([\\s\\S]*?)\\]\\);`);
  const match = src.match(re);
  if (!match) return null;
  return [...match[1].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
}

function parseAnchorMap(src, constName) {
  const re = new RegExp(`export const ${constName}[^=]*=\\s*\\{([\\s\\S]*?)\\};`);
  const match = src.match(re);
  if (!match) return null;
  const out = {};
  const rowRe = /([a-z0-9_]+):\s*(null|\{\s*u:\s*([\d.]+),\s*v:\s*([\d.]+),\s*cheekSpan:\s*([\d.]+),\s*eyeMinV:\s*([\d.]+),\s*eyeMaxV:\s*([\d.]+)\s*\})/g;
  for (const m of match[1].matchAll(rowRe)) {
    out[m[1]] = m[2] === 'null'
      ? null
      : {
          u: Number(m[3]),
          v: Number(m[4]),
          cheekSpan: Number(m[5]),
          eyeMinV: Number(m[6]),
          eyeMaxV: Number(m[7]),
        };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Check 1: Sprite existence, 1:1 dimensions, anchor opacity, & fullbody fringe
// ---------------------------------------------------------------------------
const metaSrc = fs.readFileSync(path.join(ROOT, 'src/core/spriteMeta.ts'), 'utf8');
const happyIds = parseSetIds(metaSrc, 'FORMS_WITH_HAPPY_SPRITE') ?? [];
const fullbodyIds = parseSetIds(metaSrc, 'FORMS_WITH_FULLBODY_SPRITE') ?? [];
const fullbodyHappyIds = parseSetIds(metaSrc, 'FORMS_WITH_FULLBODY_HAPPY_SPRITE') ?? [];
const baseAnchors = parseAnchorMap(metaSrc, 'FORM_FACE_ANCHORS') ?? {};
const fullbodyAnchors = parseAnchorMap(metaSrc, 'FULLBODY_FACE_ANCHORS') ?? {};

const payload = {
  spritesDir: path.join(ROOT, 'public/sprites'),
  happyIds,
  fullbodyIds,
  fullbodyHappyIds,
  baseAnchors,
  fullbodyAnchors,
};

const pyScript = `
import json, os, sys
from PIL import Image

cfg = json.loads(sys.argv[1])
sd = cfg["spritesDir"]
errors = []
checks = []

def load_rgba(fn):
    p = os.path.join(sd, fn)
    if not os.path.exists(p):
        errors.append(f"Missing sprite: {fn}")
        return None
    return Image.open(p).convert("RGBA")

def check_anchor(label, im, anc):
    if anc is None:
        return
    u, v = anc["u"], anc["v"]
    if not (0 < u < 1 and 0 < v < 1 and anc["eyeMinV"] < anc["eyeMaxV"]):
        errors.append(f"Invalid anchor bounds for {label}: {anc}")
        return
    w, h = im.size
    cx, cy = int(round(u * w)), int(round((1.0 - v) * h))
    max_a = 0
    for dy in range(-2, 3):
        yy = max(0, min(h - 1, cy + dy))
        for dx in range(-2, 3):
            xx = max(0, min(w - 1, cx + dx))
            a = im.getpixel((xx, yy))[3]
            if a > max_a:
                max_a = a
    if max_a < 200:
        errors.append(f"Anchor {label} ({u:.3f},{v:.3f}) lands on transparent area (max alpha={max_a})")
    else:
        checks.append(f"anchor:{label}")

# Base sprites & anchors
for fid, anc in cfg["baseAnchors"].items():
    im = load_rgba(f"{fid}.webp")
    if im is not None:
        check_anchor(fid, im, anc)

# Happy sprites exact 1:1 dimensions
for fid in cfg["happyIds"]:
    base_im = load_rgba(f"{fid}.webp")
    happy_im = load_rgba(f"{fid}_happy.webp")
    if base_im is not None and happy_im is not None:
        if base_im.size != happy_im.size:
            errors.append(f"Dimension mismatch: {fid}.webp {base_im.size} vs {fid}_happy.webp {happy_im.size}")
        else:
            checks.append(f"happy1to1:{fid}")

# Fullbody sprites fringe check (< 2.5% bright semi-transparent pixels) & anchors
for fid in cfg["fullbodyIds"]:
    fb = load_rgba(f"{fid}_fullbody.webp")
    if fb is None:
        continue
    check_anchor(f"{fid}_fullbody", fb, cfg["fullbodyAnchors"].get(fid))
    w, h = fb.size
    px = fb.load()
    semi = bright = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if 10 < a <= 240:
                semi += 1
                if r > 205 and g > 205 and b > 205:
                    bright += 1
    pct = 100.0 * bright / max(1, semi)
    if pct >= 2.5:
        errors.append(f"Bright halo fringe too high on {fid}_fullbody.webp: {pct:.2f}% ({bright}/{semi})")
    else:
        checks.append(f"fringe:{fid}_fullbody={pct:.2f}%")

# Fullbody happy 1:1 dimensions
for fid in cfg["fullbodyHappyIds"]:
    fb = load_rgba(f"{fid}_fullbody.webp")
    fbh = load_rgba(f"{fid}_fullbody_happy.webp")
    if fb is not None and fbh is not None:
        if fb.size != fbh.size:
            errors.append(f"Dimension mismatch: {fid}_fullbody.webp {fb.size} vs _happy {fbh.size}")
        else:
            checks.append(f"fbhappy1to1:{fid}")

print(json.dumps({"checks": checks, "errors": errors}))
`;

try {
  const rawOut = execFileSync('python3', ['-c', pyScript, JSON.stringify(payload)], {
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  });
  const res = JSON.parse(rawOut);
  if (res.errors.length > 0) {
    for (const err of res.errors) fail(err);
  } else {
    const fringeSummary = res.checks.filter((c) => c.startsWith('fringe:')).join(', ');
    pass(
      `All ${Object.keys(baseAnchors).length} base sprites, ${happyIds.length} happy sprites, ${fullbodyIds.length} fullbody sprites, and ${fullbodyHappyIds.length} fullbody happy sprites verified (${fringeSummary})`,
    );
  }
} catch (err) {
  fail(`Sprite pixel QA pass failed to run: ${err instanceof Error ? err.message : String(err)}`);
}

// ---------------------------------------------------------------------------
// Check 2: Zero stale v2.2.1 / v2.2.2 strings in src/, electron/, index.html
// ---------------------------------------------------------------------------
function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else if (entry.isFile()) results.push(full);
  }
  return results;
}

const staleHits = [];
const staleRe = /v?2\.2\.[12]\b/;
const versionTargets = [
  ...walkFiles(path.join(ROOT, 'src')),
  ...walkFiles(path.join(ROOT, 'electron')),
  path.join(ROOT, 'index.html'),
];
for (const file of versionTargets) {
  if (!fs.existsSync(file)) continue;
  const rel = path.relative(ROOT, file);
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (staleRe.test(line)) {
      staleHits.push(`${rel}:${idx + 1}: ${line.trim()}`);
    }
  });
}
if (staleHits.length > 0) {
  fail(`Found stale version strings:\n  ${staleHits.join('\n  ')}`);
} else {
  pass('Zero stale v2.2.1/v2.2.2 version strings in src/, electron/, index.html');
}

// ---------------------------------------------------------------------------
// Check 3: app.asar slim packaging check (when win-unpacked exists)
// ---------------------------------------------------------------------------
const asarPath = path.join(ROOT, 'release/win-unpacked/resources/app.asar');
if (fs.existsSync(asarPath)) {
  const sizeBytes = fs.statSync(asarPath).size;
  const sizeMB = sizeBytes / (1024 * 1024);
  const buf = fs.readFileSync(asarPath);
  const headerLen = buf.readUInt32LE(12);
  const headerJson = JSON.parse(buf.subarray(16, 16 + headerLen).toString('utf8'));

  const badEntries = [];
  function scan(node, prefix = '') {
    for (const [k, v] of Object.entries(node.files ?? {})) {
      const p = prefix ? `${prefix}/${k}` : k;
      if (k === 'node_modules') {
        badEntries.push(p);
      } else if (v.files) {
        scan(v, p);
      } else if (p.endsWith('.map')) {
        badEntries.push(p);
      }
    }
  }
  scan(headerJson);

  if (sizeMB >= 18) {
    fail(`app.asar exceeds 18 MB slim target: ${sizeMB.toFixed(2)} MB`);
  } else {
    pass(`app.asar slim size verified: ${sizeMB.toFixed(2)} MB (< 18 MB)`);
  }

  if (badEntries.length > 0) {
    fail(`app.asar contains disallowed node_modules or .map entries: ${badEntries.slice(0, 10).join(', ')}`);
  } else {
    pass('app.asar contains zero node_modules and zero .map files');
  }
} else {
  skip('release/win-unpacked/resources/app.asar not present yet (will verify after build:win)');
}

if (failures > 0) {
  console.error(`\n[verify-sprites] FAILED with ${failures} error(s).`);
  process.exit(1);
}
console.log('\n[verify-sprites] All checks passed!');

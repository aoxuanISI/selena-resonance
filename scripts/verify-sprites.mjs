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
// Check 1: Sprite existence, 1:1 dimensions, anchor opacity, fringe & chibi sheets
// ---------------------------------------------------------------------------
const metaSrc = fs.readFileSync(path.join(ROOT, 'src/core/spriteMeta.ts'), 'utf8');
const happyIds = parseSetIds(metaSrc, 'FORMS_WITH_HAPPY_SPRITE') ?? [];
const fullbodyIds = parseSetIds(metaSrc, 'FORMS_WITH_FULLBODY_SPRITE') ?? [];
const fullbodyHappyIds = parseSetIds(metaSrc, 'FORMS_WITH_FULLBODY_HAPPY_SPRITE') ?? [];
const chibiWalkIds = parseSetIds(metaSrc, 'FORMS_WITH_CHIBI_WALK') ?? [];
const baseAnchors = parseAnchorMap(metaSrc, 'FORM_FACE_ANCHORS') ?? {};
const fullbodyAnchors = parseAnchorMap(metaSrc, 'FULLBODY_FACE_ANCHORS') ?? {};

const payload = {
  spritesDir: path.join(ROOT, 'public/sprites'),
  happyIds,
  fullbodyIds,
  fullbodyHappyIds,
  chibiWalkIds,
  baseAnchors,
  fullbodyAnchors,
};

const pyScript = `
import json, os, sys
from PIL import Image, ImageChops, ImageFilter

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

def check_happy_pair(label, base_im, happy_im):
    if base_im.size != happy_im.size:
        errors.append(f"Dimension mismatch: {label} {base_im.size} vs happy {happy_im.size}")
        return False
    w, h = base_im.size
    bp = base_im.load()
    hp = happy_im.load()
    alpha_union = ImageChops.lighter(base_im.split()[3], happy_im.split()[3]).point(lambda v: 255 if v > 0 else 0)
    sw, sh = max(1, (w + 3) // 4), max(1, (h + 3) // 4)
    # 4x4 BOX average maps even a single opaque pixel (255/16 ~= 15) to > 0; MaxFilter(9) ~= 16px radius
    near_opaque = alpha_union.resize((sw, sh), Image.BOX).point(lambda v: 255 if v > 0 else 0).filter(ImageFilter.MaxFilter(9)).resize((w, h), Image.NEAREST)
    npix = near_opaque.load()
    alpha_diff = 0
    transp_rgb = 0
    far_transp_rgb = 0
    for y in range(h):
        for x in range(w):
            r1, g1, b1, a1 = bp[x, y]
            r2, g2, b2, a2 = hp[x, y]
            if abs(a1 - a2) > 15:
                alpha_diff += 1
            if a1 == 0 and a2 == 0 and max(abs(r1 - r2), abs(g1 - g2), abs(b1 - b2)) > 20:
                transp_rgb += 1
                if npix[x, y] == 0:
                    far_transp_rgb += 1
    if alpha_diff > 150:
        errors.append(f"Happy sprite alpha mismatch (shift/ghosting risk) on {label}: {alpha_diff}px (> 150)")
        return False
    if far_transp_rgb > 0 or transp_rgb > 1000:
        errors.append(f"Happy sprite transparent-pixel RGB leak on {label}: total={transp_rgb}px (max 1000), far(>16px)={far_transp_rgb}px (max 0)")
        return False
    return True

# Happy sprites exact 1:1 dimensions + zero alpha/transparent-RGB drift
for fid in cfg["happyIds"]:
    base_im = load_rgba(f"{fid}.webp")
    happy_im = load_rgba(f"{fid}_happy.webp")
    if base_im is not None and happy_im is not None:
        if check_happy_pair(f"{fid}.webp", base_im, happy_im):
            checks.append(f"happy1to1:{fid}")

# Fullbody sprites: smart fringe check (catches foggy halos like v2.2.2 draco_beast_1 while allowing crisp white hair edges) + chroma residue + anchors
for fid in cfg["fullbodyIds"]:
    fb = load_rgba(f"{fid}_fullbody.webp")
    if fb is None:
        continue
    check_anchor(f"{fid}_fullbody", fb, cfg["fullbodyAnchors"].get(fid))
    w, h = fb.size
    px = fb.load()
    semi = bright = gkey = mkey = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if 10 < a <= 240:
                semi += 1
                if r > 205 and g > 205 and b > 205:
                    bright += 1
            if a > 20:
                if g > 140 and g > r * 1.35 and g > b * 1.35:
                    gkey += 1
                if r > 140 and b > 140 and r > g * 1.35 and b > g * 1.35:
                    mkey += 1
    pct = 100.0 * bright / max(1, semi)
    chroma_pct = 100.0 * max(gkey, mkey) / max(1, semi)
    if bright > 1200 and pct >= 2.5:
        errors.append(f"Bright halo fringe too high on {fid}_fullbody.webp: {pct:.2f}% ({bright}/{semi})")
    elif chroma_pct >= 2.5:
        errors.append(f"Chroma key residue too high on {fid}_fullbody.webp: {chroma_pct:.2f}% ({max(gkey, mkey)}/{semi})")
    else:
        checks.append(f"fringe:{fid}_fullbody={pct:.2f}%({bright}px,cr={chroma_pct:.2f}%)")

# Fullbody happy 1:1 dimensions + zero alpha/transparent-RGB drift
for fid in cfg["fullbodyHappyIds"]:
    fb = load_rgba(f"{fid}_fullbody.webp")
    fbh = load_rgba(f"{fid}_fullbody_happy.webp")
    if fb is not None and fbh is not None:
        if check_happy_pair(f"{fid}_fullbody.webp", fb, fbh):
            checks.append(f"fbhappy1to1:{fid}")

# Chibi 4-frame sheets: strictly 1024x256, 4 non-empty 256x256 cells, clean edges
for fid in cfg["chibiWalkIds"]:
    ch = load_rgba(f"chibi/{fid}_walk.webp")
    if ch is None:
        continue
    w, h = ch.size
    if (w, h) != (1024, 256):
        errors.append(f"Chibi sheet size mismatch on chibi/{fid}_walk.webp: {w}x{h} (expected 1024x256)")
        continue
    px = ch.load()
    semi = bright = gkey = mkey = 0
    empty_cells = []
    for f in range(4):
        opaque = 0
        for y in range(256):
            for x in range(f * 256, (f + 1) * 256):
                r, g, b, a = px[x, y]
                if a > 20:
                    opaque += 1
                if 10 < a <= 240:
                    semi += 1
                    if r > 205 and g > 205 and b > 205:
                        bright += 1
                    if g > 140 and g > r * 1.35 and g > b * 1.35:
                        gkey += 1
                    if r > 140 and b > 140 and r > g * 1.35 and b > g * 1.35:
                        mkey += 1
        if opaque < 4000:
            empty_cells.append(f"frame{f}={opaque}px")
    chroma_pct = 100.0 * max(gkey, mkey) / max(1, semi)
    if empty_cells:
        errors.append(f"Sparse/empty frame(s) on chibi/{fid}_walk.webp: {', '.join(empty_cells)}")
    elif bright > 1200:
        errors.append(f"Bright halo fringe too high on chibi/{fid}_walk.webp: {bright}px")
    elif chroma_pct >= 2.0:
        errors.append(f"Chroma key residue too high on chibi/{fid}_walk.webp: {chroma_pct:.2f}%")
    else:
        checks.append(f"chibi:{fid}(bf={bright}px,cr={chroma_pct:.2f}%)")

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
    const chibiSummary = res.checks.filter((c) => c.startsWith('chibi:')).join(', ');
    pass(
      `All ${Object.keys(baseAnchors).length} base sprites, ${happyIds.length} happy sprites, ${fullbodyIds.length} fullbody sprites, ${fullbodyHappyIds.length} fullbody happy sprites, and ${chibiWalkIds.length} chibi walk sheets verified (${fringeSummary}; ${chibiSummary})`,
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
const staleRe = /v?2\.(?:2\.[12]|3\.0|4\.[01]|5\.0)\b/;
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
  pass('Zero stale v2.2.1/v2.2.2/v2.3.0/v2.4.0/v2.4.1/v2.5.0 version strings in src/, electron/, index.html');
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

// ---------------------------------------------------------------------------
// Check 4: Bundled official voice audio integrity (Opus .ogg + manifest QA)
// ---------------------------------------------------------------------------
const bundledPath = path.join(ROOT, 'src/core/bundledVoices.ts');
if (!fs.existsSync(bundledPath)) {
  fail('Missing src/core/bundledVoices.ts');
} else {
  const bvSrc = fs.readFileSync(bundledPath, 'utf8');
  const mapMatch = bvSrc.match(/export const BUNDLED_VOICE_MAP[^=]*=\s*\{([\s\S]*?)\};/);
  if (!mapMatch) {
    fail('Could not parse BUNDLED_VOICE_MAP in src/core/bundledVoices.ts');
  } else {
    const entryRe = /'([^']+)':\s*\{([^}]*)\}/g;
    const entries = new Map();
    const uniqueFiles = new Set();
    let voiceErrors = 0;

    for (const m of mapMatch[1].matchAll(entryRe)) {
      const key = m[1];
      const body = m[2];
      const zhM = body.match(/zh:\s*'([^']+)'/);
      const jpM = body.match(/jp:\s*'([^']+)'/);
      const rec = { zh: zhM?.[1] ?? null, jp: jpM?.[1] ?? null };
      entries.set(key, rec);
      for (const rel of [rec.zh, rec.jp]) {
        if (!rel) continue;
        if (!rel.startsWith('./voices/') || !rel.endsWith('.ogg')) {
          fail(`Unexpected bundled voice path for ${key}: ${rel}`);
          voiceErrors += 1;
          continue;
        }
        uniqueFiles.add(rel);
      }
    }

    let totalBytes = 0;
    for (const rel of uniqueFiles) {
      const abs = path.join(ROOT, 'public', rel.slice(2));
      if (!fs.existsSync(abs)) {
        fail(`Missing bundled voice file: public/${rel.slice(2)}`);
        voiceErrors += 1;
        continue;
      }
      const st = fs.statSync(abs);
      if (st.size <= 400) {
        fail(`Bundled voice file too small (${st.size}B): ${rel}`);
        voiceErrors += 1;
        continue;
      }
      const fd = fs.openSync(abs, 'r');
      const magic = Buffer.alloc(4);
      fs.readSync(fd, magic, 0, 4, 0);
      fs.closeSync(fd);
      if (magic.toString('ascii') !== 'OggS') {
        fail(`Invalid OggS magic header on ${rel}`);
        voiceErrors += 1;
        continue;
      }
      totalBytes += st.size;
    }

    const selenaExpect = [
      ['tempest', 77],
      ['capriccio', 77],
      ['pianissimo', 82],
    ];
    for (const [fid, cnt] of selenaExpect) {
      for (let i = 1; i <= cnt; i++) {
        const key = `${fid}-${String(i).padStart(2, '0')}`;
        const rec = entries.get(key);
        if (!rec || !rec.zh || !rec.jp) {
          fail(`Selena bilingual voice missing zh/jp for ${key}`);
          voiceErrors += 1;
        }
      }
    }

    const fgoExpect = {
      melusine_lancer_12: 56,
      melusine_lancer_3: 54,
      melusine_ruler_12: 69,
      melusine_ruler_3: 61,
      draco_12: 87,
      draco_3: 89,
    };
    let fgoTotal = 0;
    for (const [bank, cnt] of Object.entries(fgoExpect)) {
      const prefix = `fgo:${bank}:`;
      let found = 0;
      for (const [key, rec] of entries.entries()) {
        if (key.startsWith(prefix)) {
          if (!rec.jp) {
            fail(`FGO voice missing jp audio for ${key}`);
            voiceErrors += 1;
          }
          found += 1;
        }
      }
      if (found !== cnt) {
        fail(`FGO bank ${bank} count mismatch: ${found} (expected ${cnt})`);
        voiceErrors += 1;
      }
      fgoTotal += found;
    }

    if (entries.size < 652) {
      fail(`BUNDLED_VOICE_MAP entry count too low: ${entries.size} (expected >= 652)`);
      voiceErrors += 1;
    }

    if (voiceErrors === 0) {
      const sizeMB = totalBytes / (1024 * 1024);
      pass(
        `Verified ${entries.size} official voice entries (${uniqueFiles.size} unique Opus .ogg files, ${sizeMB.toFixed(2)} MB; Selena 236x2 CN+JP, FGO ${fgoTotal} JP)`,
      );
    }
  }
}

if (failures > 0) {
  console.error(`\n[verify-sprites] FAILED with ${failures} error(s).`);
  process.exit(1);
}
console.log('\n[verify-sprites] All checks passed!');

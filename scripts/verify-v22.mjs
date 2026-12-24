#!/usr/bin/env node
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

/**
 * Strip JS/TS block and line comments for static import inspection.
 */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

/**
 * Recursively collect all files under a directory.
 */
function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Check 1: Zero static `three` or `engine/SelenaScene` imports in 2D / overlay
// ---------------------------------------------------------------------------
const zero3DImportTargets = [
  'src/components/SpriteStage2D.tsx',
  'src/core/spriteMeta.ts',
  'src/components/PetOverlay.tsx',
];

const STATIC_THREE_RE =
  /^\s*(?:import|export)\b[^;\n]*(?:\bfrom\s+)?['"](?:three(?:\/[^'"]*)?|[^'"]*engine\/SelenaScene(?:\.[tj]sx?)?)['"]/gm;

for (const relPath of zero3DImportTargets) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    fail(`Missing expected file: ${relPath}`);
    continue;
  }
  const raw = fs.readFileSync(absPath, 'utf8');
  const cleaned = stripComments(raw);
  const matches = cleaned.match(STATIC_THREE_RE);
  if (matches && matches.length > 0) {
    fail(
      `${relPath} contains disallowed static Three.js / SelenaScene import(s): ${matches
        .map((m) => m.trim())
        .join(' | ')}`,
    );
  } else {
    pass(`${relPath} has zero static 'three' or 'engine/SelenaScene' imports`);
  }
}

// ---------------------------------------------------------------------------
// Check 2: Zero `'procedural'` or `palette3D` leftovers in src/
// ---------------------------------------------------------------------------
const srcFiles = walkFiles(path.join(ROOT, 'src'));
const proceduralHits = [];
const palette3DHits = [];

const PROCEDURAL_RE = /['"`]procedural['"`]/;
const PALETTE3D_RE = /\bpalette3D\b/;

for (const absPath of srcFiles) {
  const relPath = path.relative(ROOT, absPath);
  const lines = fs.readFileSync(absPath, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (PROCEDURAL_RE.test(line)) {
      proceduralHits.push(`${relPath}:${idx + 1}: ${line.trim()}`);
    }
    if (PALETTE3D_RE.test(line)) {
      palette3DHits.push(`${relPath}:${idx + 1}: ${line.trim()}`);
    }
  });
}

if (proceduralHits.length > 0) {
  fail(`Found 'procedural' leftover(s) in src/:\n  ${proceduralHits.join('\n  ')}`);
} else {
  pass(`Zero 'procedural' leftovers across ${srcFiles.length} file(s) in src/`);
}

if (palette3DHits.length > 0) {
  fail(`Found palette3D leftover(s) in src/:\n  ${palette3DHits.join('\n  ')}`);
} else {
  pass(`Zero palette3D leftovers across ${srcFiles.length} file(s) in src/`);
}

// ---------------------------------------------------------------------------
// Check 3: Bundle split verification (if dist/assets/ exists)
// ---------------------------------------------------------------------------
const distAssetsDir = path.join(ROOT, 'dist', 'assets');
if (!fs.existsSync(distAssetsDir)) {
  skip('dist/assets/ not found — run `npm run build` first to verify lazy-loaded 3D chunks');
} else {
  const assetFiles = fs.readdirSync(distAssetsDir);
  const indexChunks = assetFiles.filter((f) => /^index-.*\.js$/.test(f));
  const threeChunks = assetFiles.filter(
    (f) => /^three-vendor-.*\.js$/.test(f) || /^engine-3d-.*\.js$/.test(f),
  );

  if (threeChunks.length === 0) {
    fail(
      `Expected split 3D chunk (three-vendor-*.js or engine-3d-*.js) in dist/assets/, found: ${assetFiles.join(', ')}`,
    );
  } else {
    pass(`Found split 3D chunk(s) in dist/assets/: ${threeChunks.join(', ')}`);
  }

  if (indexChunks.length === 0) {
    fail(`Expected main entry chunk index-*.js in dist/assets/, found: ${assetFiles.join(', ')}`);
  } else {
    // Match static ESM imports (e.g. `import{...}from"./three-vendor-..."` or `import"./three-vendor-..."`),
    // while allowing lazy dynamic `import("./Stage3D-...")`.
    const STATIC_3D_CHUNK_IMPORT_RE =
      /\bimport(?!\s*\()(?:\s*[^('";\n]*\bfrom)?\s*['"][^'"]*(?:three-vendor|engine-3d|Stage3D)[^'"]*['"]/g;

    for (const chunkName of indexChunks) {
      const content = fs.readFileSync(path.join(distAssetsDir, chunkName), 'utf8');
      if (content.includes('WebGLRenderer')) {
        fail(`Main entry chunk ${chunkName} still contains "WebGLRenderer" — Three.js is not lazy-loaded!`);
      } else {
        pass(`Main entry chunk ${chunkName} does NOT contain "WebGLRenderer" (Three.js is lazy-loaded)`);
      }

      const staticImports = content.match(STATIC_3D_CHUNK_IMPORT_RE);
      if (staticImports && staticImports.length > 0) {
        fail(
          `Main entry chunk ${chunkName} eagerly imports 3D chunk(s): ${staticImports
            .map((m) => m.trim())
            .join(' | ')}`,
        );
      } else {
        pass(`Main entry chunk ${chunkName} has zero static imports of three-vendor/engine-3d/Stage3D`);
      }
    }
  }

  const distIndexHtml = path.join(ROOT, 'dist', 'index.html');
  if (fs.existsSync(distIndexHtml)) {
    const html = fs.readFileSync(distIndexHtml, 'utf8');
    const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
    const badPreloads = linkTags.filter(
      (tag) =>
        /\brel\s*=\s*["']modulepreload["']/i.test(tag) &&
        /(?:three-vendor|engine-3d|Stage3D)/i.test(tag),
    );
    if (badPreloads.length > 0) {
      fail(
        `dist/index.html eagerly modulepreloads 3D chunk(s): ${badPreloads.join(' | ')}`,
      );
    } else {
      pass('dist/index.html has zero modulepreload links for three-vendor/engine-3d/Stage3D');
    }
  }
}

if (failures > 0) {
  console.error(`\nv2.2 verification failed with ${failures} error(s).`);
  process.exit(1);
}

console.log('\nv2.2 verification passed.');

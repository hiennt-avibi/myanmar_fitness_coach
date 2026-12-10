#!/usr/bin/env node
// Dev-only tracer: JPG (white background) → tight SVG paths. Do not add sharp/potrace to package.json.
//
// Measured fills are written into this comment after a successful run:
//   orange (MY + M mark): #F68426  (median of non-white orange pixels in 54 + 53)
//   ink (FITNESS, light theme): #272726  (median of non-white ink pixels in 53)
//
// Run (no lockfile change; sharp/potrace live in gitignored output/brand-npx):
//   npm install --prefix output/brand-npx --no-save --no-package-lock sharp potrace
//   node scripts/brand/trace-logo.cjs
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');

const root = path.resolve(__dirname, '../..');
const sourceDir = path.join(root, 'docs/brand/source');
const publicBrand = path.join(root, 'public/brand');
const docsBrand = path.join(root, 'docs/brand');
const qaDir = path.join(root, 'output/brand-trace');

const MARK_JPG = path.join(sourceDir, '54-mark.jpg');
const LOCKUP_JPG = path.join(sourceDir, '53-lockup.jpg');

function hex(n) { return n.toString(16).padStart(2, '0'); }
function toHex({ r, g, b }) { return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase(); }
function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}
function dist(a, b) {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}
function loadDevDep(name) {
  const candidates = [
    name,
    path.join(root, 'output/brand-npx/node_modules', name),
  ];
  let last;
  for (const id of candidates) {
    try { return require(id); } catch (err) { last = err; }
  }
  console.error(`${name} is missing. Install once into the gitignored folder (does not touch package.json):`);
  console.error('  npm install --prefix output/brand-npx --no-save --no-package-lock sharp potrace');
  console.error('  node scripts/brand/trace-logo.cjs');
  throw last;
}
function loadSharp() { return loadDevDep('sharp'); }
function loadPotrace() { return loadDevDep('potrace'); }

async function readRgba(sharp, file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function sampleColors(rgba) {
  const { data, width, height } = rgba;
  const orangeRs = [], orangeGs = [], orangeBs = [];
  const inkRs = [], inkGs = [], inkBs = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 245 && g > 245 && b > 245) continue;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const isOrange = r > 180 && g > 70 && g < 190 && b < 110 && (r - b) > 80 && (max - min) > 40;
    const isInk = r < 80 && g < 80 && b < 80 && Math.abs(r - g) < 25 && Math.abs(g - b) < 25;
    if (isOrange) { orangeRs.push(r); orangeGs.push(g); orangeBs.push(b); }
    else if (isInk) { inkRs.push(r); inkGs.push(g); inkBs.push(b); }
  }
  if (!orangeRs.length) throw new Error('No orange pixels found to sample.');
  const orange = { r: median(orangeRs), g: median(orangeGs), b: median(orangeBs) };
  const ink = inkRs.length
    ? { r: median(inkRs), g: median(inkGs), b: median(inkBs) }
    : { r: 34, g: 34, b: 34 };
  return { orange, ink, orangeCount: orangeRs.length, inkCount: inkRs.length, width, height };
}

function contentBox(data, width, height, keep) {
  let x0 = width, y0 = height, x1 = 0, y1 = 0, found = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (!keep(data[i], data[i + 1], data[i + 2])) continue;
      found++;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  if (!found) throw new Error('No content pixels for crop.');
  return { x0, y0, x1, y1, found };
}

function padBox(box, width, height, pad) {
  return {
    left: Math.max(0, box.x0 - pad),
    top: Math.max(0, box.y0 - pad),
    width: Math.min(width, box.x1 + 1 + pad) - Math.max(0, box.x0 - pad),
    height: Math.min(height, box.y1 + 1 + pad) - Math.max(0, box.y0 - pad),
  };
}

function rowOccupancy(data, width, height, keep) {
  const rows = Array.from({ length: height }, () => 0);
  for (let y = 0; y < height; y++) {
    let n = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (keep(data[i], data[i + 1], data[i + 2])) n++;
    }
    rows[y] = n;
  }
  return rows;
}

function wordmarkBox(data, width, height, keep) {
  const rows = rowOccupancy(data, width, height, keep);
  const bands = [];
  let start = -1;
  for (let y = 0; y <= height; y++) {
    const on = y < height && rows[y] > 0;
    if (on && start < 0) start = y;
    if (!on && start >= 0) { bands.push({ y0: start, y1: y - 1 }); start = -1; }
  }
  if (bands.length < 2) {
    // Fallback: take the bottom 22% of the content box.
    const all = contentBox(data, width, height, keep);
    const split = all.y0 + Math.round((all.y1 - all.y0) * 0.72);
    return contentBox(data, width, height, (r, g, b, x, y) => y >= split && keep(r, g, b));
  }
  const text = bands[bands.length - 1];
  let x0 = width, x1 = 0;
  for (let y = text.y0; y <= text.y1; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (!keep(data[i], data[i + 1], data[i + 2])) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
  }
  return { x0, y0: text.y0, x1, y1: text.y1 };
}

async function maskPng(sharp, file, extract, classify) {
  const { data, info } = await sharp(file)
    .extract(extract)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const on = classify(data[i], data[i + 1], data[i + 2]);
    const v = on ? 0 : 255;
    out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255;
  }
  const png = await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  return { png, width: info.width, height: info.height };
}

function extractPaths(svg) {
  return [...svg.matchAll(/\bd="([^"]+)"/g)].map((m) => m[1]);
}

async function traceMask(potrace, png, fill) {
  const trace = promisify(potrace.trace.bind(potrace));
  const tmp = path.join(qaDir, `mask-${fill.replace(/[^#A-Fa-f0-9]/g, '')}-${Date.now()}-${Math.random().toString(16).slice(2)}.png`);
  fs.writeFileSync(tmp, png);
  try {
    const svg = await trace(tmp, {
      color: fill === 'currentColor' ? '#000000' : fill,
      background: 'transparent',
      threshold: 128,
      turdSize: 12,
      optCurve: true,
      alphaMax: 1.0,
      optTolerance: 0.35,
    });
    return extractPaths(svg);
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* leftover mask is harmless */ }
  }
}

function svgFile({ width, height, paths, comment }) {
  const body = paths.map(({ d, fill }) => `  <path fill="${fill}" d="${d}"/>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" aria-hidden="true">
  <!-- ${comment} -->
${body}
</svg>
`;
}

function rewriteScriptComment(orangeHex, inkHex) {
  const file = path.join(__dirname, 'trace-logo.cjs');
  let src = fs.readFileSync(file, 'utf8');
  src = src.replace(/orange \(MY \+ M mark\): #[0-9A-F]{6}/, `orange (MY + M mark): ${orangeHex}`);
  src = src.replace(/ink \(FITNESS, light theme\): #[0-9A-F]{6}/, `ink (FITNESS, light theme): ${inkHex}`);
  fs.writeFileSync(file, src);
}

function writeNotes({ orange, ink, orangeHex, inkHex, mark, word, samples }) {
  const md = `# My Fitness brand marks

Source JPGs supplied by the product owner (white backgrounds, not for production UI):

- \`docs/brand/source/54-mark.jpg\` — M + dumbbell mark
- \`docs/brand/source/53-lockup.jpg\` — mark + wordmark; only the **MY FITNESS** lettering is used
- \`docs/brand/source/55-sidebar-current.png\` — previous sidebar lockup (placement reference)

Traced (dev-only, \`scripts/brand/trace-logo.cjs\` + \`npx sharp\` / \`npx potrace\`, not in package.json) to transparent SVGs:

- \`public/brand/my-fitness-mark.svg\` — single orange fill, tight viewBox, ratio ${mark.ratio}
- \`public/brand/my-fitness-wordmark.svg\` — MY orange, FITNESS \`currentColor\`

## Measured pixel colours

Sampled from non-white pixels (median RGB), not guessed.

| Token | Hex | RGB | Sample count |
| --- | --- | --- | --- |
| Orange (mark + MY) | \`${orangeHex}\` | ${orange.r}, ${orange.g}, ${orange.b} | ${samples.orangeCount} |
| Ink (FITNESS on light) | \`${inkHex}\` | ${ink.r}, ${ink.g}, ${ink.b} | ${samples.inkCount} |

Eye-ball check from the brief was orange ≈ #F5862A and ink ≈ #222. Production uses the measured values above. MY and the M mark share the same orange.

## Theme

FITNESS uses \`fill="currentColor"\`. Light theme sets that colour to the measured ink. Dark theme (\`[data-theme=dark]\`) and \`.brand-lockup.light\` (dark public surfaces) set it to \`#fff\` so the word stays readable. Orange never changes.

The subtitle **MYANMAR FITNESS COACH** is not in these SVGs; the UI keeps the existing \`<small>\` line.
`;
  fs.writeFileSync(path.join(docsBrand, 'README.md'), md);
}

async function previewSizes(sharp, svgPath, destStem, sizes) {
  for (const size of sizes) {
    const out = path.join(qaDir, `${destStem}-${size}.png`);
    await sharp(Buffer.from(fs.readFileSync(svgPath)))
      .resize({ height: size, fit: 'inside' })
      .png()
      .toFile(out);
  }
}

async function main() {
  const sharp = loadSharp();
  const potrace = loadPotrace();
  fs.mkdirSync(publicBrand, { recursive: true });
  fs.mkdirSync(docsBrand, { recursive: true });
  fs.mkdirSync(qaDir, { recursive: true });

  const lockup = await readRgba(sharp, LOCKUP_JPG);
  const markRgba = await readRgba(sharp, MARK_JPG);
  const lockupColors = sampleColors(lockup);
  const markColors = sampleColors(markRgba);
  const orange = {
    r: Math.round((lockupColors.orange.r + markColors.orange.r) / 2),
    g: Math.round((lockupColors.orange.g + markColors.orange.g) / 2),
    b: Math.round((lockupColors.orange.b + markColors.orange.b) / 2),
  };
  const ink = lockupColors.ink;
  const orangeHex = toHex(orange);
  const inkHex = toHex(ink);
  console.log(`measured orange ${orangeHex}  ink ${inkHex}`);
  console.log(`samples: mark orange=${markColors.orangeCount} lockup orange=${lockupColors.orangeCount} ink=${lockupColors.inkCount}`);

  const isContent = (r, g, b) => !(r > 245 && g > 245 && b > 245);
  const nearOrange = (r, g, b) => dist({ r, g, b }, orange) < 70 && isContent(r, g, b) && (r - b) > 40;
  const nearInk = (r, g, b) => dist({ r, g, b }, ink) < 70 && isContent(r, g, b) && r < 90;

  const markBox = padBox(contentBox(markRgba.data, markRgba.width, markRgba.height, isContent), markRgba.width, markRgba.height, 2);
  const markMask = await maskPng(sharp, MARK_JPG, markBox, nearOrange);
  const markPaths = await traceMask(potrace, markMask.png, orangeHex);
  if (!markPaths.length) throw new Error('Mark trace produced no paths.');
  const markSvg = svgFile({
    width: markMask.width,
    height: markMask.height,
    paths: markPaths.map((d) => ({ d, fill: orangeHex })),
    comment: `My Fitness mark. Orange ${orangeHex} sampled from 54-mark.jpg + 53-lockup.jpg.`,
  });
  const markOut = path.join(publicBrand, 'my-fitness-mark.svg');
  fs.writeFileSync(markOut, markSvg);

  const textBox = padBox(
    wordmarkBox(lockup.data, lockup.width, lockup.height, isContent),
    lockup.width, lockup.height, 2,
  );
  const myMask = await maskPng(sharp, LOCKUP_JPG, textBox, nearOrange);
  const fitMask = await maskPng(sharp, LOCKUP_JPG, textBox, nearInk);
  const myPaths = await traceMask(potrace, myMask.png, orangeHex);
  const fitPaths = await traceMask(potrace, fitMask.png, 'currentColor');
  if (!myPaths.length || !fitPaths.length) throw new Error('Wordmark trace produced no paths.');
  const wordSvg = svgFile({
    width: myMask.width,
    height: myMask.height,
    paths: [
      ...myPaths.map((d) => ({ d, fill: orangeHex })),
      ...fitPaths.map((d) => ({ d, fill: 'currentColor' })),
    ],
    comment: `My Fitness wordmark. MY ${orangeHex}; FITNESS currentColor (light ${inkHex}, dark #fff).`,
  });
  const wordOut = path.join(publicBrand, 'my-fitness-wordmark.svg');
  fs.writeFileSync(wordOut, wordSvg);

  rewriteScriptComment(orangeHex, inkHex);
  const markRatio = `${(markMask.width / markMask.height).toFixed(2)}:1`;
  writeNotes({
    orange, ink, orangeHex, inkHex,
    mark: { ratio: markRatio },
    word: { width: myMask.width, height: myMask.height },
    samples: { orangeCount: markColors.orangeCount + lockupColors.orangeCount, inkCount: lockupColors.inkCount },
  });

  await previewSizes(sharp, markOut, 'mark', [24, 40, 96]);
  await previewSizes(sharp, wordOut, 'wordmark', [24, 40, 96]);
  await sharp(MARK_JPG).extract(markBox).png().toFile(path.join(qaDir, 'mark-source-crop.png'));
  await sharp(LOCKUP_JPG).extract(textBox).png().toFile(path.join(qaDir, 'wordmark-source-crop.png'));

  const markBytes = fs.statSync(markOut).size;
  const wordBytes = fs.statSync(wordOut).size;
  console.log(`wrote ${markOut} ${markBytes} bytes  viewBox ${markMask.width}x${markMask.height}  ratio ${markRatio}`);
  console.log(`wrote ${wordOut} ${wordBytes} bytes  viewBox ${myMask.width}x${myMask.height}`);
  if (markBytes > 20 * 1024 || wordBytes > 20 * 1024) {
    throw new Error('SVG exceeded 20 KB. Re-run with more potrace simplification.');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });

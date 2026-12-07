#!/usr/bin/env node
// Reusable liquid-glass WCAG contrast and CSS fallback gate.
// Replaces one-off lab/liquid-glass/contrast.py + verify.cjs for any project.
// Zero npm dependencies for analytic/CSS/PNG-decode modes; loads Playwright from
// --project only when --url live pixel sampling is requested.
//
// Modes:
//   1. Analytic Token Preflight:
//      node check-glass-contrast.mjs --fill "rgb(20 29 42 / .35)" --ink "#f6f8fc"
//        [--blur 10] [--saturate 1.6] [--tier dark-3d-stage] [--min-ratio 4.5]
//   2. Static CSS Fallback Gate:
//      node check-glass-contrast.mjs --css <file-or-dir>
//   3. Live Playwright Pixel-Sampling Gate:
//      node check-glass-contrast.mjs --url <url> --selector ".glass button"
//        [--project .] [--channel chrome] [--viewports 1440x900,390x844] [--min-ratio 4.5]
//   4. Self-test:
//      node check-glass-contrast.mjs --self-test
//
// Exit 0 pass, 1 gate failure, 2 usage/IO error.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const TIER_RANGES = {
  'solid-ui': { note: '纯色或浅色 UI 底不使用玻璃材质，直接用 L0 实色层' },
  'scroll-text': { alpha: [0.72, 0.86], blur: [12, 16], saturate: [1.1, 1.3] },
  'photo-video': { alpha: [0.45, 0.60], blur: [10, 14], saturate: [1.3, 1.5] },
  'dark-3d-stage': { alpha: [0.30, 0.45], blur: [8, 12], saturate: [1.4, 1.7] },
};

const DEFAULT_ENVELOPE = [
  { name: 'white', rgb: [255, 255, 255] },
  { name: 'black', rgb: [0, 0, 0] },
  { name: 'mid-gray', rgb: [128, 128, 128] },
  { name: 'light-ui', rgb: [245, 245, 247] },
  { name: 'dark-ui', rgb: [29, 29, 31] },
  { name: 'saturated-red', rgb: [255, 59, 48] },
  { name: 'saturated-blue', rgb: [0, 122, 255] },
  { name: 'bright-yellow', rgb: [255, 204, 0] },
];

export function relativeLuminance([r, g, b]) {
  const lin = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

export function contrastRatio(rgbA, rgbB) {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function parseCssColor(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

  const hex = s.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3 || h.length === 4) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }

  const rgbComma = s.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+%?))?\s*\)$/);
  if (rgbComma) {
    const aRaw = rgbComma[4];
    const a = aRaw === undefined ? 1 : (aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw));
    return { r: Number(rgbComma[1]), g: Number(rgbComma[2]), b: Number(rgbComma[3]), a };
  }

  const rgbSpace = s.match(/^rgba?\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\s*\)$/);
  if (rgbSpace) {
    const aRaw = rgbSpace[4];
    const a = aRaw === undefined ? 1 : (aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw));
    return { r: Number(rgbSpace[1]), g: Number(rgbSpace[2]), b: Number(rgbSpace[3]), a };
  }
  return null;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// SVG / CSS filter-effects saturate(s) matrix approximation in sRGB.
export function applySaturate([r, g, b], s = 1) {
  if (s === 1) return [r, g, b];
  const m00 = 0.213 + 0.787 * s;
  const m01 = 0.715 - 0.715 * s;
  const m02 = 0.072 - 0.072 * s;
  const m10 = 0.213 - 0.213 * s;
  const m11 = 0.715 + 0.285 * s;
  const m12 = 0.072 - 0.072 * s;
  const m20 = 0.213 - 0.213 * s;
  const m21 = 0.715 - 0.715 * s;
  const m22 = 0.072 + 0.928 * s;
  return [
    clampByte(r * m00 + g * m01 + b * m02),
    clampByte(r * m10 + g * m11 + b * m12),
    clampByte(r * m20 + g * m21 + b * m22),
  ];
}

export function alphaComposite(fg, bgRgb, alphaOverride = null) {
  const a = Math.max(0, Math.min(1, alphaOverride === null ? fg.a : alphaOverride));
  return [
    clampByte(fg.r * a + bgRgb[0] * (1 - a)),
    clampByte(fg.g * a + bgRgb[1] * (1 - a)),
    clampByte(fg.b * a + bgRgb[2] * (1 - a)),
  ];
}

// Pure-Node PNG decoder (supports 8-bit RGB colortype 2 and RGBA colortype 6, all 5 filter types).
function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodePngRgb(buf) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (buf.length < 24 || sig.some((b, i) => buf[i] !== b)) {
    throw new Error('Invalid PNG signature');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) throw new Error(`Truncated PNG chunk: ${type}`);
    const chunkData = buf.subarray(dataStart, dataEnd);
    if (type === 'IHDR') {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
      const interlace = chunkData[12];
      if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || interlace !== 0) {
        throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}`);
      }
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData);
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (!width || !height || !idatChunks.length) {
    throw new Error('Missing IHDR or IDAT chunks in PNG');
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idatChunks));
  const expected = height * (stride + 1);
  if (raw.length < expected) {
    throw new Error(`Inflated PNG length ${raw.length} < expected ${expected}`);
  }

  const pixels = new Uint8Array(width * height * 3);
  const prevRow = new Uint8Array(stride);
  const curRow = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filterType = raw[rowStart];
    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + 1 + i];
      const a = i >= bpp ? curRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let val;
      if (filterType === 0) val = x;
      else if (filterType === 1) val = (x + a) & 0xff;
      else if (filterType === 2) val = (x + b) & 0xff;
      else if (filterType === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      else throw new Error(`Unsupported PNG filter type: ${filterType}`);
      curRow[i] = val;
    }
    for (let x = 0; x < width; x++) {
      const src = x * bpp;
      const dst = (y * width + x) * 3;
      pixels[dst] = curRow[src];
      pixels[dst + 1] = curRow[src + 1];
      pixels[dst + 2] = curRow[src + 2];
    }
    prevRow.set(curRow);
  }

  return {
    width,
    height,
    getPixel(x, y) {
      const idx = (y * width + x) * 3;
      return [pixels[idx], pixels[idx + 1], pixels[idx + 2]];
    },
  };
}

// Minimal PNG encoder for self-test (writes 8-bit RGB PNG with filter type 0/1/2).
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodeTestPngRgb(width, height, pixelFn) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const stride = width * 3;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelFn(x, y);
      const idx = y * (stride + 1) + 1 + x * 3;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
    }
  }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', deflateSync(raw)),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function runAnalyticPreflight(opts) {
  const fill = parseCssColor(opts.fill);
  const ink = parseCssColor(opts.ink);
  if (!fill) throw new Error(`Invalid --fill color: ${opts.fill}`);
  if (!ink) throw new Error(`Invalid --ink color: ${opts.ink}`);

  const alpha = opts.alpha !== null ? opts.alpha : fill.a;
  const saturate = opts.saturate !== null ? opts.saturate : 1.0;
  const blur = opts.blur;
  const minRatio = opts.minRatio;
  const tier = opts.tier;

  const warnings = [];
  const errors = [];

  if (tier) {
    const spec = TIER_RANGES[tier];
    if (!spec) throw new Error(`Unknown --tier "${tier}". Valid: ${Object.keys(TIER_RANGES).join(', ')}`);
    if (tier === 'solid-ui') {
      errors.push(`Tier "${tier}": ${spec.note}`);
    } else {
      if (alpha < spec.alpha[0] || alpha > spec.alpha[1]) {
        warnings.push(`alpha ${alpha} is outside recommended ${tier} range [${spec.alpha[0]}, ${spec.alpha[1]}]`);
      }
      if (blur !== null && (blur < spec.blur[0] || blur > spec.blur[1])) {
        warnings.push(`blur ${blur}px is outside recommended ${tier} range [${spec.blur[0]}, ${spec.blur[1]}]px`);
      }
      if (opts.saturate !== null && (saturate < spec.saturate[0] || saturate > spec.saturate[1])) {
        warnings.push(`saturate ${saturate} is outside recommended ${tier} range [${spec.saturate[0]}, ${spec.saturate[1]}]`);
      }
    }
  }

  let envelope = DEFAULT_ENVELOPE;
  if (opts.backgrounds) {
    envelope = opts.backgrounds.split(',').map((raw, idx) => {
      const c = parseCssColor(raw);
      if (!c) throw new Error(`Invalid background color in --backgrounds: ${raw}`);
      return { name: raw.trim() || `bg-${idx}`, rgb: [c.r, c.g, c.b] };
    });
  }

  const inkRgb = [ink.r, ink.g, ink.b];
  const samples = envelope.map((bg) => {
    const saturatedBg = applySaturate(bg.rgb, saturate);
    const composited = alphaComposite(fill, saturatedBg, alpha);
    const ratio = Number(contrastRatio(inkRgb, composited).toFixed(3));
    return {
      background: bg.name,
      bgRgb: bg.rgb,
      saturatedBgRgb: saturatedBg,
      compositedRgb: composited,
      contrastRatio: ratio,
      pass: ratio >= minRatio,
    };
  });

  const minSample = samples.reduce((a, b) => (a.contrastRatio <= b.contrastRatio ? a : b));
  if (minSample.contrastRatio < minRatio) {
    errors.push(
      `Minimum contrast ${minSample.contrastRatio}:1 on "${minSample.background}" is below ${minRatio}:1`
    );
  }

  // Binary search minimum alpha in [0, 1] that passes across the entire envelope.
  let minSafeAlpha = null;
  const maxPossibleMin = Math.min(
    ...envelope.map((bg) => contrastRatio(inkRgb, alphaComposite(fill, applySaturate(bg.rgb, saturate), 1)))
  );
  if (maxPossibleMin >= minRatio) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const worst = Math.min(
        ...envelope.map((bg) => contrastRatio(inkRgb, alphaComposite(fill, applySaturate(bg.rgb, saturate), mid)))
      );
      if (worst >= minRatio) hi = mid;
      else lo = mid;
    }
    minSafeAlpha = Number(hi.toFixed(3));
  }

  return {
    mode: 'analytic',
    ok: errors.length === 0,
    tier: tier || null,
    alpha,
    blur,
    saturate,
    minRatio,
    minObservedRatio: minSample.contrastRatio,
    worstBackground: minSample.background,
    minSafeAlpha,
    errors,
    warnings,
    samples,
  };
}

function collectCssTargets(targetPath) {
  const abs = resolve(targetPath);
  const st = statSync(abs);
  if (st.isFile()) return [abs];
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      if (['node_modules', '.git', 'dist', 'build'].includes(name)) continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (['.css', '.scss', '.html', '.htm'].includes(extname(name))) out.push(p);
    }
  };
  walk(abs);
  return out;
}

function extractCssText(filePath) {
  const text = readFileSync(filePath, 'utf8');
  if (!['.html', '.htm'].includes(extname(filePath))) return text;
  const blocks = [];
  for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    blocks.push(m[1]);
  }
  return blocks.join('\n');
}

export function runStaticCssGate(targetPath) {
  const files = collectCssTargets(targetPath);
  const errors = [];
  const warnings = [];
  let glassBlocksChecked = 0;

  for (const file of files) {
    const css = extractCssText(file);
    if (!/backdrop-filter/i.test(css)) continue;
    const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const ruleRe = /([^{}]+)\{([^{}]+)\}/g;
    let hasBaseBlurFallback = false;
    let hasLensUrl = false;
    for (const m of cleanCss.matchAll(ruleRe)) {
      const selector = m[1].trim();
      const decls = m[2];
      if (!/backdrop-filter/i.test(decls)) continue;
      glassBlocksChecked++;

      const bfMatches = [...decls.matchAll(/(?:^|;)\s*backdrop-filter\s*:\s*([^;]+)/gi)];
      const hasWebkit = /-webkit-backdrop-filter\s*:/i.test(decls);

      for (const bf of bfMatches) {
        const val = bf[1].trim();
        if (/^none$/i.test(val)) continue;
        if (/url\(#/i.test(val)) {
          hasLensUrl = true;
          if (/blur\(/i.test(val) && !/\[data-lens-supported|\.lens-supported/i.test(selector)) {
            errors.push(`${file}: "${selector}" mixes url(#...) and blur() without [data-lens-supported] guard (breaks Safari/Firefox)`);
          }
        } else if (/blur\(/i.test(val)) {
          hasBaseBlurFallback = true;
          if (!hasWebkit) {
            errors.push(`${file}: "${selector}" declares backdrop-filter without -webkit-backdrop-filter prefix`);
          }
        }
      }
    }
    if (hasLensUrl && !hasBaseBlurFallback) {
      errors.push(`${file}: uses url(#...) backdrop-filter without a separate blur() base declaration`);
    }
    if (!/prefers-reduced-transparency/i.test(css) && !/forced-colors/i.test(css)) {
      warnings.push(`${file}: uses backdrop-filter without prefers-reduced-transparency or forced-colors L0 fallback`);
    }
  }

  return {
    mode: 'css',
    ok: errors.length === 0,
    filesChecked: files.length,
    glassBlocksChecked,
    errors,
    warnings,
  };
}

async function runPlaywrightGate(opts) {
  const projectPkg = resolve(opts.project || '.', 'package.json');
  if (!existsSync(projectPkg)) {
    throw new Error(`Cannot locate package.json in --project "${opts.project}" to resolve playwright`);
  }
  const req = createRequire(projectPkg);
  const pw = req('playwright');
  const browserType = pw[opts.browser] || pw.chromium;
  const launchOpts = { headless: true };
  if (opts.channel && opts.browser === 'chromium') launchOpts.channel = opts.channel;

  const viewports = (opts.viewports || '1440x900,390x844').split(',').map((v) => {
    const [w, h] = v.trim().split('x').map(Number);
    if (!w || !h) throw new Error(`Invalid viewport "${v}"`);
    return { width: w, height: h };
  });

  const browser = await browserType.launch(launchOpts);
  const runs = [];
  const errors = [];

  try {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
      await page.goto(opts.url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      if (opts.wait > 0) await page.waitForTimeout(opts.wait);

      const elements = await page.locator(opts.selector).evaluateAll((els, inset) => {
        return els.map((el, idx) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return {
            index: idx,
            text: (el.textContent || '').trim().slice(0, 40),
            color: cs.color,
            rect: {
              x: r.x + inset,
              y: r.y + inset,
              width: Math.max(1, r.width - inset * 2),
              height: Math.max(1, r.height - inset * 2),
            },
          };
        }).filter((e) => e.rect.width > 0 && e.rect.height > 0);
      }, opts.inset);

      if (!elements.length) {
        errors.push(`Viewport ${vp.width}x${vp.height}: selector "${opts.selector}" matched 0 visible elements`);
        await page.close();
        continue;
      }

      const styleHandle = await page.addStyleTag({
        content: `${opts.selector}, ${opts.selector} * { color: transparent !important; text-shadow: none !important; }`,
      });
      const pngBuffer = await page.screenshot({ type: 'png' });
      await styleHandle.evaluate((el) => el.remove());

      const decoded = decodePngRgb(pngBuffer);
      const elementResults = [];
      let vpMin = Infinity;

      for (const el of elements) {
        const fg = parseCssColor(el.color);
        if (!fg) continue;
        const fgRgb = [fg.r, fg.g, fg.b];
        const x0 = Math.max(0, Math.ceil(el.rect.x));
        const y0 = Math.max(0, Math.ceil(el.rect.y));
        const x1 = Math.min(decoded.width, Math.floor(el.rect.x + el.rect.width));
        const y1 = Math.min(decoded.height, Math.floor(el.rect.y + el.rect.height));

        const ratios = [];
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            ratios.push(contrastRatio(fgRgb, decoded.getPixel(x, y)));
          }
        }
        if (!ratios.length) continue;
        ratios.sort((a, b) => a - b);
        const min = Number(ratios[0].toFixed(3));
        const p5 = Number(ratios[Math.floor(ratios.length * 0.05)].toFixed(3));
        const median = Number(ratios[Math.floor(ratios.length * 0.5)].toFixed(3));
        vpMin = Math.min(vpMin, min);
        elementResults.push({
          index: el.index,
          text: el.text,
          fg: el.color,
          pixelCount: ratios.length,
          min,
          p5,
          median,
          pass: min >= opts.minRatio,
        });
      }

      if (vpMin < opts.minRatio) {
        errors.push(`Viewport ${vp.width}x${vp.height}: minimum sampled contrast ${vpMin}:1 < ${opts.minRatio}:1`);
      }
      runs.push({
        viewport: `${vp.width}x${vp.height}`,
        minRatioObserved: vpMin === Infinity ? null : vpMin,
        elements: elementResults,
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }

  return {
    mode: 'live-playwright',
    ok: errors.length === 0,
    url: opts.url,
    selector: opts.selector,
    minRatio: opts.minRatio,
    errors,
    runs,
  };
}

function runSelfTest() {
  const assertions = [];
  const assert = (cond, msg) => {
    assertions.push({ pass: Boolean(cond), msg });
    if (!cond) throw new Error(`Self-test failed: ${msg}`);
  };

  // 1. Contrast ratio math
  const bw = contrastRatio([0, 0, 0], [255, 255, 255]);
  assert(Math.abs(bw - 21) < 0.001, `black/white contrast=${bw.toFixed(3)} should be 21.000`);

  // 2. Analytic gate: safe light scroll-text glass vs unsafe white-on-white
  const safeRes = runAnalyticPreflight({
    fill: 'rgb(248 250 253 / .86)',
    ink: '#172434',
    alpha: null,
    blur: 16,
    saturate: 1.2,
    tier: 'scroll-text',
    backgrounds: null,
    minRatio: 4.5,
  });
  assert(safeRes.ok === true && safeRes.minObservedRatio >= 9.0, `expected safe light glass pass, got min=${safeRes.minObservedRatio}`);

  const unsafeRes = runAnalyticPreflight({
    fill: 'rgb(20 29 42 / .35)',
    ink: '#f6f8fc',
    alpha: null,
    blur: 10,
    saturate: 1.6,
    tier: 'dark-3d-stage',
    backgrounds: '#ffffff,#000000',
    minRatio: 4.5,
  });
  assert(unsafeRes.ok === false && unsafeRes.minSafeAlpha !== null && unsafeRes.minSafeAlpha > 0.5,
    `expected dark glass .35 over white to fail and compute minSafeAlpha, got ${unsafeRes.minSafeAlpha}`);

  // 3. Pure-Node PNG encode/decode roundtrip
  const pngBuf = encodeTestPngRgb(6, 4, (x) => (x < 3 ? [0, 0, 0] : [255, 255, 255]));
  const decoded = decodePngRgb(pngBuf);
  assert(decoded.width === 6 && decoded.height === 4, 'PNG dimensions 6x4');
  assert(decoded.getPixel(1, 2).join(',') === '0,0,0', 'left half black');
  assert(decoded.getPixel(4, 2).join(',') === '255,255,255', 'right half white');

  return { mode: 'self-test', ok: true, assertionsCount: assertions.length, assertions };
}

function help() {
  console.log(`Usage:
  node check-glass-contrast.mjs --fill <color> --ink <color> [--alpha <0..1>] [--blur <px>] [--saturate <num>] [--tier solid-ui|scroll-text|photo-video|dark-3d-stage] [--backgrounds <csv>] [--min-ratio 4.5] [--large-text] [--json]
  node check-glass-contrast.mjs --css <file-or-dir> [--json]
  node check-glass-contrast.mjs --url <url> --selector <css> [--project .] [--browser chromium|webkit|firefox] [--channel chrome] [--viewports 1440x900,390x844] [--wait 0] [--inset 6] [--min-ratio 4.5] [--json]
  node check-glass-contrast.mjs --self-test [--json]`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.length === 0) {
    help();
    process.exit(args.length === 0 ? 2 : 0);
  }

  const opts = {
    fill: null,
    ink: null,
    alpha: null,
    blur: null,
    saturate: null,
    tier: null,
    backgrounds: null,
    css: null,
    url: null,
    selector: null,
    project: '.',
    browser: 'chromium',
    channel: null,
    viewports: '1440x900,390x844',
    wait: 0,
    inset: 6,
    minRatio: 4.5,
    selfTest: false,
    json: false,
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--fill') opts.fill = args[++i];
    else if (a === '--ink') opts.ink = args[++i];
    else if (a === '--alpha') opts.alpha = Number(args[++i]);
    else if (a === '--blur') opts.blur = Number(args[++i]);
    else if (a === '--saturate') opts.saturate = Number(args[++i]);
    else if (a === '--tier') opts.tier = args[++i];
    else if (a === '--backgrounds') opts.backgrounds = args[++i];
    else if (a === '--css') opts.css = args[++i];
    else if (a === '--url') opts.url = args[++i];
    else if (a === '--selector') opts.selector = args[++i];
    else if (a === '--project') opts.project = args[++i];
    else if (a === '--browser') opts.browser = args[++i];
    else if (a === '--channel') opts.channel = args[++i];
    else if (a === '--viewports') opts.viewports = args[++i];
    else if (a === '--wait') opts.wait = Number(args[++i]);
    else if (a === '--inset') opts.inset = Number(args[++i]);
    else if (a === '--min-ratio') opts.minRatio = Number(args[++i]);
    else if (a === '--large-text') opts.minRatio = 3.0;
    else if (a === '--self-test') opts.selfTest = true;
    else if (a === '--json') opts.json = true;
    else {
      console.error(`Unknown argument: ${a}`);
      help();
      process.exit(2);
    }
  }

  let report;
  try {
    if (opts.selfTest) {
      report = runSelfTest();
    } else if (opts.url) {
      if (!opts.selector) throw new Error('--selector is required with --url');
      report = await runPlaywrightGate(opts);
    } else if (opts.css) {
      report = runStaticCssGate(opts.css);
    } else if (opts.fill && opts.ink) {
      report = runAnalyticPreflight(opts);
    } else {
      throw new Error('Specify --self-test, --css <path>, --fill + --ink, or --url + --selector');
    }
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(2);
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.mode === 'self-test') {
    console.log(`[PASS] check-glass-contrast self-test (${report.assertionsCount} assertions).`);
  } else if (report.mode === 'analytic') {
    console.log(`Analytic Glass Gate (tier=${report.tier || 'custom'}, alpha=${report.alpha}, saturate=${report.saturate}, minTarget=${report.minRatio}:1)`);
    for (const s of report.samples) {
      console.log(`  [${s.pass ? 'PASS' : 'FAIL'}] bg=${s.background.padEnd(15)} -> composite=rgb(${s.compositedRgb.join(',')}) | ratio=${s.contrastRatio}:1`);
    }
    if (report.minSafeAlpha !== null) {
      console.log(`Minimum alpha passing entire envelope: ${report.minSafeAlpha}`);
    } else {
      console.log('Warning: Even alpha=1.0 cannot reach target contrast for this fill/ink pair.');
    }
    for (const w of report.warnings) console.log(`WARN: ${w}`);
    for (const e of report.errors) console.log(`FAIL: ${e}`);
  } else if (report.mode === 'css') {
    console.log(`CSS Glass Gate: checked ${report.filesChecked} file(s), ${report.glassBlocksChecked} backdrop-filter rule(s).`);
    for (const w of report.warnings) console.log(`WARN: ${w}`);
    for (const e of report.errors) console.log(`FAIL: ${e}`);
    if (report.ok) console.log('[PASS] CSS glass fallback rules valid.');
  } else if (report.mode === 'live-playwright') {
    console.log(`Live Glass Contrast Gate: ${report.url} (${report.selector}), target >= ${report.minRatio}:1`);
    for (const r of report.runs) {
      console.log(`  Viewport ${r.viewport}: min=${r.minRatioObserved}:1 (${r.elements.length} elements)`);
      for (const el of r.elements) {
        console.log(`    [${el.pass ? 'PASS' : 'FAIL'}] #${el.index} "${el.text}" min=${el.min}:1 p5=${el.p5}:1 median=${el.median}:1 (${el.pixelCount}px)`);
      }
    }
    for (const e of report.errors) console.log(`FAIL: ${e}`);
  }

  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

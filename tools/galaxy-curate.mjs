#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_CACHE = join(homedir(), '.cache', 'uiverse-galaxy');
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const QUOTAS = [
  ['Toggle-switches', 15],
  ['Checkboxes', 12],
  ['Radio-buttons', 10],
  ['loaders', 15],
  ['Inputs', 15],
  ['Tooltips', 8],
  ['Notifications', 5],
  ['Buttons', 12],
  ['Forms', 5],
  ['Cards', 2],
  ['Patterns', 1],
];

const GENERIC_CLASS_RE = /\.(?:button|btn|card|container|input|loader|switch|wrapper|tooltip|checkbox|radio|badge|alert|modal)\b/i;

const HELP = `Curate uiverse-io/galaxy cache into candidates.csv and <= 50 KB galaxy-picks.json.
node tools/galaxy-curate.mjs [--cache DIR] [--csv PATH] [--out PATH] [--max-bytes 50000] [--limit 100]`;

function parseArgs(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }
  const opts = {
    cache: DEFAULT_CACHE,
    csv: join(REPO_ROOT, 'lab', 'galaxy', 'candidates.csv'),
    out: join(REPO_ROOT, 'skills', 'frontend-design-craft', 'data', 'galaxy-picks.json'),
    maxBytes: 50_000,
    limit: 100,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--cache' && argv[i + 1]) opts.cache = resolve(argv[++i]);
    else if (a === '--csv' && argv[i + 1]) opts.csv = resolve(argv[++i]);
    else if (a === '--out' && argv[i + 1]) opts.out = resolve(argv[++i]);
    else if (a === '--max-bytes' && argv[i + 1]) opts.maxBytes = Number(argv[++i]) || 50_000;
    else if (a === '--limit' && argv[i + 1]) opts.limit = Number(argv[++i]) || 100;
    else {
      console.error(`Invalid option: ${a}\n${HELP}`);
      process.exit(1);
    }
  }
  return opts;
}

function countHardcodedColors(text) {
  let count = 0;
  for (const h of text.match(/#[0-9a-fA-F]{3,8}\b/g) || []) {
    if ([4, 5, 7, 9].includes(h.length)) count += 1;
  }
  count += (text.match(/\b(?:rgba?|hsla?|oklch|oklab)\(\s*\d[^)]*\)/gi) || []).length;
  return count;
}

function detectStack(raw, filePath) {
  if (extname(filePath).toLowerCase() === '.css') return 'css';
  const hasStyle = /<style[\s>]/i.test(raw);
  const hasTw = /<!--\s*tailwind|@tailwind|\bclass=["'][^"']*(?:flex|grid|bg-|text-|px-|py-|rounded-)/i.test(raw);
  return hasTw && !hasStyle ? 'tailwind' : 'css';
}

function detectFit(raw) {
  const fit = [];
  const lower = raw.toLowerCase();
  const hasDarkHint = /#0[0-9a-f]{5}|#1[0-9a-f]{5}|#212121|dark|night/i.test(lower);
  const hasLightHint = /#fff|#f[0-9a-f]{5}|#e[0-9a-f]{5}|light|white/i.test(lower);
  if (hasLightHint || !hasDarkHint) fit.push('light');
  if (hasDarkHint || !hasLightHint) fit.push('dark');
  if (/backdrop-filter/i.test(lower)) fit.push('on-glass');
  return [...new Set(fit)];
}

function detectExclusions(raw) {
  const reasons = [];
  // Neon glow: large blur box-shadow / drop-shadow / text-shadow with bright colors or multiple glow shadows
  const hasGlowShadow = /(?:box-shadow|text-shadow|drop-shadow)\s*:[^;]*(?:0\s+0\s+(?:1[5-9]|[2-9]\d)px|rgba?\([^)]+\)\s*,\s*0\s+0)/i.test(raw)
    || /\bshadow-\[0_0_(?:1[5-9]|[2-9]\d)px/i.test(raw);
  if (hasGlowShadow) reasons.push('neon_glow');

  // Rainbow gradient: 3+ distinct color stops or hue-rotate/conic rainbow animation
  const gradMatch = raw.match(/(?:linear-gradient|conic-gradient|radial-gradient)\([^)]+\)/gi) || [];
  const hasRainbow = gradMatch.some((g) => (g.match(/#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(/gi) || []).length >= 3)
    || /\bfrom-[a-z]+-\d+\s+via-[a-z]+-\d+\s+to-[a-z]+-\d+/i.test(raw);
  if (hasRainbow) reasons.push('rainbow_gradient');

  // Glassmorphism stacked on saturated color block
  const hasGlassOnColor = /backdrop-filter\s*:/i.test(raw) && /(?:linear-gradient|#[0-9a-f]{2}[0-9a-f]{2}[0-9a-f]{2})/i.test(raw)
    && /(?:linear-gradient|conic-gradient)/i.test(raw);
  if (hasGlassOnColor) reasons.push('glass_on_colorblock');

  return reasons;
}

function scoreComponent(raw, bytes, category) {
  const hasSemantic = /<(?:button|input|label)\b/i.test(raw);
  const hasFocusVisible = /:focus-visible\b/i.test(raw);
  const hasReducedMotion = /prefers-reduced-motion/i.test(raw);
  const hardcodedColors = countHardcodedColors(raw);
  const hasInfinite = /\binfinite\b/i.test(raw);
  const hasGenericClass = GENERIC_CLASS_RE.test(raw);
  const exclusions = detectExclusions(raw);

  let score = 50;
  if (hasSemantic) score += 18;
  else score -= 18;
  if (hasFocusVisible) score += 14;
  else score -= 6;
  if (hasReducedMotion) score += 12;
  if (hardcodedColors <= 4) score += 8;
  else if (hardcodedColors <= 10) score += 2;
  else score -= Math.min(20, (hardcodedColors - 8) * 2);

  if (hasInfinite && category.toLowerCase() !== 'loaders') score -= 10;
  if (hasGenericClass) score -= 8;
  if (bytes <= 2500) score += 6;
  else if (bytes > 8000) score -= 12;

  score = Math.max(0, Math.min(100, score));

  const knownIssues = [];
  const adoptChanges = [];
  if (!hasSemantic) {
    knownIssues.push('DIV_AS_BUTTON');
    adoptChanges.push('SEMANTIC_TAG');
  }
  if (!hasFocusVisible) {
    knownIssues.push('NO_FOCUS');
    adoptChanges.push('ADD_FOCUS_RING');
  }
  if ((hasInfinite || /transition|animation|@keyframes/i.test(raw)) && !hasReducedMotion) {
    knownIssues.push('NO_REDUCED_MOTION');
    adoptChanges.push('REDUCED_MOTION_FALLBACK');
  }
  if (hasInfinite) {
    knownIssues.push('INFINITE_ANIM');
  }
  if (hardcodedColors > 0) {
    knownIssues.push('HARDCODED_COLOR');
    adoptChanges.push('TOKENIZE_COLORS');
  }
  if (hasGenericClass) {
    knownIssues.push('GLOBAL_CLASS');
    adoptChanges.push('SCOPE_CLASS');
  }
  adoptChanges.push('TAP_CJK_ATTRIB');

  return {
    score,
    hasSemantic,
    hasFocusVisible,
    hasReducedMotion,
    hardcodedColors,
    hasInfinite,
    hasGenericClass,
    exclusions,
    knownIssues,
    adoptChanges,
  };
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(opts.cache)) {
    console.error(`Galaxy cache not found: ${opts.cache}. Run tools/galaxy-sync.mjs first.`);
    process.exit(1);
  }

  const allCandidates = [];
  const exclusionCounts = {};

  for (const ent of readdirSync(opts.cache, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
    const cat = ent.name;
    const dir = join(opts.cache, cat);
    for (const f of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!f.isFile() || !/\.(html|css)$/i.test(f.name)) continue;
      const full = join(dir, f.name);
      const raw = readFileSync(full, 'utf8');
      const bytes = statSync(full).size;
      const base = f.name.replace(/\.(html|css)$/i, '');
      const sep = base.indexOf('_');
      const author = sep > 0 ? base.slice(0, sep) : 'unknown';
      const slug = sep > 0 ? base.slice(sep + 1) : base;
      const metrics = scoreComponent(raw, bytes, cat);
      for (const reason of metrics.exclusions) {
        exclusionCounts[reason] = (exclusionCounts[reason] || 0) + 1;
      }
      const tagsMatch = raw.match(/(?:Tags:\s*|<!--\s*tags:\s*)(.+?)(?:\s*(?:-->|\*\/)|$)/im)?.[1]?.trim() || '';
      const tags = tagsMatch
        ? tagsMatch.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6)
        : [cat.toLowerCase()];

      allCandidates.push({
        id: `${cat}/${base}`,
        category: cat,
        author,
        slug,
        previewUrl: `https://uiverse.io/${author}/${slug}`,
        stack: detectStack(raw, full),
        tags,
        fit: detectFit(raw),
        bytes,
        ...metrics,
      });
    }
  }

  // Write full CSV to lab/galaxy/candidates.csv
  mkdirSync(dirname(opts.csv), { recursive: true });
  const csvHeader = [
    'id', 'category', 'author', 'stack', 'score', 'bytes',
    'semantic', 'focusVisible', 'reducedMotion', 'hardcodedColors',
    'infinite', 'genericClass', 'excluded', 'exclusions', 'previewUrl',
  ].join(',');
  const csvLines = [csvHeader];
  for (const c of allCandidates) {
    csvLines.push([
      c.id, c.category, c.author, c.stack, c.score, c.bytes,
      c.hasSemantic, c.hasFocusVisible, c.hasReducedMotion, c.hardcodedColors,
      c.hasInfinite, c.hasGenericClass, c.exclusions.length > 0, c.exclusions.join('|'), c.previewUrl,
    ].map(csvEscape).join(','));
  }
  writeFileSync(opts.csv, csvLines.join('\n') + '\n', 'utf8');

  // Filter eligible and sort by score desc, smaller bytes, id asc
  const eligibleByCat = new Map();
  for (const c of allCandidates) {
    if (c.exclusions.length > 0) continue;
    if (!eligibleByCat.has(c.category)) eligibleByCat.set(c.category, []);
    eligibleByCat.get(c.category).push(c);
  }
  for (const list of eligibleByCat.values()) {
    list.sort((a, b) => (b.score - a.score) || (a.bytes - b.bytes) || a.id.localeCompare(b.id));
  }

  const authorCount = new Map();
  const pickedIds = new Set();
  const selected = [];
  const selectedByCat = {};

  function tryPick(item) {
    if (pickedIds.has(item.id)) return false;
    const cnt = authorCount.get(item.author) || 0;
    if (cnt >= 3) return false;
    pickedIds.add(item.id);
    authorCount.set(item.author, cnt + 1);
    selected.push(item);
    selectedByCat[item.category] = (selectedByCat[item.category] || 0) + 1;
    return true;
  }

  let deficit = 0;
  for (const [cat, quota] of QUOTAS) {
    let taken = 0;
    for (const item of eligibleByCat.get(cat) || []) {
      if (taken >= quota || selected.length >= opts.limit) break;
      if (tryPick(item)) taken += 1;
    }
    if (taken < quota) deficit += (quota - taken);
  }

  // Spill deficit to adjacent/remaining categories
  if (deficit > 0 && selected.length < opts.limit) {
    const fallbackOrder = QUOTAS.map(([cat]) => cat).concat(
      [...eligibleByCat.keys()].filter((k) => !QUOTAS.some(([cat]) => cat === k))
    );
    for (const cat of fallbackOrder) {
      for (const item of eligibleByCat.get(cat) || []) {
        if (selected.length >= opts.limit) break;
        tryPick(item);
      }
      if (selected.length >= opts.limit) break;
    }
  }

  const formatPick = (c) => ({
    id: c.id,
    category: c.category,
    author: c.author,
    previewUrl: c.previewUrl,
    stack: c.stack,
    tags: c.tags,
    fit: c.fit,
    knownIssues: c.knownIssues,
    adoptChanges: c.adoptChanges,
    score: c.score,
    review: 'pending',
  });

  function serializePicksPayload(obj) {
    const headerLines = [
      `  "source": ${JSON.stringify(obj.source)},`,
      `  "generatedAt": ${JSON.stringify(obj.generatedAt)},`,
      `  "totalCandidates": ${JSON.stringify(obj.totalCandidates)},`,
      `  "excludedReasons": ${JSON.stringify(obj.excludedReasons)},`,
      `  "picksCount": ${JSON.stringify(obj.picksCount)},`,
      `  "picks": [`,
      obj.picks.map((p) => `    ${JSON.stringify(p)}`).join(',\n'),
      '  ]',
    ];
    return `{\n${headerLines.join('\n')}\n}\n`;
  }

  let payloadObj = {
    source: 'https://github.com/uiverse-io/galaxy',
    generatedAt: new Date().toISOString(),
    totalCandidates: allCandidates.length,
    excludedReasons: exclusionCounts,
    picksCount: selected.length,
    picks: selected.map(formatPick),
  };

  // Enforce <= maxBytes cleanly
  let jsonStr = serializePicksPayload(payloadObj);
  while (Buffer.byteLength(jsonStr, 'utf8') > opts.maxBytes && payloadObj.picks.length > 0) {
    let minIdx = 0;
    for (let i = 1; i < payloadObj.picks.length; i += 1) {
      if (payloadObj.picks[i].score < payloadObj.picks[minIdx].score) minIdx = i;
    }
    const removed = payloadObj.picks.splice(minIdx, 1)[0];
    selectedByCat[removed.category] -= 1;
    payloadObj.picksCount = payloadObj.picks.length;
    jsonStr = serializePicksPayload(payloadObj);
  }

  mkdirSync(dirname(opts.out), { recursive: true });
  writeFileSync(opts.out, jsonStr, 'utf8');

  console.log(JSON.stringify({
    totalCandidates: allCandidates.length,
    csvPath: opts.csv,
    picksPath: opts.out,
    picksBytes: Buffer.byteLength(jsonStr, 'utf8'),
    picksCount: payloadObj.picksCount,
    selectedByCategory: selectedByCat,
    exclusionCounts,
  }, null, 2));
}

main();

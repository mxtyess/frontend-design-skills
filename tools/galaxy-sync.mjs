#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';

const DEFAULT_REPO = 'https://github.com/uiverse-io/galaxy.git';
const DEFAULT_CACHE = join(homedir(), '.cache', 'uiverse-galaxy');

const HELP = `Sync and audit uiverse-io/galaxy repository (read-only cache outside skills/).
node tools/galaxy-sync.mjs [--cache DIR] [--repo URL] [--sample 20] [--out JSON] [--no-pull]
Defaults:
  --cache  ${DEFAULT_CACHE}
  --repo   ${DEFAULT_REPO}
  --sample 20
Exit 0: synced & audited (MIT). Exit 1: git/CLI error. Exit 3: LICENSE is not MIT.`;

function parseArgs(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }
  const opts = {
    cache: DEFAULT_CACHE,
    repo: DEFAULT_REPO,
    sample: 20,
    out: null,
    noPull: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--no-pull') opts.noPull = true;
    else if (a === '--cache' && argv[i + 1]) opts.cache = resolve(argv[++i]);
    else if (a === '--repo' && argv[i + 1]) opts.repo = argv[++i];
    else if (a === '--sample' && argv[i + 1]) opts.sample = Math.max(1, Number(argv[++i]) || 20);
    else if (a === '--out' && argv[i + 1]) opts.out = resolve(argv[++i]);
    else {
      console.error(`Invalid option: ${a}\n${HELP}`);
      process.exit(1);
    }
  }
  return opts;
}

function runGit(args) {
  const res = spawnSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed (exit ${res.status}): ${(res.stderr || res.stdout || '').trim()}`);
  }
  return (res.stdout || '').trim();
}

function detectLicense(cacheDir) {
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    const p = join(cacheDir, name);
    if (existsSync(p)) {
      const txt = readFileSync(p, 'utf8');
      const isMit = /\bMIT\s+License\b/i.test(txt) || /Permission is hereby granted, free of charge/i.test(txt);
      return { file: name, isMit, type: isMit ? 'MIT' : 'NON-MIT', snippet: txt.split('\n').slice(0, 5).join(' ').trim() };
    }
  }
  return { file: null, isMit: false, type: 'MISSING', snippet: '' };
}

function collectCategories(cacheDir) {
  const categories = {};
  for (const ent of readdirSync(cacheDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
    const dir = join(cacheDir, ent.name);
    const files = [];
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (f.isFile() && /\.(html|css)$/i.test(f.name)) {
        files.push(join(dir, f.name));
      }
    }
    if (files.length > 0) {
      categories[ent.name] = files.sort();
    }
  }
  return categories;
}

function countColors(text) {
  let count = 0;
  const hexes = text.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  for (const h of hexes) {
    if ([4, 5, 7, 9].includes(h.length)) count += 1;
  }
  const fns = text.match(/\b(?:rgba?|hsla?|oklch|oklab)\(\s*\d[^)]*\)/gi) || [];
  count += fns.length;
  return count;
}

function detectStack(content, filePath) {
  if (extname(filePath).toLowerCase() === '.css') return 'css';
  const hasStyleTag = /<style[\s>]/i.test(content);
  const hasTailwindHint = /<!--\s*tailwind|@tailwind|\bclass=["'][^"']*(?:flex|grid|bg-|text-|px-|py-|rounded-|hover:|transition)/i.test(content);
  if (hasTailwindHint && !hasStyleTag) return 'tailwind';
  if (hasTailwindHint && hasStyleTag) return 'mixed';
  return 'css';
}

function inspectSample(filePath, category, cacheDir) {
  const raw = readFileSync(filePath, 'utf8');
  const base = filePath.split(/[\\/]/).pop().replace(/\.(html|css)$/i, '');
  const sep = base.indexOf('_');
  const authorFromName = sep > 0 ? base.slice(0, sep) : 'unknown';
  const slug = sep > 0 ? base.slice(sep + 1) : base;
  const tagComment = raw.match(/(?:<!--|\/\*)\s*From Uiverse\.io[^\n]*/i)?.[0] || '';
  const tagsMatch = raw.match(/(?:Tags:\s*|<!--\s*tags:\s*)(.+?)(?:\s*(?:-->|\*\/)|$)/im)?.[1]?.trim() || '';
  const classes = [...new Set([...raw.matchAll(/class=["']([^"']+)["']/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean)))];
  return {
    file: relative(cacheDir, filePath).replace(/\\/g, '/'),
    category,
    authorFromFilename: authorFromName,
    slug,
    hasHeaderComment: Boolean(tagComment),
    hasTagsMeta: Boolean(tagsMatch),
    stack: detectStack(raw, filePath),
    rootClasses: classes.slice(0, 6),
    bytes: statSync(filePath).size,
  };
}

function median(nums) {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.noPull) {
    if (existsSync(join(opts.cache, '.git'))) {
      runGit(['-C', opts.cache, 'pull', '--ff-only']);
    } else {
      mkdirSync(dirname(opts.cache), { recursive: true });
      runGit(['clone', '--depth', '1', opts.repo, opts.cache]);
    }
  } else if (!existsSync(opts.cache)) {
    console.error(`Cache directory does not exist: ${opts.cache}`);
    process.exit(1);
  }

  const commitSha = existsSync(join(opts.cache, '.git')) ? runGit(['-C', opts.cache, 'rev-parse', 'HEAD']) : 'no-git';
  const license = detectLicense(opts.cache);
  const categories = collectCategories(opts.cache);
  const categoryCounts = Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, v.length]));
  const allFiles = Object.entries(categories).flatMap(([cat, files]) => files.map((f) => ({ cat, file: f })));

  // Stratified sample (>= 1 per category up to opts.sample)
  const samples = [];
  const picked = new Set();
  for (const [cat, files] of Object.entries(categories)) {
    if (files.length && samples.length < opts.sample) {
      samples.push(inspectSample(files[0], cat, opts.cache));
      picked.add(files[0]);
    }
  }
  for (const { cat, file } of allFiles) {
    if (samples.length >= opts.sample) break;
    if (!picked.has(file)) {
      samples.push(inspectSample(file, cat, opts.cache));
      picked.add(file);
    }
  }

  // Full-corpus stats
  let semanticHits = 0;
  let focusVisibleHits = 0;
  let reducedMotionHits = 0;
  const colorCounts = [];

  for (const { file } of allFiles) {
    const raw = readFileSync(file, 'utf8');
    if (/<(?:button|input|label)\b/i.test(raw)) semanticHits += 1;
    if (/:focus-visible\b/i.test(raw)) focusVisibleHits += 1;
    if (/prefers-reduced-motion/i.test(raw)) reducedMotionHits += 1;
    colorCounts.push(countColors(raw));
  }

  const total = allFiles.length;
  const pct = (n) => (total ? `${((n / total) * 100).toFixed(2)}%` : '0%');
  const summary = {
    cacheDir: opts.cache,
    commitSha,
    license,
    totalComponents: total,
    categoryCounts,
    metrics: {
      semanticTagRate: pct(semanticHits),
      semanticTagCount: semanticHits,
      focusVisibleRate: pct(focusVisibleHits),
      focusVisibleCount: focusVisibleHits,
      reducedMotionRate: pct(reducedMotionHits),
      reducedMotionCount: reducedMotionHits,
      medianHardcodedColors: median(colorCounts),
    },
    samples,
  };

  if (opts.out) {
    mkdirSync(dirname(opts.out), { recursive: true });
    writeFileSync(opts.out, JSON.stringify(summary, null, 2) + '\n', 'utf8');
  }

  console.log(JSON.stringify(summary, null, 2));
  if (!license.isMit) {
    console.error(`WARNING: Repository license is ${license.type}, not MIT. Skipping curation.`);
    process.exit(3);
  }
}

main();

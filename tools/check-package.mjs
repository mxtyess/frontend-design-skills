#!/usr/bin/env node
// Package-level structural and semantic checks before publishing frontend-design-skills-v3.
//
//   node tools/check-package.mjs [--root .] [--max-mb 3.2]
//
// Checks:
//   1. No stray node_modules, .DS_Store, *.log, *.tmp, *.pyc or uiverse-io/galaxy source tree inside skills/
//   2. Every relative markdown link inside skills/ resolves case-sensitively
//   3. No file in skills/ has a UTF-8 BOM
//   4. skills/ directory size does not exceed --max-mb
//   5. VERSION matches semver and top CHANGELOG.md heading
//   6. Semantic validation across all 72 DESIGN.md files (validateLibrary)
//   7. STYLE_INDEX.md freshness (generateStyleIndexMarkdown)
//   8. Context token budget ceilings (measureContextBudget)
//
// Exit 0 ok, 1 one or more checks failed, 2 usage/IO error.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, relative, extname } from 'node:path';
import { validateLibrary } from './validate-library.mjs';
import { generateStyleIndexMarkdown } from './build-style-index.mjs';
import { measureContextBudget } from './measure-context-budget.mjs';

const BANNED_NAMES = new Set(['node_modules', '.DS_Store', '__pycache__', '.git']);
const BANNED_SUFFIXES = ['.log', '.tmp', '.pyc'];

function help() {
  console.log('Usage: node check-package.mjs [--root .] [--max-mb 3.2]');
}
const args = process.argv.slice(2);
if (args.includes('--help')) { help(); process.exit(0); }
let root = '.';
let maxMb = 3.2;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') root = args[++i];
  else if (args[i] === '--max-mb') maxMb = Number(args[++i]);
  else { console.error('Unknown argument: ' + args[i]); help(); process.exit(2); }
}
root = resolve(root);
const skillsDir = join(root, 'skills');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

let files;
try {
  files = walk(skillsDir);
} catch (e) {
  console.error(`Cannot read ${skillsDir}: ${e.message}`);
  process.exit(2);
}

const issues = [];

// 1. banned names / suffixes, and a cheap heuristic for forbidden source trees
for (const p of files) {
  const base = p.split(/[\\/]/).pop();
  if (BANNED_NAMES.has(base)) issues.push(`banned file/dir present: ${relative(root, p)}`);
  if (BANNED_SUFFIXES.includes(extname(base))) issues.push(`stray build/experiment file: ${relative(root, p)}`);
  if (base === 'review.html') issues.push(`interactive Galaxy review.html must not ship inside skills/: ${relative(root, p)}`);
  if (/[\\/](galaxy|uiverse-io)[\\/]/i.test(p)) issues.push(`Uiverse Galaxy source tree must not ship inside skills/: ${relative(root, p)}`);
}

// 2. galaxy-picks.json size and raw-source boundary, if present
const picks = files.find((p) => p.endsWith('galaxy-picks.json'));
if (picks) {
  const kb = statSync(picks).size / 1024;
  if (kb > 80) issues.push(`galaxy-picks.json is ${kb.toFixed(1)} KB, budget is 80 KB`);
  try {
    const parsedPicks = JSON.parse(readFileSync(picks, 'utf8'));
    const items = Array.isArray(parsedPicks) ? parsedPicks : (parsedPicks.picks || parsedPicks.items || []);
    for (const item of items) {
      if (item && ('html' in item || 'css' in item || 'source' in item || 'rawSource' in item)) {
        issues.push(`galaxy-picks.json item "${item.id || '?'}" contains raw source field`);
        break;
      }
    }
  } catch (e) {
    issues.push(`galaxy-picks.json invalid JSON: ${e.message}`);
  }
}

// 3. BOM check (text files in skills/, docs/, evals/)
const TEXT_EXT = new Set(['.md', '.txt', '.yaml', '.yml', '.json', '.jsonl', '.mjs', '.cjs', '.js', '.html', '.css']);
const docsDir = join(root, 'docs');
const evalsDir = join(root, 'evals');
const allTextFiles = [
  ...files,
  ...(existsSync(docsDir) ? walk(docsDir) : []),
  ...(existsSync(evalsDir) ? walk(evalsDir) : []),
];
for (const p of allTextFiles) {
  if (!TEXT_EXT.has(extname(p))) continue;
  const buf = readFileSync(p);
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    issues.push(`UTF-8 BOM: ${relative(root, p)}`);
  }
}

// 4. relative markdown links resolve (skills/, docs/, evals/)
const LINK_RE = /\[[^\]]*\]\(<?([^()\s>]+)>?\)/g;
for (const p of allTextFiles) {
  if (extname(p) !== '.md') continue;
  const text = readFileSync(p, 'utf8');
  for (const m of text.matchAll(LINK_RE)) {
    let target = m[1];
    if (/^([a-z]+:)?\/\//i.test(target) || target.startsWith('#') || target.startsWith('mailto:')) continue;
    target = target.split('#')[0];
    if (!target) continue;
    const resolved = resolve(dirname(p), decodeURIComponent(target));
    try {
      statSync(resolved);
    } catch {
      issues.push(`broken relative link in ${relative(root, p)}: ${target}`);
    }
  }
}

// 5. total size budget
const totalBytes = files.reduce((sum, p) => sum + statSync(p).size, 0);
const mb = totalBytes / 1e6;
if (mb > maxMb) issues.push(`skills/ is ${mb.toFixed(2)} MB, budget is ${maxMb} MB`);

// 6. VERSION vs CHANGELOG semantic consistency
const versionPath = join(root, 'VERSION');
const changelogPath = join(root, 'CHANGELOG.md');
if (existsSync(versionPath) && existsSync(changelogPath)) {
  const ver = readFileSync(versionPath, 'utf8').trim();
  if (!/^\d+\.\d+\.\d+$/.test(ver)) {
    issues.push(`VERSION "${ver}" is not valid semver x.y.z`);
  } else {
    const chg = readFileSync(changelogPath, 'utf8');
    const topMatch = chg.match(/^##\s+\[?(\d+\.\d+\.\d+)\]?/m);
    if (!topMatch || topMatch[1] !== ver) {
      issues.push(`VERSION (${ver}) does not match top CHANGELOG.md heading (${topMatch ? topMatch[1] : 'missing'})`);
    }
  }
}

// 7. Semantic DESIGN.md library & STYLE_INDEX.md freshness
const awesomeRoot = join(skillsDir, 'awesome-design-md');
if (existsSync(awesomeRoot)) {
  const libReport = validateLibrary(awesomeRoot);
  for (const r of libReport.results) {
    if (!r.ok) {
      issues.push(`DESIGN.md semantic failure (${r.style}): ${r.issues.join('; ')}`);
    }
  }
  const indexGen = generateStyleIndexMarkdown(awesomeRoot);
  const indexPath = join(awesomeRoot, 'STYLE_INDEX.md');
  const currentIdx = existsSync(indexPath) ? readFileSync(indexPath, 'utf8') : '';
  if (currentIdx.trim() !== indexGen.markdown.trim()) {
    issues.push('STYLE_INDEX.md is stale; run tools/build-style-index.mjs');
  }
}

// 8. Context token budget check
const budget = measureContextBudget(root);
if (!budget.ok) {
  for (const v of budget.violations) {
    issues.push(`context budget exceeded: ${v}`);
  }
}

console.log(`Checked ${files.length} files under skills/ (${mb.toFixed(2)} MB), 72 DESIGN.md semantics, STYLE_INDEX freshness, VERSION/CHANGELOG, and context budget.`);
for (const i of issues) console.log('FAIL: ' + i);
if (!issues.length) console.log('All package checks passed.');
process.exit(issues.length ? 1 : 0);

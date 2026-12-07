#!/usr/bin/env node
// Validate every design-md/<style>/DESIGN.md: frontmatter parses, required
// fields and semantic enums/colors are valid, canonical sections match status,
// and DESIGN.md content does not violate anti-slop terminology or glass rules.
//
//   node tools/validate-library.mjs [--root skills/awesome-design-md] [--out report.json]
//
// Exit 0: all styles valid. Exit 1: one or more problems. Exit 2: usage/IO error.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFrontmatter } from './frontmatter.mjs';

export const CANON_SECTIONS = [
  'Overview', 'Colors', 'Typography', 'Layout', 'Elevation & Depth', 'Shapes',
  'Components', "Do's and Don'ts", 'Responsive Behavior', 'Iteration Guide', 'Known Gaps',
];
export const REQUIRED_FIELDS = [
  'version', 'name', 'description', 'surface', 'mode', 'fonts',
  'status', 'category', 'density', 'accent',
];
export const VALID_SURFACE = new Set(['marketing', 'app', 'both']);
export const VALID_MODE = new Set(['light', 'dark', 'both']);
export const VALID_STATUS = new Set([
  'complete', 'incomplete_sections', 'legacy_format', 'custom_app_spec', 'stub',
]);
export const VALID_DENSITY = new Set(['低', '中', '高']);

export const FORBIDDEN_SLOP_TERMS = [
  '赋能', '一站式', '重新定义', '极致体验', '无缝衔接', '打造闭环',
  'Lorem ipsum', 'Acme Corp',
];

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const NO_ACCENT_SENTINEL_RE = /^—（.*无.*强调色）$/;

/**
 * Validate CSS color literal (hex / rgb / rgba / hsl / hsla) or explicit no-accent sentinel.
 */
export function isValidAccent(val) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (!s) return false;
  if (HEX_RE.test(s)) return true;
  if (NO_ACCENT_SENTINEL_RE.test(s)) return true;

  // Legacy comma syntax: rgb(r, g, b) / rgba(r, g, b, a)
  const rgbComma = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+%?))?\s*\)$/i);
  if (rgbComma) {
    const channels = [Number(rgbComma[1]), Number(rgbComma[2]), Number(rgbComma[3])];
    if (channels.some((c) => c < 0 || c > 255)) return false;
    if (rgbComma[4] !== undefined) {
      const a = rgbComma[4].endsWith('%') ? Number(rgbComma[4].slice(0, -1)) / 100 : Number(rgbComma[4]);
      if (Number.isNaN(a) || a < 0 || a > 1) return false;
    }
    return true;
  }

  // Modern space syntax: rgb(r g b / a)
  const rgbSpace = s.match(/^rgba?\(\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i);
  if (rgbSpace) {
    const channels = [Number(rgbSpace[1]), Number(rgbSpace[2]), Number(rgbSpace[3])];
    if (channels.some((c) => c < 0 || c > 255)) return false;
    if (rgbSpace[4] !== undefined) {
      const a = rgbSpace[4].endsWith('%') ? Number(rgbSpace[4].slice(0, -1)) / 100 : Number(rgbSpace[4]);
      if (Number.isNaN(a) || a < 0 || a > 1) return false;
    }
    return true;
  }

  // hsl(...) / hsla(...)
  const hslMatch = s.match(/^hsla?\(\s*-?[0-9.]+(?:deg|rad|grad|turn)?(?:\s*,\s*|\s+)[0-9.]+%(?:\s*,\s*|\s+)[0-9.]+%(?:\s*(?:,|\/)\s*[0-9.]+%?)?\s*\)$/i);
  if (hslMatch) return true;

  return false;
}

function scanSlopContent(fm, body) {
  const hits = [];
  const desc = typeof fm.description === 'string' ? fm.description : '';
  for (const term of FORBIDDEN_SLOP_TERMS) {
    if (desc.toLowerCase().includes(term.toLowerCase())) {
      hits.push(`anti-slop forbidden term in description: "${term}"`);
    }
  }

  const lines = body.split(/\r?\n/);
  let currentSection = '';
  let inCssFence = false;
  let cssBlock = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h2 = line.match(/^## (.+)$/);
    if (h2) {
      currentSection = h2[1].trim();
      continue;
    }
    const fence = line.match(/^```(.*)$/);
    if (fence) {
      if (!inCssFence && /css/i.test(fence[1])) {
        inCssFence = true;
        cssBlock = [];
      } else if (inCssFence) {
        inCssFence = false;
        const cssText = cssBlock.join('\n');
        // Check single-declaration url(#...) + blur(...) without lens-supported gate
        const rules = cssText.split('}');
        for (const r of rules) {
          if (/backdrop-filter\s*:[^;]*url\(#[^)]+\)[^;]*blur\(/i.test(r) &&
              !/\[data-lens-supported|\.lens-supported/i.test(r)) {
            hits.push(`anti-slop glass violation in CSS fence near line ${i + 1}: url(#...) mixed with blur() without lens-supported guard`);
          }
        }
      }
      continue;
    }
    if (inCssFence) {
      cssBlock.push(line);
      continue;
    }

    // Skip negative/avoid guidance lines inside Do's and Don'ts
    const trimmed = line.trim();
    const isDontLine =
      currentSection === "Do's and Don'ts" &&
      /^(?:[-*]\s*)?(?:don['’]t|avoid|never|prohibit|❌|禁止|避免)/i.test(trimmed);
    const isPlaceholderWarning = /(?:avoid|never|no|replace)\s+.*(?:lorem\s+ipsum|acme\s+corp)/i.test(trimmed);
    if (isDontLine || isPlaceholderWarning) continue;

    for (const term of FORBIDDEN_SLOP_TERMS) {
      if (line.toLowerCase().includes(term.toLowerCase())) {
        hits.push(`anti-slop forbidden term at line ${i + 1}: "${term}"`);
      }
    }
  }
  return hits;
}

export function validateLibrary(awesomeRoot) {
  const root = resolve(awesomeRoot);
  const dmDir = join(root, 'design-md');
  const styles = readdirSync(dmDir).filter((s) => statSync(join(dmDir, s)).isDirectory()).sort();

  const results = [];
  for (const style of styles) {
    const filePath = join(dmDir, style, 'DESIGN.md');
    const issues = [];
    let raw;
    try {
      raw = readFileSync(filePath, 'utf8');
    } catch (e) {
      results.push({ style, ok: false, issues: ['DESIGN.md missing: ' + e.message] });
      continue;
    }
    if (raw.charCodeAt(0) === 0xfeff) {
      issues.push('contains UTF-8 BOM');
    }
    const { fm, body } = parseFrontmatter(raw);
    if (!fm) {
      results.push({ style, ok: false, issues: ['no parseable frontmatter'] });
      continue;
    }
    for (const f of REQUIRED_FIELDS) {
      if (!(f in fm) || fm[f] === undefined || fm[f] === null || fm[f] === '') {
        issues.push(`missing field: ${f}`);
      }
    }
    if (fm.surface && !VALID_SURFACE.has(fm.surface)) issues.push(`invalid surface: ${fm.surface}`);
    if (fm.mode && !VALID_MODE.has(fm.mode)) issues.push(`invalid mode: ${fm.mode}`);
    if (fm.status && !VALID_STATUS.has(fm.status)) issues.push(`invalid status: ${fm.status}`);
    if (fm.density && !VALID_DENSITY.has(fm.density)) issues.push(`invalid density: ${fm.density}`);
    if (fm.accent !== undefined && !isValidAccent(fm.accent)) {
      issues.push(`invalid accent color or sentinel: ${fm.accent}`);
    }
    if (fm.fonts && typeof fm.fonts.proprietary !== 'boolean') {
      issues.push('fonts.proprietary must be true/false');
    }
    if ((fm.status === 'stub') !== Boolean(fm.stub)) {
      issues.push('status === "stub" and stub: true must match');
    }

    const headers = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
    const missingSections = CANON_SECTIONS.filter((h) => !headers.includes(h));
    if (fm.status === 'complete' && missingSections.length) {
      issues.push('status is complete but missing sections: ' + missingSections.join(', '));
    }
    if (fm.status === 'incomplete_sections' && missingSections.length === 0) {
      issues.push("status is incomplete_sections but all canonical sections are present; update status to 'complete'");
    }
    if ((fm.status === 'incomplete_sections' || fm.status === 'legacy_format' || fm.status === 'stub') &&
        JSON.stringify((fm.missing_sections || []).slice().sort()) !== JSON.stringify(missingSections.slice().sort())) {
      issues.push(`missing_sections field (${JSON.stringify(fm.missing_sections)}) does not match the actual headers (${JSON.stringify(missingSections)})`);
    }

    issues.push(...scanSlopContent(fm, body));
    results.push({ style, ok: issues.length === 0, issues, missingSections, status: fm.status });
  }

  const failed = results.filter((r) => !r.ok);
  return { total: results.length, failed: failed.length, results };
}

function help() {
  console.log('Usage: node validate-library.mjs [--root <awesome-design-md dir>] [--out report.json]');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { help(); process.exit(0); }
  let root = 'skills/awesome-design-md';
  let out = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root') root = args[++i];
    else if (args[i] === '--out') out = args[++i];
    else { console.error('Unknown argument: ' + args[i]); help(); process.exit(2); }
  }
  root = resolve(root);

  let summary;
  try {
    summary = validateLibrary(root);
  } catch (e) {
    console.error(`Cannot read ${join(root, 'design-md')}: ${e.message}`);
    process.exit(2);
  }

  for (const r of summary.results) {
    console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${r.style}${r.issues.length ? ': ' + r.issues.join(' | ') : ''}`);
  }
  console.log(`\n${summary.total - summary.failed}/${summary.total} styles valid.`);
  if (out) {
    writeFileSync(resolve(out), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  }
  process.exit(summary.failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

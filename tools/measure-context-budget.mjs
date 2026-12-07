#!/usr/bin/env node
// Measure context window token budget across both skills and simulate 7 canonical
// task-routing loading paths (progressive disclosure audit).
//
//   node tools/measure-context-budget.mjs [--root .] [--check] [--out <json>] [--json]
//
// Exit 0 ok, 1 budget ceiling exceeded (--check), 2 usage/IO error.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFrontmatter } from './frontmatter.mjs';

const BUDGET_CEILINGS = {
  'discovery-idle': 450,
  '01-small-tweak': 7500,
  '02-new-page-open': 14000,
  '03-refactor-existing': 18000,
  '04-named-brand-direct': 26000,
  '05-unpicked-brand-refactor-worst-case': 38000,
  '06-liquid-glass-3d-stage': 16500,
};

export function countTokens(text) {
  let cjkChars = 0;
  let asciiChars = 0;
  let otherChars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if ((code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3400 && code <= 0x4dbf) || (code >= 0x3000 && code <= 0x303f) || (code >= 0xff00 && code <= 0xffef)) {
      cjkChars++;
    } else if (code <= 0x7f) {
      asciiChars++;
    } else {
      otherChars++;
    }
  }
  const tokensModern = Math.ceil(asciiChars / 4.0 + cjkChars * 0.75 + otherChars * 1.0);
  const tokensConservative = Math.ceil(asciiChars / 3.8 + cjkChars * 1.3 + otherChars * 1.15);
  return {
    bytes: Buffer.byteLength(text, 'utf8'),
    chars: text.length,
    lines: text.split(/\r?\n/).length,
    cjkChars,
    asciiChars,
    otherChars,
    tokensModern,
    tokensConservative,
  };
}

function listFiles(dir, predicate) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (predicate(p)) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

export function measureContextBudget(rootDir = '.') {
  const root = resolve(rootDir);
  const skillsDir = join(root, 'skills');
  const craftDir = join(skillsDir, 'frontend-design-craft');
  const awesomeDir = join(skillsDir, 'awesome-design-md');

  const fileStats = {};
  const measureRel = (relPath) => {
    const abs = join(skillsDir, relPath);
    const text = readFileSync(abs, 'utf8');
    fileStats[relPath] = countTokens(text);
    return fileStats[relPath];
  };

  // Measure all core craft + awesome markdown files (excluding 72 design-md files first)
  const coreMd = [
    ...listFiles(craftDir, (p) => p.endsWith('.md')),
    ...listFiles(awesomeDir, (p) => p.endsWith('.md') && !p.includes(`${join('awesome-design-md', 'design-md')}`)),
  ];
  for (const abs of coreMd) {
    const rel = relative(skillsDir, abs).replace(/\\/g, '/');
    measureRel(rel);
  }

  // Measure frontmatter discovery footprint (name + description only)
  const discoveryTexts = [];
  for (const rel of ['awesome-design-md/SKILL.md', 'frontend-design-craft/SKILL.md']) {
    const raw = readFileSync(join(skillsDir, rel), 'utf8');
    const { fm } = parseFrontmatter(raw);
    discoveryTexts.push(`name: ${fm?.name || ''}\ndescription: ${fm?.description || ''}`);
  }
  const discoveryStats = countTokens(discoveryTexts.join('\n---\n'));

  // Measure all 72 DESIGN.md files
  const dmDir = join(awesomeDir, 'design-md');
  const dmEntries = readdirSync(dmDir)
    .filter((d) => statSync(join(dmDir, d)).isDirectory())
    .map((style) => {
      const rel = `awesome-design-md/design-md/${style}/DESIGN.md`;
      const raw = readFileSync(join(skillsDir, rel), 'utf8');
      return { style, rel, ...countTokens(raw) };
    })
    .sort((a, b) => a.tokensConservative - b.tokensConservative);

  const dmMin = dmEntries[0];
  const dmMedian = dmEntries[Math.floor(dmEntries.length / 2)];
  const dmP90 = dmEntries[Math.floor(dmEntries.length * 0.9)];
  const dmMax = dmEntries[dmEntries.length - 1];

  const sumRoute = (id, files, syntheticTokens = null) => {
    if (syntheticTokens) {
      return {
        id,
        files,
        ceilingConservative: BUDGET_CEILINGS[id] ?? null,
        ...syntheticTokens,
        withinBudget: BUDGET_CEILINGS[id] ? syntheticTokens.tokensConservative <= BUDGET_CEILINGS[id] : true,
      };
    }
    let bytes = 0;
    let chars = 0;
    let tokensModern = 0;
    let tokensConservative = 0;
    for (const f of files) {
      const s = fileStats[f] || countTokens(readFileSync(join(skillsDir, f), 'utf8'));
      bytes += s.bytes;
      chars += s.chars;
      tokensModern += s.tokensModern;
      tokensConservative += s.tokensConservative;
    }
    const ceilingConservative = BUDGET_CEILINGS[id] ?? null;
    return {
      id,
      files,
      bytes,
      chars,
      tokensModern,
      tokensConservative,
      ceilingConservative,
      withinBudget: ceilingConservative ? tokensConservative <= ceilingConservative : true,
    };
  };

  const routes = [
    sumRoute('discovery-idle', ['awesome-design-md/SKILL.md#frontmatter', 'frontend-design-craft/SKILL.md#frontmatter'], discoveryStats),
    sumRoute('01-small-tweak', ['frontend-design-craft/SKILL.md', 'frontend-design-craft/references/visual-review.md']),
    sumRoute('02-new-page-open', [
      'frontend-design-craft/SKILL.md',
      'frontend-design-craft/references/design-foundations.md',
      'frontend-design-craft/references/directions.md',
      'frontend-design-craft/references/visual-review.md',
      'frontend-design-craft/references/anti-slop-checklist.md',
    ]),
    sumRoute('03-refactor-existing', [
      'frontend-design-craft/SKILL.md',
      'frontend-design-craft/references/refactor-playbook.md',
      'frontend-design-craft/references/data-display.md',
      'frontend-design-craft/references/component-recipes.md',
      'frontend-design-craft/references/visual-review.md',
      'frontend-design-craft/references/anti-slop-checklist.md',
    ]),
    sumRoute('04-named-brand-direct', [
      'awesome-design-md/SKILL.md',
      dmMedian.rel,
      'frontend-design-craft/SKILL.md',
      'frontend-design-craft/references/style-translation.md',
      'frontend-design-craft/references/visual-review.md',
      'frontend-design-craft/references/anti-slop-checklist.md',
    ]),
    sumRoute('05-unpicked-brand-refactor-worst-case', [
      'awesome-design-md/SKILL.md',
      'awesome-design-md/STYLE_INDEX.md',
      'awesome-design-md/references/style-selection.md',
      dmP90.rel,
      'frontend-design-craft/SKILL.md',
      'frontend-design-craft/references/style-translation.md',
      'frontend-design-craft/references/refactor-playbook.md',
      'frontend-design-craft/references/data-display.md',
      'frontend-design-craft/references/visual-review.md',
      'frontend-design-craft/references/anti-slop-checklist.md',
    ]),
    sumRoute('06-liquid-glass-3d-stage', [
      'frontend-design-craft/SKILL.md',
      'frontend-design-craft/references/liquid-glass.md',
      'frontend-design-craft/references/dark-and-media-stage.md',
      'frontend-design-craft/references/visual-review.md',
      'frontend-design-craft/references/anti-slop-checklist.md',
    ]),
  ];

  const violations = routes.filter((r) => !r.withinBudget).map((r) => `${r.id}: ${r.tokensConservative} > ceiling ${r.ceilingConservative}`);
  return {
    measuredAt: new Date().toISOString(),
    ok: violations.length === 0,
    violations,
    fileStats,
    designMdDistribution: {
      count: dmEntries.length,
      min: { style: dmMin.style, bytes: dmMin.bytes, tokensModern: dmMin.tokensModern, tokensConservative: dmMin.tokensConservative },
      median: { style: dmMedian.style, bytes: dmMedian.bytes, tokensModern: dmMedian.tokensModern, tokensConservative: dmMedian.tokensConservative },
      p90: { style: dmP90.style, bytes: dmP90.bytes, tokensModern: dmP90.tokensModern, tokensConservative: dmP90.tokensConservative },
      max: { style: dmMax.style, bytes: dmMax.bytes, tokensModern: dmMax.tokensModern, tokensConservative: dmMax.tokensConservative },
    },
    routes,
  };
}

function help() {
  console.log('Usage: node tools/measure-context-budget.mjs [--root .] [--check] [--out <file.json>] [--json]');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { help(); process.exit(0); }
  const check = args.includes('--check');
  const asJson = args.includes('--json');
  let root = '.';
  let out = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root') root = args[++i];
    else if (args[i] === '--out') out = args[++i];
    else if (args[i] !== '--check' && args[i] !== '--json') {
      console.error(`Unknown argument: ${args[i]}`);
      help();
      process.exit(2);
    }
  }

  let report;
  try {
    report = measureContextBudget(root);
  } catch (e) {
    console.error(`Error measuring context budget: ${e.message}`);
    process.exit(2);
  }

  if (out) {
    const outPath = resolve(out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('Route Context Budget Report:');
    for (const r of report.routes) {
      const status = r.withinBudget ? 'PASS' : 'FAIL';
      console.log(`  [${status}] ${r.id.padEnd(36)} files=${String(r.files.length).padStart(2)} | modern=${String(r.tokensModern).padStart(6)} tok | conservative=${String(r.tokensConservative).padStart(6)} tok (ceiling=${r.ceilingConservative})`);
    }
    const d = report.designMdDistribution;
    console.log(`\nDESIGN.md (${d.count} files): min=${d.min.style}(${d.min.tokensConservative}), median=${d.median.style}(${d.median.tokensConservative}), p90=${d.p90.style}(${d.p90.tokensConservative}), max=${d.max.style}(${d.max.tokensConservative}) conservative tok`);
    if (report.violations.length) {
      for (const v of report.violations) console.log(`FAIL: ${v}`);
    }
  }

  if (check && !report.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

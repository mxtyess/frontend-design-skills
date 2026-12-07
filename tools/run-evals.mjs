#!/usr/bin/env node
// Executable regression suite for frontend-design-skills-v3.
// Runs deterministic checks across all 11 eval cases, SLOP-001..010 fixtures,
// liquid-glass contrast self-test, style decision logger self-test, and
// offline routing accuracy.
//
//   node tools/run-evals.mjs [--root .] [--out evals/results/eval-harness-report.json] [--json]
//
// Exit 0 all pass, 1 assertion failed, 2 usage/IO error.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function runNode(rootDir, scriptRel, args) {
  const res = spawnSync(process.execPath, [join(rootDir, scriptRel), ...args], {
    cwd: rootDir,
    encoding: 'utf8',
    windowsHide: true,
  });
  return {
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
}

function help() {
  console.log('Usage: node tools/run-evals.mjs [--root .] [--out evals/results/eval-harness-report.json] [--json]');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { help(); process.exit(0); }

  let root = '.';
  let out = 'evals/results/eval-harness-report.json';
  let asJson = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root') root = args[++i];
    else if (args[i] === '--out') out = args[++i];
    else if (args[i] === '--json') asJson = true;
    else { console.error(`Unknown argument: ${args[i]}`); help(); process.exit(2); }
  }

  const rootDir = resolve(root);
  const checks = [];
  const record = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });

  // 1. Validate all 11 cases in evals/cases.json & budget route linkage
  const cases = JSON.parse(readFileSync(join(rootDir, 'evals/cases.json'), 'utf8'));
  const budgetRes = runNode(rootDir, 'tools/measure-context-budget.mjs', ['--check', '--json']);
  const budgetData = JSON.parse(budgetRes.stdout);
  const budgetMap = new Map(budgetData.routes.map((r) => [r.id, r]));

  const caseIssues = [];
  for (const c of cases) {
    if (!existsSync(join(rootDir, c.markdownFile))) caseIssues.push(`${c.id}: missing ${c.markdownFile}`);
    for (const f of c.mustReadFiles) {
      if (!existsSync(join(rootDir, f))) caseIssues.push(`${c.id}: missing mustReadFile ${f}`);
    }
    const route = budgetMap.get(c.budgetRoute);
    if (!route) caseIssues.push(`${c.id}: unknown budgetRoute ${c.budgetRoute}`);
    else if (!route.withinBudget) caseIssues.push(`${c.id}: route ${c.budgetRoute} exceeded ceiling`);
  }
  record('eval-cases-manifest', cases.length === 11 && caseIssues.length === 0, {
    caseCount: cases.length,
    issues: caseIssues,
  });

  // 2. Fail fixtures must trigger ALL 10 anti-slop rules SLOP-001..SLOP-010
  const slopFailRes = runNode(rootDir, 'skills/frontend-design-craft/scripts/lint-anti-slop.mjs', [
    '--src', 'evals/fixtures/fail', '--json',
  ]);
  let slopFailJson = null;
  try { slopFailJson = JSON.parse(slopFailRes.stdout); } catch { /* handled below */ }
  const triggeredRules = new Set((slopFailJson?.findings || []).map((f) => f.rule));
  const expectedRules = Array.from({ length: 10 }, (_, i) => `SLOP-${String(i + 1).padStart(3, '0')}`);
  const missingRules = expectedRules.filter((r) => !triggeredRules.has(r));
  record('anti-slop-fail-fixtures', slopFailRes.status === 1 && missingRules.length === 0, {
    exitCode: slopFailRes.status,
    triggeredRules: [...triggeredRules].sort(),
    missingRules,
  });

  // 3. Pass fixture & built-in examples must pass strict anti-slop & hardcoded color & CSS glass gates
  const passAntiSlop = runNode(rootDir, 'skills/frontend-design-craft/scripts/lint-anti-slop.mjs', [
    '--src', 'evals/fixtures/pass/clean-dashboard-glass.html', '--strict', '--json',
  ]);
  const passColors = runNode(rootDir, 'skills/frontend-design-craft/scripts/lint-hardcoded-colors.mjs', [
    '--src', 'evals/fixtures/pass',
  ]);
  const passGlassCss = runNode(rootDir, 'skills/frontend-design-craft/scripts/check-glass-contrast.mjs', [
    '--css', 'evals/fixtures/pass/clean-dashboard-glass.html', '--json',
  ]);
  const examplesAntiSlop = runNode(rootDir, 'skills/frontend-design-craft/scripts/lint-anti-slop.mjs', [
    '--src', 'skills/frontend-design-craft/references/examples', '--strict', '--json',
  ]);
  const examplesColors = runNode(rootDir, 'skills/frontend-design-craft/scripts/lint-hardcoded-colors.mjs', [
    '--src', 'skills/frontend-design-craft/references/examples',
  ]);
  record('anti-slop-pass-fixtures-and-examples',
    passAntiSlop.status === 0 && passColors.status === 0 && passGlassCss.status === 0 &&
    examplesAntiSlop.status === 0 && examplesColors.status === 0,
    {
      passAntiSlopExit: passAntiSlop.status,
      passColorsExit: passColors.status,
      passGlassCssExit: passGlassCss.status,
      examplesAntiSlopExit: examplesAntiSlop.status,
      examplesColorsExit: examplesColors.status,
    }
  );

  // 4. Liquid glass self-test + fail fixture CSS rejection
  const glassSelf = runNode(rootDir, 'skills/frontend-design-craft/scripts/check-glass-contrast.mjs', ['--self-test', '--json']);
  const glassFailCss = runNode(rootDir, 'skills/frontend-design-craft/scripts/check-glass-contrast.mjs', [
    '--css', 'evals/fixtures/fail/slop-dashboard-glass.html', '--json',
  ]);
  record('liquid-glass-gate', glassSelf.status === 0 && glassFailCss.status === 1, {
    selfTestExit: glassSelf.status,
    failCssExit: glassFailCss.status,
  });

  // 5. Style decision logger self-test
  const styleLogSelf = runNode(rootDir, 'skills/frontend-design-craft/scripts/log-style-decision.mjs', ['--self-test', '--json']);
  record('style-decision-logger', styleLogSelf.status === 0, {
    selfTestExit: styleLogSelf.status,
  });

  // 6. Heuristic routing benchmark
  const routingHeuristic = runNode(rootDir, 'tools/eval-routing.mjs', ['--mode', 'heuristic', '--compare-v2', '--json']);
  let routingJson = null;
  try { routingJson = JSON.parse(routingHeuristic.stdout); } catch { /* handled below */ }
  record('routing-heuristic-benchmark', routingHeuristic.status === 0 && Boolean(routingJson?.ok), {
    accuracy: routingJson?.current?.accuracy ?? null,
    v2Accuracy: routingJson?.v2Baseline?.accuracy ?? null,
    unintendedDualTriggers: routingJson?.current?.unintendedDualTriggers ?? null,
  });

  const allOk = checks.every((c) => c.ok);
  const report = {
    executedAt: new Date().toISOString(),
    ok: allOk,
    passed: checks.filter((c) => c.ok).length,
    total: checks.length,
    checks,
  };

  if (out) {
    const outPath = resolve(rootDir, out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Executable Eval Harness (${report.passed}/${report.total} suites passed)`);
    for (const c of checks) {
      console.log(`  [${c.ok ? 'PASS' : 'FAIL'}] ${c.name}: ${JSON.stringify(c.detail)}`);
    }
  }

  process.exit(allOk ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

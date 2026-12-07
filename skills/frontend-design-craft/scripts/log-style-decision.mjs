#!/usr/bin/env node
// Machine-readable style decision logger & calibration aggregator.
// Replaces ad-hoc one-line markdown notes with structured JSONL records + automatic
// calibration signals (PROMOTE / DEMOTE / CODIFY_DEFAULT) for Default Style Mapping.
//
//   node log-style-decision.mjs append --log <file.jsonl> --scenario <slug> --style <id|custom> --outcome <kept|heavily_modified|swapped|custom_built> [...]
//   node log-style-decision.mjs summary --log <file.jsonl> [--min-deliveries 3] [--json]
//   node log-style-decision.mjs --self-test
//
// Exit 0 ok, 1 validation/threshold failure, 2 usage/IO error.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const VALID_SCENARIOS = new Set([
  'dev-tool-agent-console',
  'saas-dashboard',
  'consumer-polished',
  'pet-health-wellness',
  'crypto-fintech',
  'ai-lab-model',
  'docs-portal',
  'luxury-brand-landing',
  'custom-other',
]);

export const VALID_OUTCOMES = new Set(['kept', 'heavily_modified', 'swapped', 'custom_built']);
export const VALID_SURFACES = new Set(['app', 'marketing', 'both']);
export const VALID_GLASS_TIERS = new Set(['none', 'L0', 'L1', 'L2', 'L3']);

function checkKnownStyle(styleId) {
  if (!styleId || styleId === 'custom') return { known: true };
  const siblingDesignMd = resolve(__dirname, '..', '..', 'awesome-design-md', 'design-md', styleId, 'DESIGN.md');
  return { known: existsSync(siblingDesignMd), path: siblingDesignMd };
}

export function appendDecision(opts) {
  if (!opts.log) throw new Error('--log is required');
  if (!opts.scenario || !VALID_SCENARIOS.has(opts.scenario)) {
    throw new Error(`Invalid --scenario "${opts.scenario}". Valid: ${[...VALID_SCENARIOS].join(', ')}`);
  }
  if (!opts.style) throw new Error('--style is required');
  if (!opts.outcome || !VALID_OUTCOMES.has(opts.outcome)) {
    throw new Error(`Invalid --outcome "${opts.outcome}". Valid: ${[...VALID_OUTCOMES].join(', ')}`);
  }
  if (opts.surface && !VALID_SURFACES.has(opts.surface)) {
    throw new Error(`Invalid --surface "${opts.surface}". Valid: ${[...VALID_SURFACES].join(', ')}`);
  }
  if (opts.glassTier && !VALID_GLASS_TIERS.has(opts.glassTier)) {
    throw new Error(`Invalid --glass-tier "${opts.glassTier}". Valid: ${[...VALID_GLASS_TIERS].join(', ')}`);
  }

  const date = opts.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Invalid --date "${date}" (expected YYYY-MM-DD)`);
  }

  const confirmations = opts.confirmations
    ? opts.confirmations.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const styleCheck = checkKnownStyle(opts.style);
  const warnings = [];
  if (!styleCheck.known) {
    warnings.push(`Unknown style "${opts.style}" (not found at sibling awesome-design-md/design-md/${opts.style}/DESIGN.md)`);
  }

  const record = {
    date,
    project: opts.project || null,
    scenario: opts.scenario,
    style: opts.style,
    outcome: opts.outcome,
    replaced_by: opts.replacedBy || null,
    surface: opts.surface || 'app',
    glass_tier: opts.glassTier || 'none',
    confirmations,
    deviations: opts.deviations || '',
  };

  const logPath = resolve(opts.log);
  mkdirSync(dirname(logPath), { recursive: true });
  appendFileSync(logPath, JSON.stringify(record) + '\n', 'utf8');

  const mdLine = `- ${record.date} | 场景: ${record.scenario} | 选定风格: ${record.style} (${record.outcome}${record.replaced_by ? ' -> ' + record.replaced_by : ''}) | 材质档位: ${record.glass_tier} | 人工确认项: ${confirmations.length ? confirmations.join(', ') : '无'} | 偏离/调整: ${record.deviations || '无'}`;
  return { ok: true, logPath, record, markdownLine: mdLine, warnings };
}

export function summarizeDecisions(logPath, minDeliveries = 3) {
  const abs = resolve(logPath);
  if (!existsSync(abs)) throw new Error(`Log file not found: ${abs}`);
  const lines = readFileSync(abs, 'utf8').split(/\r?\n/);
  const records = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      records.push(JSON.parse(trimmed));
    } catch (e) {
      throw new Error(`Malformed JSON at ${abs}:${i + 1}: ${e.message}`);
    }
  }

  const byScenario = {};
  const confirmationCounts = {};

  for (const r of records) {
    const sc = r.scenario || 'custom-other';
    if (!byScenario[sc]) byScenario[sc] = { total: 0, styles: {} };
    byScenario[sc].total++;

    const st = r.style || 'custom';
    if (!byScenario[sc].styles[st]) {
      byScenario[sc].styles[st] = { count: 0, kept: 0, heavily_modified: 0, swapped: 0, custom_built: 0 };
    }
    const bucket = byScenario[sc].styles[st];
    bucket.count++;
    if (bucket[r.outcome] !== undefined) bucket[r.outcome]++;

    for (const tag of r.confirmations || []) {
      confirmationCounts[tag] = (confirmationCounts[tag] || 0) + 1;
    }
  }

  const calibrationSignals = [];
  for (const [scenario, data] of Object.entries(byScenario)) {
    for (const [style, counts] of Object.entries(data.styles)) {
      const keptRate = Number((counts.kept / counts.count).toFixed(3));
      const overrideOrSwapRate = Number(((counts.heavily_modified + counts.swapped) / counts.count).toFixed(3));
      counts.keptRate = keptRate;
      counts.overrideOrSwapRate = overrideOrSwapRate;

      if (style !== 'custom' && counts.count >= minDeliveries) {
        if (keptRate >= 0.75) {
          calibrationSignals.push({
            signal: 'PROMOTE',
            scenario,
            style,
            count: counts.count,
            keptRate,
            reason: `${style} kept in ${counts.kept}/${counts.count} (${(keptRate * 100).toFixed(0)}%) deliveries`,
          });
        } else if (overrideOrSwapRate >= 0.60) {
          calibrationSignals.push({
            signal: 'DEMOTE',
            scenario,
            style,
            count: counts.count,
            overrideOrSwapRate,
            reason: `${style} heavily modified or swapped in ${counts.heavily_modified + counts.swapped}/${counts.count} (${(overrideOrSwapRate * 100).toFixed(0)}%) deliveries`,
          });
        }
      }
    }
  }

  for (const [tag, count] of Object.entries(confirmationCounts)) {
    if (count >= minDeliveries) {
      calibrationSignals.push({
        signal: 'CODIFY_DEFAULT',
        confirmationTag: tag,
        count,
        reason: `Confirmation item "${tag}" recurred ${count} times (>= ${minDeliveries}); codify default in style-selection.md`,
      });
    }
  }

  return {
    ok: true,
    logPath: abs,
    totalDeliveries: records.length,
    minDeliveries,
    byScenario,
    confirmationCounts,
    calibrationSignals,
  };
}

function runSelfTest() {
  const dir = mkdtempSync(join(tmpdir(), 'style-decision-test-'));
  const logFile = join(dir, 'decisions.jsonl');
  try {
    const entries = [
      { scenario: 'saas-dashboard', style: 'linear.app', outcome: 'kept', confirmations: ['light-vs-dark-default'] },
      { scenario: 'saas-dashboard', style: 'linear.app', outcome: 'kept', confirmations: ['light-vs-dark-default'] },
      { scenario: 'saas-dashboard', style: 'linear.app', outcome: 'kept', confirmations: ['light-vs-dark-default'] },
      { scenario: 'saas-dashboard', style: 'linear.app', outcome: 'heavily_modified', confirmations: [] },
      { scenario: 'saas-dashboard', style: 'vercel', outcome: 'swapped', replacedBy: 'linear.app', confirmations: [] },
      { scenario: 'saas-dashboard', style: 'vercel', outcome: 'swapped', replacedBy: 'linear.app', confirmations: [] },
      { scenario: 'saas-dashboard', style: 'vercel', outcome: 'heavily_modified', confirmations: [] },
      { scenario: 'dev-tool-agent-console', style: 'cursor', outcome: 'kept', confirmations: [] },
    ];
    for (const e of entries) {
      appendDecision({
        log: logFile,
        scenario: e.scenario,
        style: e.style,
        outcome: e.outcome,
        replacedBy: e.replacedBy,
        confirmations: e.confirmations.join(','),
        date: '2026-12-07',
      });
    }
    const rep = summarizeDecisions(logFile, 3);
    const hasPromote = rep.calibrationSignals.some((s) => s.signal === 'PROMOTE' && s.style === 'linear.app');
    const hasDemote = rep.calibrationSignals.some((s) => s.signal === 'DEMOTE' && s.style === 'vercel');
    const hasCodify = rep.calibrationSignals.some((s) => s.signal === 'CODIFY_DEFAULT' && s.confirmationTag === 'light-vs-dark-default');
    if (!hasPromote || !hasDemote || !hasCodify || rep.totalDeliveries !== 8) {
      throw new Error(`Unexpected self-test signals: ${JSON.stringify(rep.calibrationSignals)}`);
    }
    return { ok: true, totalDeliveries: rep.totalDeliveries, signals: rep.calibrationSignals };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function help() {
  console.log(`Usage:
  node log-style-decision.mjs append --log <file.jsonl> --scenario <slug> --style <id|custom> --outcome <kept|heavily_modified|swapped|custom_built> [--replaced-by <id>] [--surface app|marketing|both] [--glass-tier none|L0|L1|L2|L3] [--confirmations <a,b>] [--deviations <text>] [--project <name>] [--date YYYY-MM-DD] [--json]
  node log-style-decision.mjs summary --log <file.jsonl> [--min-deliveries 3] [--json]
  node log-style-decision.mjs --self-test [--json]`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.length === 0) {
    help();
    process.exit(args.length === 0 ? 2 : 0);
  }
  const asJson = args.includes('--json');
  if (args.includes('--self-test')) {
    try {
      const res = runSelfTest();
      if (asJson) console.log(JSON.stringify(res, null, 2));
      else console.log(`[PASS] log-style-decision self-test (${res.totalDeliveries} entries, ${res.signals.length} calibration signals).`);
      process.exit(0);
    } catch (e) {
      console.error(`Self-test failed: ${e.message}`);
      process.exit(1);
    }
  }

  const cmd = args[0];
  const opts = { minDeliveries: 3 };
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === '--log') opts.log = args[++i];
    else if (a === '--scenario') opts.scenario = args[++i];
    else if (a === '--style') opts.style = args[++i];
    else if (a === '--outcome') opts.outcome = args[++i];
    else if (a === '--replaced-by') opts.replacedBy = args[++i];
    else if (a === '--surface') opts.surface = args[++i];
    else if (a === '--glass-tier') opts.glassTier = args[++i];
    else if (a === '--confirmations') opts.confirmations = args[++i];
    else if (a === '--deviations') opts.deviations = args[++i];
    else if (a === '--project') opts.project = args[++i];
    else if (a === '--date') opts.date = args[++i];
    else if (a === '--min-deliveries') opts.minDeliveries = Number(args[++i]);
    else if (a === '--json') { /* handled */ }
    else {
      console.error(`Unknown argument: ${a}`);
      help();
      process.exit(2);
    }
  }

  try {
    if (cmd === 'append') {
      const res = appendDecision(opts);
      if (asJson) console.log(JSON.stringify(res, null, 2));
      else {
        for (const w of res.warnings) console.error(`WARN: ${w}`);
        console.log(res.markdownLine);
      }
    } else if (cmd === 'summary') {
      if (!opts.log) throw new Error('--log is required');
      const res = summarizeDecisions(opts.log, opts.minDeliveries);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`Style Decision Summary (${res.totalDeliveries} deliveries, min threshold=${res.minDeliveries})`);
        for (const [sc, data] of Object.entries(res.byScenario)) {
          console.log(`\nScenario: ${sc} (${data.total})`);
          for (const [st, c] of Object.entries(data.styles)) {
            console.log(`  - ${st}: count=${c.count}, kept=${c.kept} (${(c.keptRate * 100).toFixed(0)}%), modified=${c.heavily_modified}, swapped=${c.swapped}, custom=${c.custom_built}`);
          }
        }
        console.log('\nCalibration Signals:');
        if (!res.calibrationSignals.length) console.log('  (none yet — accumulate more deliveries)');
        for (const s of res.calibrationSignals) console.log(`  [${s.signal}] ${s.reason}`);
      }
    } else {
      console.error(`Unknown subcommand: ${cmd}`);
      help();
      process.exit(2);
    }
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

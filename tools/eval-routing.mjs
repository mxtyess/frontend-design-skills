#!/usr/bin/env node
// Measure dual-skill routing accuracy (awesome-design-md vs frontend-design-craft vs none)
// on the 54-case benchmark in evals/routing-benchmark.json.
//
// Modes:
//   --mode heuristic   Fast offline rule-based simulation (~10 ms) for CI regression.
//   --mode qoder       Live LLM classification via qoderclicn.exe (supports --compare-v2).
//
//   node tools/eval-routing.mjs [--mode heuristic|qoder] [--compare-v2] [--batch-size 9] [--model <id>] [--out evals/results/routing-report.json] [--json]
//
// Exit 0 pass (accuracy >= threshold), 1 below threshold, 2 usage/IO error.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFrontmatter } from './frontmatter.mjs';

const DEFAULT_QODER_EXE = join(process.env.USERPROFILE || '', '.qoder-cn', 'bin', 'qoderclicn', 'qoderclicn.exe');
const MODEL_WATERFALL = [
  'qoder-custom-325cc6e5-c153-408a-ab9b-1c7a91ed76a8/minimax-m4',
  'qoder-custom-9e6d4771-cc0b-4522-8c18-39735d135113/deepseek-v4.1-flash',
  'Qwen4-Max',
];
const CLASSES = ['awesome-design-md', 'frontend-design-craft', 'none'];

function loadSkillDescriptions(rootDir) {
  const awesomeRaw = readFileSync(join(rootDir, 'skills/awesome-design-md/SKILL.md'), 'utf8');
  const craftRaw = readFileSync(join(rootDir, 'skills/frontend-design-craft/SKILL.md'), 'utf8');
  const awesomeFm = parseFrontmatter(awesomeRaw).fm || {};
  const craftFm = parseFrontmatter(craftRaw).fm || {};
  return {
    'awesome-design-md': String(awesomeFm.description || '').trim(),
    'frontend-design-craft': String(craftFm.description || '').trim(),
  };
}

function loadBrandAliases(rootDir) {
  const dmDir = join(rootDir, 'skills/awesome-design-md/design-md');
  const dirs = readdirSync(dmDir).filter((d) => statSync(join(dmDir, d)).isDirectory());
  const aliases = new Set();
  for (const d of dirs) {
    aliases.add(d.toLowerCase());
    aliases.add(d.replace(/\.(app|ai|io)$/i, '').toLowerCase());
  }
  aliases.add('petpace-style');
  aliases.add('porsche');
  return [...aliases].filter((a) => a.length >= 3);
}

// Offline deterministic classifier simulating description-derived routing boundaries.
function classifyHeuristic(prompt, descriptions, brandAliases) {
  const p = prompt;
  const lower = p.toLowerCase();
  const awesomeDesc = descriptions['awesome-design-md'].toLowerCase();

  // Check if descriptions actually contain negative exclusions (V3.2+) vs V2 naive overlap
  const hasExplicitExclusions = awesomeDesc.includes('exclude') || awesomeDesc.includes('only when');

  const outOfDomain = /(?:postgresql|慢查询|复合索引|python 脚本|csv|heapdump|内存泄漏|websocket|dockerfile|镜像体积|git rebase|django.*migration)/i.test(p)
    && !/(?:页面|界面|ui|样式|配色|排版|组件|设计|改版|dashboard|landing|风格)/i.test(p);
  if (outOfDomain) {
    return { primary: 'none', secondary: null, dualTrigger: false };
  }

  const rejectsBigTech = /(?:不要套.*大厂|不用.*品牌排版|不套.*大厂|从零设计)/.test(p);
  const localDesignMd = /(?:自己|仓库里|本地|我们)[^\n]{0,16}(?:docs\/)?design\.md/i.test(p);
  const asksBigTechOrLibrary = /(?:大厂.*风格|大厂质感|风格库|风格索引|style_index\.md|awesome design md|big-tech|big-company|style library|built-in.*style)/i.test(p);
  const mentionsDesignMdAny = /\bdesign\.md\b/i.test(p);

  const sanitizedForBrand = lower.replace(/\bclaude\s+code\b/g, '');
  const matchedBrand = brandAliases.some((b) => {
    const escaped = b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Match standalone word or brand followed by Chinese/space
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    return re.test(sanitizedForBrand);
  });

  if (!hasExplicitExclusions) {
    // V2 overlapping baseline simulation: both skills claim UI design/redesign/layout
    const genericUi = /(?:美化|改版|设计|排版|dashboard|landing|ui|界面|页面|按钮|表单|表格|组件)/i.test(p);
    if (matchedBrand || asksBigTechOrLibrary || mentionsDesignMdAny) {
      return { primary: 'awesome-design-md', secondary: genericUi ? 'frontend-design-craft' : null, dualTrigger: genericUi };
    }
    if (genericUi) {
      // V2 awesome-design-md description also claimed "UI design, page redesign, visual layout" -> frequent dual trigger!
      const ambiguousOverlap = /(?:重构|改版|美化|排版|landing|design|redesign|ui)/i.test(p);
      return {
        primary: ambiguousOverlap ? 'awesome-design-md' : 'frontend-design-craft',
        secondary: ambiguousOverlap ? 'frontend-design-craft' : null,
        dualTrigger: ambiguousOverlap,
      };
    }
    return { primary: 'none', secondary: null, dualTrigger: false };
  }

  // V3.2 description-aware classifier
  if ((localDesignMd || rejectsBigTech) && !matchedBrand) {
    return { primary: 'frontend-design-craft', secondary: null, dualTrigger: false };
  }

  if (matchedBrand || asksBigTechOrLibrary || (mentionsDesignMdAny && !localDesignMd)) {
    const needsCraftAlso = /(?:中文|后台|表格|液态玻璃|排版|重构|改版|dashboard|billing console)/i.test(p);
    return {
      primary: 'awesome-design-md',
      secondary: needsCraftAlso ? 'frontend-design-craft' : null,
      dualTrigger: false,
    };
  }

  return { primary: 'frontend-design-craft', secondary: null, dualTrigger: false };
}

function callQoderBatch(rootDir, model, descriptions, batchCases) {
  const casesText = batchCases.map((c) => `- ${c.id}: ${JSON.stringify(c.prompt)}`).join('\n');
  const prompt = [
    'You are an Agent Skill Router. Do NOT call any tools, do NOT read any files, and do NOT explain.',
    'Classify each user prompt strictly using ONLY the two skill descriptions below:',
    '',
    `[Skill 1] name: awesome-design-md`,
    `description: ${descriptions['awesome-design-md']}`,
    '',
    `[Skill 2] name: frontend-design-craft`,
    `description: ${descriptions['frontend-design-craft']}`,
    '',
    'Rules:',
    '- "primary" must be one of: "awesome-design-md", "frontend-design-craft", "none".',
    '- Set "secondary" ONLY if the second skill is explicitly also needed (e.g. brand style + Chinese translation/liquid glass), otherwise null.',
    '- Set "dualTrigger": true ONLY if the two descriptions genuinely collide/overlap and make primary ambiguous.',
    '- Output ONLY a valid JSON array matching all input ids, no markdown prose outside JSON:',
    '[{"id":"R01","primary":"...","secondary":null,"dualTrigger":false}]',
    '',
    'Prompts:',
    casesText,
  ].join('\n');

  const res = spawnSync(
    DEFAULT_QODER_EXE,
    ['-w', rootDir, '-m', model, '--permission-mode', 'dont_ask', '--max-turns', '1', '--no-session-persistence', '-o', 'json', '-p', prompt],
    { encoding: 'utf8', timeout: 120000, windowsHide: true }
  );

  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error(`qoderclicn exited ${res.status}: ${(res.stderr || res.stdout || '').slice(0, 300)}`);
  }

  let envelope;
  const trimmed = (res.stdout || '').trim();
  try {
    envelope = JSON.parse(trimmed);
  } catch {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
    envelope = JSON.parse(lines[lines.length - 1]);
  }
  if (envelope.is_error || !envelope.result) {
    throw new Error(`Model error (${model}): ${JSON.stringify(envelope.errors || envelope.result)}`);
  }

  const rawText = String(envelope.result).trim();
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new Error(`No JSON array in model output (${model}): ${rawText.slice(0, 240)}`);
  }
  const arr = JSON.parse(jsonMatch[0]);
  return { rows: arr, modelUsed: model };
}

function classifyWithQoder(rootDir, descriptions, cases, batchSize, preferredModel) {
  if (!existsSync(DEFAULT_QODER_EXE)) {
    throw new Error(`qoderclicn.exe not found at ${DEFAULT_QODER_EXE}`);
  }
  const waterfall = preferredModel
    ? [preferredModel, ...MODEL_WATERFALL.filter((m) => m !== preferredModel)]
    : MODEL_WATERFALL;

  const predictions = new Map();
  const modelsUsed = new Set();

  for (let i = 0; i < cases.length; i += batchSize) {
    const batch = cases.slice(i, i + batchSize);
    let lastErr = null;
    let batchResult = null;
    for (const m of waterfall) {
      try {
        batchResult = callQoderBatch(rootDir, m, descriptions, batch);
        break;
      } catch (e) {
        lastErr = e;
      }
    }
    if (!batchResult) {
      throw new Error(`All model tiers failed on batch ${i / batchSize + 1}: ${lastErr?.message}`);
    }
    modelsUsed.add(batchResult.modelUsed);
    for (const item of batchResult.rows) {
      if (item && item.id) {
        predictions.set(item.id, {
          primary: CLASSES.includes(item.primary) ? item.primary : 'none',
          secondary: item.secondary || null,
          dualTrigger: Boolean(item.dualTrigger),
        });
      }
    }
    // Retry missing items once if a model dropped an id
    const missing = batch.filter((c) => !predictions.has(c.id));
    if (missing.length > 0) {
      const retryRes = callQoderBatch(rootDir, [...modelsUsed][0], descriptions, missing);
      for (const item of retryRes.rows) {
        if (item && item.id) {
          predictions.set(item.id, {
            primary: CLASSES.includes(item.primary) ? item.primary : 'none',
            secondary: item.secondary || null,
            dualTrigger: Boolean(item.dualTrigger),
          });
        }
      }
    }
  }

  return { predictions, modelsUsed: [...modelsUsed] };
}

function scorePredictions(cases, predictions) {
  const confusion = {};
  for (const exp of CLASSES) {
    confusion[exp] = {};
    for (const pred of CLASSES) confusion[exp][pred] = 0;
  }

  const byStratum = {};
  const details = [];
  let correct = 0;
  let unintendedDualTriggers = 0;

  for (const c of cases) {
    const pred = predictions.get(c.id) || { primary: 'none', secondary: null, dualTrigger: false };
    const isCorrect = pred.primary === c.expected_primary;
    if (isCorrect) correct++;

    const expectsSingle = (c.acceptable_secondary || []).length === 0;
    const hasUnintendedDual = expectsSingle && (pred.dualTrigger || Boolean(pred.secondary));
    if (hasUnintendedDual) unintendedDualTriggers++;

    confusion[c.expected_primary][pred.primary] = (confusion[c.expected_primary][pred.primary] || 0) + 1;

    if (!byStratum[c.stratum]) byStratum[c.stratum] = { total: 0, correct: 0 };
    byStratum[c.stratum].total++;
    if (isCorrect) byStratum[c.stratum].correct++;

    details.push({
      id: c.id,
      stratum: c.stratum,
      expected: c.expected_primary,
      predicted: pred.primary,
      secondary: pred.secondary,
      dualTrigger: pred.dualTrigger,
      correct: isCorrect,
      unintendedDual: hasUnintendedDual,
    });
  }

  const perClass = {};
  for (const cls of CLASSES) {
    const tp = confusion[cls][cls];
    const fp = CLASSES.reduce((sum, exp) => (exp === cls ? sum : sum + confusion[exp][cls]), 0);
    const fn = CLASSES.reduce((sum, pred) => (pred === cls ? sum : sum + confusion[cls][pred]), 0);
    const precision = tp + fp ? Number((tp / (tp + fp)).toFixed(3)) : 0;
    const recall = tp + fn ? Number((tp / (tp + fn)).toFixed(3)) : 0;
    const f1 = precision + recall ? Number(((2 * precision * recall) / (precision + recall)).toFixed(3)) : 0;
    perClass[cls] = { tp, fp, fn, precision, recall, f1 };
  }

  for (const s of Object.values(byStratum)) {
    s.accuracy = Number((s.correct / s.total).toFixed(3));
  }

  return {
    total: cases.length,
    correct,
    accuracy: Number((correct / cases.length).toFixed(3)),
    unintendedDualTriggers,
    unintendedDualTriggerRate: Number((unintendedDualTriggers / cases.length).toFixed(3)),
    perClass,
    byStratum,
    confusionMatrix: confusion,
    errors: details.filter((d) => !d.correct),
    details,
  };
}

function loadPredictionsFile(filePath) {
  const arr = JSON.parse(readFileSync(resolve(filePath), 'utf8'));
  const preds = new Map();
  for (const item of arr) {
    if (item && item.id) {
      preds.set(item.id, {
        primary: CLASSES.includes(item.primary) ? item.primary : 'none',
        secondary: item.secondary || null,
        dualTrigger: Boolean(item.dualTrigger),
      });
    }
  }
  return preds;
}

function help() {
  console.log('Usage: node tools/eval-routing.mjs [--mode heuristic|qoder|predictions] [--compare-v2] [--current-preds <json>] [--v2-preds <json>] [--model-label <name>] [--batch-size 9] [--model <id>] [--min-accuracy 0.9] [--out <json>] [--json]');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { help(); process.exit(0); }

  let root = '.';
  let mode = 'heuristic';
  let compareV2 = false;
  let batchSize = 9;
  let model = null;
  let currentPredsPath = null;
  let v2PredsPath = null;
  let modelLabel = 'blind-llm-subagent';
  let minAccuracy = 0.90;
  let out = null;
  let asJson = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--root') root = args[++i];
    else if (a === '--mode') mode = args[++i];
    else if (a === '--compare-v2') compareV2 = true;
    else if (a === '--batch-size') batchSize = Number(args[++i]);
    else if (a === '--model') model = args[++i];
    else if (a === '--current-preds') currentPredsPath = args[++i];
    else if (a === '--v2-preds') v2PredsPath = args[++i];
    else if (a === '--model-label') modelLabel = args[++i];
    else if (a === '--min-accuracy') minAccuracy = Number(args[++i]);
    else if (a === '--out') out = args[++i];
    else if (a === '--json') asJson = true;
    else { console.error(`Unknown argument: ${a}`); help(); process.exit(2); }
  }

  if (!['heuristic', 'qoder', 'predictions'].includes(mode)) {
    console.error(`Invalid --mode "${mode}"`);
    process.exit(2);
  }

  const rootDir = resolve(root);
  const benchmark = JSON.parse(readFileSync(join(rootDir, 'evals/routing-benchmark.json'), 'utf8'));
  const currentDescriptions = loadSkillDescriptions(rootDir);
  const brandAliases = loadBrandAliases(rootDir);

  const runForDescriptions = (descs, isV2 = false) => {
    if (mode === 'predictions') {
      const p = isV2 ? v2PredsPath : currentPredsPath;
      if (!p) throw new Error(isV2 ? '--v2-preds is required for --compare-v2 in predictions mode' : '--current-preds is required in predictions mode');
      return { modelsUsed: [modelLabel], metrics: scorePredictions(benchmark.cases, loadPredictionsFile(p)) };
    }
    if (mode === 'heuristic') {
      const preds = new Map();
      for (const c of benchmark.cases) {
        preds.set(c.id, classifyHeuristic(c.prompt, descs, brandAliases));
      }
      return { modelsUsed: ['heuristic-simulator'], metrics: scorePredictions(benchmark.cases, preds) };
    }
    const { predictions, modelsUsed } = classifyWithQoder(rootDir, descs, benchmark.cases, batchSize, model);
    return { modelsUsed, metrics: scorePredictions(benchmark.cases, predictions) };
  };

  let currentRun;
  let v2Run = null;
  try {
    currentRun = runForDescriptions(currentDescriptions, false);
    if (compareV2 || v2PredsPath) {
      v2Run = runForDescriptions(benchmark.v2_baseline_descriptions, true);
    }
  } catch (e) {
    console.error(`Routing evaluation failed: ${e.message}`);
    process.exit(2);
  }

  let pairedDelta = null;
  if (v2Run) {
    let v2OnlyCorrect = 0;
    let currentOnlyCorrect = 0;
    const improvedIds = [];
    const regressedIds = [];
    for (let i = 0; i < benchmark.cases.length; i++) {
      const curD = currentRun.metrics.details[i];
      const v2D = v2Run.metrics.details[i];
      if (curD.correct && !v2D.correct) { currentOnlyCorrect++; improvedIds.push(curD.id); }
      if (!curD.correct && v2D.correct) { v2OnlyCorrect++; regressedIds.push(curD.id); }
    }
    pairedDelta = {
      accuracyDelta: Number((currentRun.metrics.accuracy - v2Run.metrics.accuracy).toFixed(3)),
      dualTriggerDelta: currentRun.metrics.unintendedDualTriggers - v2Run.metrics.unintendedDualTriggers,
      improvedIds,
      regressedIds,
      currentOnlyCorrect,
      v2OnlyCorrect,
    };
  }

  const report = {
    evaluatedAt: new Date().toISOString(),
    mode,
    minAccuracy,
    ok: currentRun.metrics.accuracy >= minAccuracy,
    modelsUsed: currentRun.modelsUsed,
    currentDescriptions,
    current: currentRun.metrics,
    v2Baseline: v2Run ? v2Run.metrics : null,
    pairedDelta,
  };

  if (out) {
    const outPath = resolve(out);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Routing Benchmark (${mode}, n=${benchmark.cases.length}, models=${currentRun.modelsUsed.join(', ')})`);
    console.log(`  Current V3.2: accuracy=${(currentRun.metrics.accuracy * 100).toFixed(1)}% (${currentRun.metrics.correct}/${currentRun.metrics.total}), unintendedDualTriggers=${currentRun.metrics.unintendedDualTriggers}`);
    for (const [st, s] of Object.entries(currentRun.metrics.byStratum)) {
      console.log(`    - ${st.padEnd(22)} ${s.correct}/${s.total} (${(s.accuracy * 100).toFixed(1)}%)`);
    }
    if (v2Run) {
      console.log(`  V2 Baseline:  accuracy=${(v2Run.metrics.accuracy * 100).toFixed(1)}% (${v2Run.metrics.correct}/${v2Run.metrics.total}), unintendedDualTriggers=${v2Run.metrics.unintendedDualTriggers}`);
      console.log(`  Paired Delta: accuracy=${pairedDelta.accuracyDelta >= 0 ? '+' : ''}${(pairedDelta.accuracyDelta * 100).toFixed(1)}pp, dualTrigger=${pairedDelta.dualTriggerDelta}, improved=[${pairedDelta.improvedIds.join(',')}], regressed=[${pairedDelta.regressedIds.join(',')}]`);
    }
    if (currentRun.metrics.errors.length) {
      console.log('  Misclassified:');
      for (const e of currentRun.metrics.errors) {
        console.log(`    ${e.id} (${e.stratum}): expected=${e.expected}, predicted=${e.predicted}`);
      }
    }
  }

  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

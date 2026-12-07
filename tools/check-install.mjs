#!/usr/bin/env node
// Post-install structural + semantic self-check for frontend-design-skills-v3.
//
//   node tools/check-install.mjs [--skills-dir <dir>] [--json]
//
// Verifies:
//   1. awesome-design-md and frontend-design-craft are siblings under the same
//      skills directory and neither directory is empty.
//   2. Both SKILL.md files exist, have no UTF-8 BOM, and expose valid YAML
//      frontmatter with `name` and `description`.
//   3. awesome-design-md/STYLE_INDEX.md and design-md/<style>/DESIGN.md exist,
//      pass semantic frontmatter checks (status/surface/mode/density enums & accent
//      color/sentinel), and STYLE_INDEX row count matches library count.
//   4. frontend-design-craft core references and scripts (including lint-anti-slop.mjs,
//      check-glass-contrast.mjs, log-style-decision.mjs) are reachable.
//   5. Relative path from awesome-design-md to ../../tools/build-style-index.mjs
//      is reachable (reported as WARN rather than FAIL if skills were copied to
//      an external agent skills folder without tools/).
//
// Exit 0 ok (may include warnings), 1 one or more checks failed, 2 usage error.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from './frontmatter.mjs';
import {
  VALID_DENSITY,
  VALID_MODE,
  VALID_STATUS,
  VALID_SURFACE,
  isValidAccent,
} from './validate-library.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

function help() {
  console.log('Usage: node tools/check-install.mjs [--skills-dir <dir>] [--json]');
  console.log('Default --skills-dir: <repo-root>/skills (resolved relative to this script).');
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  help();
  process.exit(0);
}

let skillsDir = resolve(__dirname, '..', 'skills');
let asJson = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--skills-dir') {
    if (!args[i + 1]) {
      console.error('Missing value for --skills-dir');
      process.exit(2);
    }
    skillsDir = resolve(args[++i]);
  } else if (args[i] === '--json') {
    asJson = true;
  } else {
    console.error(`Unknown argument: ${args[i]}`);
    help();
    process.exit(2);
  }
}

const results = [];
const pass = (check, detail) => results.push({ status: 'PASS', check, detail });
const warn = (check, detail) => results.push({ status: 'WARN', check, detail });
const fail = (check, detail) => results.push({ status: 'FAIL', check, detail });

function isDir(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function isFile(p) {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
}

function checkSkillMd(skillName, skillPath) {
  const mdPath = join(skillPath, 'SKILL.md');
  if (!isFile(mdPath)) {
    fail(`${skillName}/SKILL.md`, `missing file: ${mdPath}`);
    return;
  }
  const buf = readFileSync(mdPath);
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    fail(`${skillName}/SKILL.md BOM`, 'contains UTF-8 BOM (save as UTF-8 without BOM)');
    return;
  }
  const text = buf.toString('utf8');
  const { fm } = parseFrontmatter(text);
  if (!fm || !fm.name || !fm.description) {
    fail(`${skillName}/SKILL.md frontmatter`, 'missing valid YAML frontmatter with `name` and `description`');
    return;
  }
  const declaredName = String(fm.name).trim();
  if (declaredName !== skillName) {
    warn(`${skillName}/SKILL.md name`, `declared name "${declaredName}" differs from folder "${skillName}"`);
  } else {
    pass(`${skillName}/SKILL.md`, `valid frontmatter (name: ${declaredName})`);
  }
}

// 1. Skills root and sibling layout
if (!isDir(skillsDir)) {
  fail('skills directory', `not found: ${skillsDir}`);
} else {
  const awesomeDir = join(skillsDir, 'awesome-design-md');
  const craftDir = join(skillsDir, 'frontend-design-craft');

  const hasAwesome = isDir(awesomeDir);
  const hasCraft = isDir(craftDir);

  if (hasAwesome && hasCraft) {
    pass('sibling layout', `awesome-design-md and frontend-design-craft are siblings under ${skillsDir}`);
  } else {
    if (!hasAwesome) fail('awesome-design-md dir', `missing sibling directory: ${awesomeDir}`);
    if (!hasCraft) fail('frontend-design-craft dir', `missing sibling directory: ${craftDir}`);
  }

  // 2. SKILL.md checks
  if (hasAwesome) checkSkillMd('awesome-design-md', awesomeDir);
  if (hasCraft) checkSkillMd('frontend-design-craft', craftDir);

  // 3. awesome-design-md STYLE_INDEX.md & design-md/ semantic checks
  if (hasAwesome) {
    const indexPath = join(awesomeDir, 'STYLE_INDEX.md');
    let indexRowCount = 0;
    if (isFile(indexPath) && statSync(indexPath).size > 0) {
      const idxText = readFileSync(indexPath, 'utf8');
      // Count rows in the main table (lines starting with `| <id> |` before ## 还没有补全的小节)
      const mainTable = idxText.split('## 还没有补全的小节')[0];
      indexRowCount = mainTable
        .split(/\r?\n/)
        .filter((l) => l.startsWith('| ') && !l.startsWith('| id |') && !l.startsWith('| --- |'))
        .length;
      pass('STYLE_INDEX.md', `reachable (${(statSync(indexPath).size / 1024).toFixed(1)} KB, ${indexRowCount} index rows)`);
    } else {
      fail('STYLE_INDEX.md', `missing or empty: ${indexPath}`);
    }

    const designMdDir = join(awesomeDir, 'design-md');
    if (isDir(designMdDir)) {
      const styles = readdirSync(designMdDir).filter((d) => isFile(join(designMdDir, d, 'DESIGN.md')));
      if (styles.length > 0) {
        pass('design-md library', `found ${styles.length} styles with DESIGN.md`);
        const semanticErrors = [];
        for (const s of styles) {
          const raw = readFileSync(join(designMdDir, s, 'DESIGN.md'), 'utf8');
          const { fm } = parseFrontmatter(raw);
          if (!fm) { semanticErrors.push(`${s}: unparseable frontmatter`); continue; }
          if (!VALID_STATUS.has(fm.status)) semanticErrors.push(`${s}: invalid status "${fm.status}"`);
          if (!VALID_SURFACE.has(fm.surface)) semanticErrors.push(`${s}: invalid surface "${fm.surface}"`);
          if (!VALID_MODE.has(fm.mode)) semanticErrors.push(`${s}: invalid mode "${fm.mode}"`);
          if (!VALID_DENSITY.has(fm.density)) semanticErrors.push(`${s}: invalid density "${fm.density}"`);
          if (!isValidAccent(fm.accent)) semanticErrors.push(`${s}: invalid accent "${fm.accent}"`);
        }
        if (indexRowCount && indexRowCount !== styles.length) {
          semanticErrors.push(`STYLE_INDEX.md has ${indexRowCount} rows but design-md/ has ${styles.length} styles`);
        }
        if (semanticErrors.length === 0) {
          pass('design-md semantics', `all ${styles.length} styles pass enum, accent, and index-count checks`);
        } else {
          fail('design-md semantics', semanticErrors.slice(0, 5).join('; ') + (semanticErrors.length > 5 ? ` (+${semanticErrors.length - 5} more)` : ''));
        }
      } else {
        fail('design-md library', `no <style>/DESIGN.md found under ${designMdDir}`);
      }
    } else {
      fail('design-md library', `missing directory: ${designMdDir}`);
    }

    // 5. Relative tools/ path from awesome-design-md (../../tools/build-style-index.mjs)
    const relToolsScript = resolve(awesomeDir, '..', '..', 'tools', 'build-style-index.mjs');
    if (isFile(relToolsScript)) {
      pass('tools/ relative path', `reachable from awesome-design-md (${relToolsScript})`);
    } else {
      warn(
        'tools/ relative path',
        `../../tools/build-style-index.mjs not found relative to ${awesomeDir} (fine for runtime use; needed only when rebuilding STYLE_INDEX.md)`
      );
    }
  }

  // 4. frontend-design-craft core references & scripts
  if (hasCraft) {
    const requiredFiles = [
      'references/anti-slop-checklist.md',
      'references/component-recipes.md',
      'references/component-sourcing.md',
      'references/visual-review.md',
      'references/refactor-playbook.md',
      'references/handoff-prompt.md',
      'references/style-translation.md',
      'references/design-foundations.md',
      'references/liquid-glass.md',
      'data/galaxy-picks.json',
      'scripts/capture-viewports.mjs',
      'scripts/lint-hardcoded-colors.mjs',
      'scripts/lint-anti-slop.mjs',
      'scripts/check-glass-contrast.mjs',
      'scripts/log-style-decision.mjs',
    ];
    const missing = requiredFiles.filter((rel) => !existsSync(join(craftDir, rel)));
    if (missing.length === 0) {
      pass('frontend-design-craft files', `all ${requiredFiles.length} core references and scripts reachable`);
    } else {
      fail('frontend-design-craft files', `missing: ${missing.join(', ')}`);
    }
  }
}

const failures = results.filter((r) => r.status === 'FAIL');
const warnings = results.filter((r) => r.status === 'WARN');

if (asJson) {
  console.log(JSON.stringify({ skillsDir, ok: failures.length === 0, warnings: warnings.length, results }, null, 2));
} else {
  console.log(`Checking skills installation at: ${skillsDir}`);
  for (const r of results) {
    console.log(`[${r.status}] ${r.check}: ${r.detail}`);
  }
  if (failures.length === 0) {
    console.log(`Install check passed (${warnings.length} warning(s)).`);
  } else {
    console.log(`Install check failed (${failures.length} failure(s), ${warnings.length} warning(s)).`);
  }
}

process.exit(failures.length ? 1 : 0);

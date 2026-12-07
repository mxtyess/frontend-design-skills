#!/usr/bin/env node
// Regenerate skills/awesome-design-md/STYLE_INDEX.md from each DESIGN.md's
// frontmatter. Run this after adding, removing or re-tagging a style.
//
//   node tools/build-style-index.mjs [--root skills/awesome-design-md] [--check]
//
// --check: do not write; exit 1 if the generated table differs from what is
// on disk (use in CI / check-package.mjs to catch a stale index).
// Exit 0 ok, 1 stale (--check only), 2 usage/IO error.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFrontmatter } from './frontmatter.mjs';

const MODE_LABEL = { light: '明', dark: '暗', both: '明暗交替' };
const SURFACE_LABEL = { marketing: '营销页', app: '应用界面' };

function suitability(fm) {
  const good = [String(fm.category || '').split(/／|\//)[0]];
  good.push(fm.surface === 'app' ? '功能型应用界面' : '官网/营销页');
  good.push(fm.mode === 'dark' ? '暗色后台' : fm.mode === 'light' ? '浅色界面' : '明暗交替的长页面');
  const bad = [];
  if (fm.surface === 'marketing') bad.push('需要真实应用内信息密度的后台（原文多为营销页）');
  if (fm.mode === 'dark') bad.push('强制浅色、高对比度可访问性场景');
  else if (fm.mode === 'light') bad.push('需要原生暗色模式的场景');
  if (fm.fonts && fm.fonts.proprietary) bad.push('不能替换专有字体的项目');
  if (fm.status === 'legacy_format' || fm.status === 'custom_app_spec') {
    bad.push('需要完整响应式/迭代指引的任务（该文件未提供）');
  }
  if (fm.status === 'stub') {
    bad.push('源文档极薄（status: stub），仅作兜底');
  }
  return { good: good.join('、'), bad: bad.length ? bad.join('、') : '—' };
}

export function generateStyleIndexMarkdown(awesomeRoot) {
  const root = resolve(awesomeRoot);
  const dmDir = join(root, 'design-md');
  const styles = readdirSync(dmDir).filter((s) => statSync(join(dmDir, s)).isDirectory()).sort();

  const rows = [];
  const missingRows = [];
  const skipped = [];
  for (const style of styles) {
    const raw = readFileSync(join(dmDir, style, 'DESIGN.md'), 'utf8');
    const { fm } = parseFrontmatter(raw);
    if (!fm) {
      skipped.push(style);
      continue;
    }
    const { good, bad } = suitability(fm);
    rows.push({
      style,
      category: fm.category || '—',
      mode: MODE_LABEL[fm.mode] || fm.mode,
      surface: SURFACE_LABEL[fm.surface] || fm.surface,
      density: fm.density || '—',
      accent: fm.accent || '—',
      fontNote: fm.fonts && fm.fonts.proprietary ? '专有，建议换开源替代' : '已用开源字体',
      good,
      bad,
    });
    if (Array.isArray(fm.missing_sections) && fm.missing_sections.length) {
      missingRows.push({ style, missing: fm.missing_sections.join(', ') });
    }
  }
  // kraken (stub) sorted last, everything else alphabetical
  rows.sort((a, b) => (a.style === 'kraken') - (b.style === 'kraken') || a.style.localeCompare(b.style));

  const lines = [];
  lines.push('# Style Index\n');
  lines.push('由 `tools/build-style-index.mjs` 从每份 `design-md/<style>/DESIGN.md` 的文件头自动生成，替代旧版 `STYLE_INDEX.txt`。选风格时只看这张表即可，不需要打开任何 DESIGN.md。\n');
  lines.push('`密度` 是按关键词出现频率算出的粗略相对排名（三等分），不是实测的信息密度；拿不准时打开对应文件的 Overview/Layout 节确认。`状态` 为 `incomplete_sections` 或 `custom_app_spec` 的文件还缺哪几节见下方备注。\n');
  lines.push('| id | 类别 | 明/暗 | 取材 | 密度 | 主强调色 | 字体 | 适合 | 不适合 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rows) {
    lines.push(`| ${r.style} | ${r.category} | ${r.mode} | ${r.surface} | ${r.density} | ${r.accent} | ${r.fontNote} | ${r.good} | ${r.bad} |`);
  }
  lines.push('');
  lines.push('## 还没有补全的小节\n');
  lines.push('以下文件缺少新版 11 节结构里的部分小节；frontmatter 的 `missing_sections` 字段列出缺的是哪几节。没有在这次整理中补写内容，因为需要对照真实网站逐项核实，不是靠已有文字能可靠推断的。10 份原来用编号章节的文件（`kraken` 等）已经把标题改成了对应的新名称（如"Visual Theme & Atmosphere"→"Overview"），原来的"Agent Prompt Guide"一节内容和新结构不对应，保留原名，不计入或冲抵缺失项。\n');
  lines.push('| id | 缺失小节 |');
  lines.push('| --- | --- |');
  for (const r of missingRows) lines.push(`| ${r.style} | ${r.missing} |`);
  lines.push('');
  lines.push('`petpace-app` 不计入上表：它是本地整理的功能型 App 界面指南（`surface: app`），结构和品牌营销风格不同，不缺节，只是没有套用同一个模板。\n');

  const generated = lines.join('\n');
  return {
    markdown: generated.endsWith('\n') ? generated : generated + '\n',
    styleCount: rows.length,
    missingCount: missingRows.length,
    skipped,
  };
}

function help() {
  console.log('Usage: node build-style-index.mjs [--root <awesome-design-md dir>] [--check]');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { help(); process.exit(0); }
  const check = args.includes('--check');
  let root = 'skills/awesome-design-md';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root') root = args[++i];
    else if (args[i] !== '--check') { console.error('Unknown argument: ' + args[i]); help(); process.exit(2); }
  }
  root = resolve(root);

  let result;
  try {
    result = generateStyleIndexMarkdown(root);
  } catch (e) {
    console.error(`Cannot read ${join(root, 'design-md')}: ${e.message}`);
    process.exit(2);
  }
  for (const s of result.skipped) console.error(`${s}: no frontmatter, skipped`);

  const outPath = join(root, 'STYLE_INDEX.md');
  if (check) {
    let current = '';
    try { current = readFileSync(outPath, 'utf8'); } catch { /* missing -> stale */ }
    if (current.trim() !== result.markdown.trim()) {
      console.error('STYLE_INDEX.md is stale; run without --check to regenerate.');
      process.exit(1);
    }
    console.log(`STYLE_INDEX.md is up to date (${result.styleCount} styles).`);
    process.exit(0);
  }
  writeFileSync(outPath, result.markdown, 'utf8');
  console.log(`Wrote ${outPath} (${result.styleCount} styles, ${result.missingCount} with missing sections).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

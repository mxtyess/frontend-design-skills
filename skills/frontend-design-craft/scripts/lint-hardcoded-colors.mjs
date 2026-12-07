#!/usr/bin/env node
// Scan source files for hardcoded colors that should be project tokens.
//
//   node lint-hardcoded-colors.mjs --src src --allow src/styles/tokens.css,src/official
//
// Flags #hex, rgb()/rgba()/hsl()/hsla() literals, and Tailwind arbitrary
// values ([#...], bg-[...], text-[...], border-[...]) outside --allow paths.
// Prints `file:line: snippet` for every hit. Exit 0 no hits, 1 one or more
// hits, 2 usage/IO error. Run from refactor-playbook.md stage 1 onward to
// confirm the hardcoded-color count is going down, not to block on day one.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, extname, relative } from 'node:path';

const EXTENSIONS = new Set(['.css', '.scss', '.less', '.js', '.jsx', '.ts', '.tsx', '.vue', '.svelte', '.html']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt']);
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\s*\([^)]*\)|\[#[0-9a-fA-F]{3,8}\]/g;
const CSS_VAR_DECL_RE = /--[\w-]+\s*:\s*[^;{}]+/g;
const DOM_SELECTOR_HEX_RE = /(?:\$\(|querySelector(?:All)?\(|getElementById\(|href\s*=)\s*['"]#[0-9a-fA-F]{3,8}['"]/g;

function help() {
  console.log(`Usage: node lint-hardcoded-colors.mjs --src <dir> [--allow <comma,separated,paths>] [--ext .css,.tsx]`);
}
const args = process.argv.slice(2);
if (args.includes('--help') || args.length === 0) { help(); process.exit(args.length === 0 ? 2 : 0); }
let src = null;
let allow = [];
let extraExt = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--src') src = args[++i];
  else if (args[i] === '--allow') allow = args[++i].split(',').map((s) => s.trim()).filter(Boolean);
  else if (args[i] === '--ext') extraExt = args[++i].split(',').map((s) => s.trim());
  else { console.error('Unknown argument: ' + args[i]); help(); process.exit(2); }
}
if (!src) { console.error('--src is required'); help(); process.exit(2); }
for (const e of extraExt) EXTENSIONS.add(e);

src = resolve(src);
const allowAbs = allow.map((a) => resolve(a));
function isAllowed(p) {
  return allowAbs.some((a) => p === a || p.startsWith(a + '/') || p.startsWith(a + '\\'));
}

function walk(dir, out = []) {
  let entries;
  try { entries = readdirSync(dir); } catch (e) { console.error(`Cannot read ${dir}: ${e.message}`); process.exit(2); }
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (EXTENSIONS.has(extname(name))) out.push(p);
  }
  return out;
}

const files = walk(src);
let hits = 0;
for (const file of files) {
  if (isAllowed(file)) continue;
  const text = readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    // skip CSS custom property declarations (both multi-line and minified single-line :root{--a:#fff;})
    if (/^\s*--[\w-]+\s*:/.test(line)) return;
    const ext = extname(file);
    let scanLine = line;
    if (ext === '.css' || ext === '.scss' || ext === '.less') {
      scanLine = scanLine.replace(CSS_VAR_DECL_RE, '');
    } else {
      scanLine = scanLine.replace(DOM_SELECTOR_HEX_RE, '');
    }
    const matches = scanLine.match(COLOR_RE);
    if (matches) {
      for (const m of matches) {
        console.log(`${relative(process.cwd(), file)}:${idx + 1}: ${m}  |  ${line.trim().slice(0, 100)}`);
        hits++;
      }
    }
  });
}
console.log(`\n${hits} hardcoded color hit(s) in ${files.length - files.filter(isAllowed).length} scanned file(s).`);
process.exit(hits ? 1 : 0);

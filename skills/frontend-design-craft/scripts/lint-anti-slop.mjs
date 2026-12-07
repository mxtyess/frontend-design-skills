#!/usr/bin/env node
// Runtime anti-slop linter implementing the 10 rules from references/anti-slop-checklist.md.
// Zero npm dependencies.
//
//   node lint-anti-slop.mjs --src <file-or-dir> [--allow <comma-paths>] [--disable <SLOP-001,...>] [--strict] [--allow-latin] [--json]
//
// Exit 0 ok (no errors, and no warnings under --strict), 1 findings present, 2 usage/IO error.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXTENSIONS = new Set([
  '.html', '.htm', '.css', '.scss', '.jsx', '.tsx', '.vue', '.svelte', '.jinja', '.njk',
]);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt']);
const CJK_RE = /[\u4e00-\u9fff]/;

const RULE_META = {
  'SLOP-001': { severity: 'ERROR', label: 'Purple/indigo gradient or gradient-filled CTA/badge' },
  'SLOP-002': { severity: 'ERROR', label: 'Systematic chevron/arrow CTA abuse' },
  'SLOP-003': { severity: 'ERROR', label: 'Negative letter-spacing on Chinese/global text' },
  'SLOP-004': { severity: 'ERROR', label: 'KaiTi/calligraphy font used for UI text' },
  'SLOP-005': { severity: 'WARN', label: 'Missing tabular-nums on numeric metrics/tables' },
  'SLOP-006': { severity: 'ERROR', label: 'Empty AI cliche or placeholder copy' },
  'SLOP-007': { severity: 'ERROR', label: 'Triple hover feedback (translateY + scale + box-shadow)' },
  'SLOP-008': { severity: 'ERROR', label: 'Liquid glass fatal CSS anti-pattern' },
  'SLOP-009': { severity: 'WARN', label: 'Decorative emoji used as UI icon' },
  'SLOP-010': { severity: 'WARN', label: 'Formulaic 3-column circle-icon card grid' },
};

function parseColorRgb(raw) {
  const s = raw.trim().toLowerCase();
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
    }
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgb = s.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return null;
}

function rgbToHsl([r8, g8, b8]) {
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s, l];
}

function isPurpleOrIndigo(colorStr) {
  const rgb = parseColorRgb(colorStr);
  if (!rgb) return false;
  const [h, s, l] = rgbToHsl(rgb);
  return h >= 235 && h <= 295 && s >= 0.45 && l >= 0.15 && l <= 0.85;
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function isSuppressed(lines, lineNum, ruleId) {
  const check = (idx) => {
    if (idx < 0 || idx >= lines.length) return false;
    const m = lines[idx].match(/anti-slop-ignore:\s*([^\r\n*/>]+)/i);
    if (!m) return false;
    const tokens = m[1].split(/[,\s]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
    return tokens.includes('ALL') || tokens.includes(ruleId);
  };
  return check(lineNum - 1) || check(lineNum - 2);
}

function collectFiles(srcPath) {
  const abs = resolve(srcPath);
  const st = statSync(abs);
  if (st.isFile()) return [abs];
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIRS.has(name)) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (EXTENSIONS.has(extname(name).toLowerCase())) out.push(p);
    }
  };
  walk(abs);
  return out.sort();
}

function extractStyleSegments(text, ext) {
  if (['.css', '.scss'].includes(ext)) {
    return [{ css: text, offset: 0 }];
  }
  const segs = [];
  for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const innerStart = m.index + m[0].indexOf('>') + 1;
    segs.push({ css: m[1], offset: innerStart });
  }
  return segs;
}

function stripNonVisibleCopy(text, ext) {
  if (['.css', '.scss'].includes(ext)) return '';
  return text
    .replace(/<!--[\s\S]*?-->/g, (s) => s.replace(/[^\n]/g, ' '))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (s) => s.replace(/[^\n]/g, ' '))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (s) => s.replace(/[^\n]/g, ' '))
    .replace(/<code\b[^>]*>[\s\S]*?<\/code>/gi, (s) => s.replace(/[^\n]/g, ' '))
    .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, (s) => s.replace(/[^\n]/g, ' '));
}

export function lintFile(filePath, rootCwd, opts = {}) {
  const text = readFileSync(filePath, 'utf8');
  const lines = text.split(/\r?\n/);
  const ext = extname(filePath).toLowerCase();
  const relPath = relative(rootCwd, filePath).replace(/\\/g, '/');
  const disabled = opts.disabled || new Set();
  const strict = Boolean(opts.strict);
  const allowLatin = Boolean(opts.allowLatin);

  const findings = [];
  const addFinding = (rule, line, message) => {
    if (disabled.has(rule)) return;
    if (isSuppressed(lines, line, rule)) return;
    const baseSev = RULE_META[rule].severity;
    const severity = strict && baseSev === 'WARN' ? 'ERROR' : baseSev;
    findings.push({
      file: relPath,
      line,
      rule,
      severity,
      message,
      snippet: (lines[line - 1] || '').trim().slice(0, 100),
    });
  };

  const styleSegs = extractStyleSegments(text, ext);
  const hasCjk = CJK_RE.test(text);
  const isEnHtml = /<html[^>]*\blang\s*=\s*['"]en\b/i.test(text) && !hasCjk;

  // CSS rules: SLOP-001 (CSS part), SLOP-003, SLOP-004, SLOP-007, SLOP-008
  const circleClassesInCss = new Set();
  for (const seg of styleSegs) {
    const cleanCss = seg.css.replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' '));
    const hasPlainBlurFallback = /(?:^|[;{\s])backdrop-filter\s*:\s*(?!url\()[^;]*blur\(/i.test(cleanCss);

    const ruleRe = /([^{}]+)\{([^{}]+)\}/g;
    for (const m of cleanCss.matchAll(ruleRe)) {
      const selector = m[1].trim();
      const decls = m[2];
      const absIdx = seg.offset + m.index;
      const ruleLine = lineNumberAt(text, absIdx);

      // Track circle classes for SLOP-010
      if (/border-radius\s*:\s*(?:50%|9999px)/i.test(decls)) {
        for (const cm of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
          circleClassesInCss.add(cm[1]);
        }
      }

      // SLOP-001: gradient in button/badge OR purple/indigo gradient
      if (/(?:linear|radial)-gradient\s*\(([^;{}]+)\)/i.test(decls)) {
        const gm = decls.match(/(?:linear|radial)-gradient\s*\(([^;{}]+)\)/i);
        const gradArgs = gm ? gm[1] : '';
        const colorTokens = gradArgs.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)/g) || [];
        const hasPurpleStop = colorTokens.some(isPurpleOrIndigo);
        const isButtonSelector = /(?:^|[,\s])(?:button|\.btn[\w-]*|\.cta[\w-]*|\.badge[\w-]*|\.hero-cta[\w-]*)/i.test(selector);
        const isAllowedGlassDroplet = /indicator|droplet|skeleton|shimmer/i.test(selector);

        if (hasPurpleStop) {
          addFinding('SLOP-001', ruleLine, `Purple/indigo gradient in "${selector}"`);
        } else if (isButtonSelector && !isAllowedGlassDroplet) {
          addFinding('SLOP-001', ruleLine, `Gradient-filled button/badge in "${selector}"`);
        }
      }

      // SLOP-003: negative letter-spacing on Chinese/global text
      const lsMatch = decls.match(/letter-spacing\s*:\s*(-[0-9.]+)\s*(em|rem|px)/i);
      if (lsMatch) {
        const val = Number(lsMatch[1]);
        const unit = lsMatch[2].toLowerCase();
        const isTight = ((unit === 'em' || unit === 'rem') && val < -0.005) || (unit === 'px' && val < -0.2);
        const isLatinScoped = /(:lang\(en\)|\[lang\^?=|^\.en\b|^\.latin\b|\bcode\b|\bpre\b|\.mono\b)/i.test(selector);
        if (isTight && !isLatinScoped && !(allowLatin && isEnHtml)) {
          addFinding('SLOP-003', ruleLine, `Negative letter-spacing (${val}${unit}) in "${selector}" compresses Chinese glyphs`);
        }
      }

      // SLOP-004: KaiTi / calligraphy font
      const ffMatch = decls.match(/font-family\s*:\s*([^;]+)/i);
      if (ffMatch && /KaiTi|STKaiti|楷体|DFKai-SB|BiauKai|FZKai|Xingkai|行楷|LiSu|隶书/i.test(ffMatch[1])) {
        addFinding('SLOP-004', ruleLine, `Calligraphy/KaiTi font in "${selector}"`);
      }

      // SLOP-007: Triple hover feedback
      if (/:hover\b/i.test(selector)) {
        const hasTranslateY = /translateY\s*\(/i.test(decls);
        const hasScale = /\bscale\s*\(/i.test(decls);
        const hasShadow = /box-shadow\s*:/i.test(decls);
        if (hasTranslateY && hasScale && hasShadow) {
          addFinding('SLOP-007', ruleLine, `Triple hover feedback (translateY + scale + box-shadow) in "${selector}"`);
        }
      }

      // SLOP-008: Liquid glass anti-patterns
      if (/backdrop-filter\s*:/i.test(decls)) {
        if (/url\(#/i.test(decls) && /blur\(/i.test(decls) && !/\[data-lens-supported|\.lens-supported/i.test(selector)) {
          addFinding('SLOP-008', ruleLine, `backdrop-filter mixes url(#...) and blur() without [data-lens-supported] guard in "${selector}"`);
        } else if (/url\(#/i.test(decls) && !hasPlainBlurFallback) {
          addFinding('SLOP-008', ruleLine, `backdrop-filter uses url(#...) without separate blur() fallback in "${selector}"`);
        }
        if (/indicator|active-pill|tab-thumb|selected-bg/i.test(selector)) {
          addFinding('SLOP-008', ruleLine, `Selected indicator "${selector}" must not use backdrop-filter`);
        }
      }
    }
  }

  // Template / Tailwind checks (HTML/JSX/Vue/Svelte)
  if (!['.css', '.scss'].includes(ext)) {
    // SLOP-001 Tailwind purple/indigo gradient classes
    for (const m of text.matchAll(/\b(?:from|via|to)-(?:purple|indigo|violet)-\d{2,3}\b/g)) {
      addFinding('SLOP-001', lineNumberAt(text, m.index), `Tailwind purple/indigo gradient utility "${m[0]}"`);
    }

    // SLOP-007 Tailwind triple hover classes inside a single class/className attr
    for (const m of text.matchAll(/\b(?:class|className)\s*=\s*["']([^"']+)["']/g)) {
      const cls = m[1];
      if (/hover:-translate-y-/.test(cls) && /hover:scale-/.test(cls) && /hover:shadow-/.test(cls)) {
        addFinding('SLOP-007', lineNumberAt(text, m.index), 'Triple hover feedback utility classes on element');
      }
    }

    // SLOP-002: >= 2 buttons/CTA links with trailing chevron/arrow
    const ctaMatches = [];
    for (const m of text.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>|<a\b[^>]*class\s*=\s*["'][^"']*(?:btn|cta)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      const inner = m[1] !== undefined ? m[1] : m[2];
      if (/(?:→|›|»|&rarr;|&gt;|ChevronRight|chevron-right|arrow-right)/i.test(inner)) {
        ctaMatches.push(lineNumberAt(text, m.index));
      }
    }
    if (ctaMatches.length >= 2) {
      addFinding('SLOP-002', ctaMatches[0], `${ctaMatches.length} CTA buttons/links carry trailing arrow/chevron markers`);
    }

    // SLOP-006: Empty AI cliches & unreplaced placeholders in visible copy
    const visibleCopy = stripNonVisibleCopy(text, ext);
    const slopCopyRe = /Lorem\s+ipsum|Acme\s+Corp|赋能|一站式(?:解决|服务|平台)?|重新定义|极致体验|无缝衔接|打造闭环|颠覆性/gi;
    for (const m of visibleCopy.matchAll(slopCopyRe)) {
      addFinding('SLOP-006', lineNumberAt(visibleCopy, m.index), `Empty AI cliche or placeholder copy: "${m[0]}"`);
    }

    // SLOP-009: Decorative emojis inside UI controls/icons
    const emojiRe = /[🚀✨💡🔥⚡🎯💎🌈📊🔒⚙️🎉]/u;
    for (const m of text.matchAll(/<(button|nav|th)\b[^>]*>([\s\S]*?)<\/\1>|<([a-z]+)\b[^>]*class\s*=\s*["'][^"']*(?:icon|badge|avatar|feature)[^"']*["'][^>]*>([\s\S]*?)<\/\3>/gi)) {
      const content = m[2] !== undefined ? m[2] : m[4];
      if (emojiRe.test(content)) {
        addFinding('SLOP-009', lineNumberAt(text, m.index), 'Decorative emoji used inside UI control/icon container');
      }
    }

    // SLOP-010: 3-column grid + >= 3 circular icon wrappers containing <svg or icon
    const hasThreeColGrid = /grid-cols-3|grid-template-columns\s*:\s*repeat\(\s*3\s*,/i.test(text);
    if (hasThreeColGrid) {
      const circleTokens = ['rounded-full', ...circleClassesInCss];
      const circleClassPat = circleTokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
      let circleIconCount = 0;
      let firstLine = 1;
      if (circleClassPat) {
        const wrapperRe = new RegExp(`<([a-z]+)\\b[^>]*class\\s*=\\s*["'][^"']*(?:${circleClassPat})[^"']*["'][^>]*>([\\s\\S]*?)<\\/\\1>`, 'gi');
        for (const wm of text.matchAll(wrapperRe)) {
          if (/<svg|icon/i.test(wm[2])) {
            if (circleIconCount === 0) firstLine = lineNumberAt(text, wm.index);
            circleIconCount++;
          }
        }
      }
      if (circleIconCount >= 3) {
        addFinding('SLOP-010', firstLine, `3-column grid with ${circleIconCount} circular icon wrappers`);
      }
    }
  }

  // SLOP-005: Missing tabular-nums when explicit metric/numeric containers exist
  const hasMetricContainer = /(?:class|className)\s*=\s*["'][^"']*\b(?:metric|metric-value|kpi|stat-value|price|amount|data-row-meta)\b[^"']*["']|\b(?:\.metric|\.metric-value|\.kpi|\.stat-value|\.price|\.amount|\.data-row-meta|td\.num|\[data-numeric\])/i.test(text);
  if (hasMetricContainer) {
    const hasTabular = /tabular-nums/i.test(text) || /font-family\s*:[^;]*(?:monospace|ui-monospace|JetBrains Mono|IBM Plex Mono)/i.test(text);
    if (!hasTabular) {
      const m = text.match(/\b(?:metric-value|metric|kpi|stat-value|price|amount|data-row-meta)\b|td\.num|\[data-numeric\]/i);
      addFinding('SLOP-005', m ? lineNumberAt(text, m.index) : 1, 'Metric/numeric container missing font-variant-numeric: tabular-nums');
    }
  }

  return findings;
}

export function lintSources(opts) {
  const cwd = process.cwd();
  const allowAbs = (opts.allow || []).map((a) => resolve(a));
  const isAllowed = (p) => allowAbs.some((a) => p === a || p.startsWith(a + '/') || p.startsWith(a + '\\'));

  const files = collectFiles(opts.src).filter((f) => !isAllowed(f));
  const findings = [];
  for (const f of files) {
    findings.push(...lintFile(f, cwd, opts));
  }
  const errorCount = findings.filter((f) => f.severity === 'ERROR').length;
  const warnCount = findings.filter((f) => f.severity === 'WARN').length;
  const ok = opts.strict ? (errorCount === 0 && warnCount === 0) : errorCount === 0;

  return {
    ok,
    filesScanned: files.length,
    errorCount,
    warnCount,
    findings,
  };
}

function help() {
  console.log('Usage: node lint-anti-slop.mjs --src <file-or-dir> [--allow <comma-paths>] [--disable <SLOP-001,...>] [--strict] [--allow-latin] [--json]');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.length === 0) {
    help();
    process.exit(args.length === 0 ? 2 : 0);
  }

  const opts = {
    src: null,
    allow: [],
    disabled: new Set(),
    strict: false,
    allowLatin: false,
    json: false,
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--src') opts.src = args[++i];
    else if (a === '--allow') opts.allow = args[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--disable') {
      for (const r of args[++i].split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)) {
        opts.disabled.add(r);
      }
    } else if (a === '--strict') opts.strict = true;
    else if (a === '--allow-latin') opts.allowLatin = true;
    else if (a === '--json') opts.json = true;
    else {
      console.error(`Unknown argument: ${a}`);
      help();
      process.exit(2);
    }
  }

  if (!opts.src || !existsSync(resolve(opts.src))) {
    console.error(`Invalid or missing --src: ${opts.src}`);
    process.exit(2);
  }

  let report;
  try {
    report = lintSources(opts);
  } catch (e) {
    console.error(`Error running lint-anti-slop: ${e.message}`);
    process.exit(2);
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const f of report.findings) {
      console.log(`${f.file}:${f.line}: [${f.severity}] ${f.rule} ${f.message}`);
    }
    console.log(`\nScanned ${report.filesScanned} file(s): ${report.errorCount} error(s), ${report.warnCount} warning(s).`);
  }

  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

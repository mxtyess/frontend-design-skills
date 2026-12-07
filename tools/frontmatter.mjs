#!/usr/bin/env node
// Dependency-free YAML-frontmatter reader shared by the tools/ scripts.
// Handles what this package's DESIGN.md files actually use: flat scalars, one
// level of nested maps (e.g. `fonts: \n  proprietary: true`), double/single
// quoted scalars, inline `[a, b]` lists, and `|`/`>` block scalars. It is not
// a general YAML parser; do not reuse it on arbitrary YAML.

export function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { fm: null, body: raw };
  const lines = m[1].split(/\r?\n/);
  const root = {};
  const stack = [[-1, root]];
  const indentOf = (line) => line.match(/^(\s*)/)[1].length;
  const parseScalar = (s) => {
    s = s.trim();
    if (s === '') return undefined;
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null' || s === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1).replace(/\\"/g, '"');
    }
    if (s.startsWith('[') && s.endsWith(']')) {
      const inner = s.slice(1, -1).trim();
      return inner ? inner.split(',').map((x) => parseScalar(x.trim())) : [];
    }
    return s;
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') { i++; continue; }
    const indent = indentOf(line);
    while (stack.length > 1 && indent <= stack[stack.length - 1][0]) stack.pop();
    const container = stack[stack.length - 1][1];
    const mm = line.match(/^(\s*)([^:]+):\s*(.*)$/);
    if (!mm) { i++; continue; }
    const key = mm[2].trim();
    const value = mm[3];
    if (value === '') {
      const j = i + 1;
      if (j < lines.length && lines[j].trim() !== '' && indentOf(lines[j]) > indent) {
        container[key] = {};
        stack.push([indent, container[key]]);
        i++;
        continue;
      }
      container[key] = null;
      i++;
      continue;
    }
    if (value === '|' || value === '>' || value === '|-' || value === '>-') {
      const folded = value.startsWith('>');
      const stripTrailing = value.endsWith('-');
      const blockLines = [];
      let j = i + 1;
      let blockIndent = null;
      while (j < lines.length) {
        if (lines[j].trim() === '') { blockLines.push(''); j++; continue; }
        const bi = indentOf(lines[j]);
        if (bi <= indent) break;
        if (blockIndent === null) blockIndent = bi;
        blockLines.push(lines[j].slice(blockIndent));
        j++;
      }
      while (blockLines.length && blockLines[blockLines.length - 1] === '') blockLines.pop();
      container[key] = blockLines.join(folded ? ' ' : '\n') + (stripTrailing ? '' : '\n');
      i = j;
      continue;
    }
    container[key] = parseScalar(value);
    i++;
  }
  return { fm: root, body: m[2] };
}

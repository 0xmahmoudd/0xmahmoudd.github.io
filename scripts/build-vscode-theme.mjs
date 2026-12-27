import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'https://raw.githubusercontent.com/microsoft/vscode/main/extensions/theme-defaults/themes';
const CHAIN = ['dark_vs.json', 'dark_plus.json', 'dark_modern.json', '2026-dark.json'];

/**
 * Strip JSONC single-line comments, block comments, and trailing commas
 * without touching comment-like sequences inside string literals.
 */
function parseJsonc(input) {
  let out = '';
  let i = 0;
  let inString = false;

  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];

    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < input.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      i += 2;
      while (i < input.length && input[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }

  // Remove trailing commas before } or ]
  const cleaned = out.replace(/,(\s*[}\]])/g, '$1');
  return JSON.parse(cleaned);
}

async function fetchTheme(file) {
  const url = `${BASE_URL}/${file}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  const text = await res.text();
  return parseJsonc(text);
}

async function main() {
  const themes = [];
  for (const file of CHAIN) {
    const theme = await fetchTheme(file);
    console.log(`Loaded ${file} (name=${theme.name || '?'}, include=${theme.include || 'none'})`);
    themes.push(theme);
  }

  const merged = {
    name: 'vscode-2026-dark',
    type: 'dark',
    semanticHighlighting: true,
    colors: {},
    tokenColors: [],
    semanticTokenColors: {},
  };

  for (const theme of themes) {
    if (theme.colors) {
      Object.assign(merged.colors, theme.colors);
    }
    if (Array.isArray(theme.tokenColors)) {
      merged.tokenColors.push(...theme.tokenColors);
    }
    if (theme.semanticTokenColors) {
      Object.assign(merged.semanticTokenColors, theme.semanticTokenColors);
    }
    if (typeof theme.semanticHighlighting === 'boolean') {
      merged.semanticHighlighting = theme.semanticHighlighting;
    }
  }

  const outPath = path.resolve(process.cwd(), 'src/themes/vscode-2026-dark.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf-8');

  const inlineRule = [...merged.tokenColors]
    .reverse()
    .find((rule) =>
      rule.scope === 'markup.inline.raw' ||
      (Array.isArray(rule.scope) && rule.scope.includes('markup.inline.raw'))
    );

  console.log('\nResolved VS Code Dark 2026 key colors:');
  console.log('  editor.background        :', merged.colors['editor.background']);
  console.log('  editor.foreground        :', merged.colors['editor.foreground']);
  console.log('  textCodeBlock.background :', merged.colors['textCodeBlock.background']);
  console.log('  textPreformat.background :', merged.colors['textPreformat.background']);
  console.log('  textPreformat.foreground :', merged.colors['textPreformat.foreground']);
  console.log('  editorGroupHeader.border :', merged.colors['editorGroupHeader.tabsBorder']);
  console.log('  sideBar.background       :', merged.colors['sideBar.background']);
  console.log('  sideBar.border           :', merged.colors['sideBar.border']);
  console.log('  markup.inline.raw        :', inlineRule?.settings?.foreground);
  console.log(`\nWrote ${outPath} (${merged.tokenColors.length} tokenColor rules)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

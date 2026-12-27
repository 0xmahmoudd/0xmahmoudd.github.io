import { createHighlighter } from 'shiki';
import vscode2026Dark from '../themes/vscode-2026-dark.json';

const LANG_ALIASES = {
  cs: 'csharp',
  'c#': 'csharp',
  dotnet: 'csharp',
  golang: 'go',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  js: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  py: 'python',
  md: 'markdown',
  psql: 'sql',
  postgres: 'sql',
  postgresql: 'sql',
  dockerfile: 'docker',
  txt: 'text',
  plaintext: 'text',
};

let highlighterPromise = null;
const loadedLangs = new Set();

export function normalizeLanguage(lang) {
  const raw = String(lang || '').trim().toLowerCase();
  if (!raw) return 'text';
  return LANG_ALIASES[raw] || raw;
}

async function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: [vscode2026Dark],
      langs: ['text'],
    });
    loadedLangs.add('text');
  }
  return highlighterPromise;
}

export async function highlightCode(code, language) {
  const highlighter = await getHighlighter();
  const normalized = normalizeLanguage(language);

  if (normalized !== 'text' && !loadedLangs.has(normalized)) {
    try {
      await highlighter.loadLanguage(normalized);
      loadedLangs.add(normalized);
    } catch {
      // Unknown language falls back safely to plain text
      return highlighter.codeToHtml(code, {
        lang: 'text',
        theme: 'vscode-2026-dark',
      });
    }
  }

  return highlighter.codeToHtml(code, {
    lang: loadedLangs.has(normalized) ? normalized : 'text',
    theme: 'vscode-2026-dark',
  });
}

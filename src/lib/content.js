export const WORKSPACES = ['about', 'experience', 'projects', 'education', 'contact'];

export function createDefaultArticleTemplate(title = 'New Article') {
  return `Write your article for **${title}** here using Markdown.

## Architecture

\`\`\`mermaid
flowchart LR
  A[Input] --> B[Process] --> C[Output]
\`\`\`

## Code example

\`\`\`go
package main

import "fmt"

func main() {
\tfmt.Println("hello")
}
\`\`\`
`;
}

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function cloneSite(site) {
  return JSON.parse(JSON.stringify(site));
}

export async function fetchStaticSite() {
  const res = await fetch('/content/site.json', { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Could not load site content (${res.status})`);
  }
  return res.json();
}

export async function fetchStaticArticle(slug) {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeSlug) throw new Error('Invalid article slug');
  const res = await fetch(`/content/articles/${encodeURIComponent(safeSlug)}.md`, { cache: 'no-cache' });
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Could not load article (${res.status})`);
  }
  return res.text();
}

export function findProject(site, projectId) {
  return (site?.projects || []).find((p) => p.id === projectId) || null;
}

export function findArticleMeta(project, slug) {
  return (project?.articles || []).find((a) => a.slug === slug) || null;
}

export function getAllArticleSlugs(site) {
  const slugs = new Set();
  for (const project of site?.projects || []) {
    for (const article of project.articles || []) {
      if (article?.slug) slugs.add(article.slug);
    }
  }
  return Array.from(slugs);
}

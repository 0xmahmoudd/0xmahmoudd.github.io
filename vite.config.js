import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function escapeHtmlAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function githubPagesSpaRoutes() {
  return {
    name: 'github-pages-spa-routes',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexHtmlPath)) return;

      const baseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

      // Fallback for any dynamic or newly published route on GitHub Pages
      fs.writeFileSync(path.join(distDir, '404.html'), baseHtml, 'utf-8');

      const siteJsonPath = path.resolve(process.cwd(), 'public/content/site.json');
      if (!fs.existsSync(siteJsonPath)) return;

      const site = JSON.parse(fs.readFileSync(siteJsonPath, 'utf-8'));
      const siteName = site?.profile?.name || 'Mahmoud Ayman';

      const routes = [
        { path: 'about', title: `${siteName} — ${site?.sectionNames?.about || 'about'}` },
        { path: 'experience', title: `${siteName} — ${site?.sectionNames?.experience || 'experience'}` },
        { path: 'projects', title: `${siteName} — ${site?.sectionNames?.projects || 'projects'}` },
        { path: 'education', title: `${siteName} — ${site?.sectionNames?.education || 'education'}` },
        { path: 'contact', title: `${siteName} — ${site?.sectionNames?.contact || 'contact'}` },
      ];

      for (const project of site.projects || []) {
        if (!project?.id) continue;
        routes.push({
          path: `projects/${project.id}`,
          title: `${project.title} — ${siteName}`,
        });
        for (const article of project.articles || []) {
          if (!article?.slug || article.status !== 'published') continue;
          routes.push({
            path: `projects/${project.id}/${article.slug}`,
            title: `${article.title} — ${siteName}`,
          });
        }
      }

      for (const route of routes) {
        const safeSegments = route.path.split('/').filter(Boolean);
        if (safeSegments.some((seg) => seg === '..' || seg.includes('\\'))) continue;
        const targetDir = path.join(distDir, ...safeSegments);
        fs.mkdirSync(targetDir, { recursive: true });
        const html = baseHtml.replace(
          /<title>[\s\S]*?<\/title>/i,
          `<title>${escapeHtmlAttr(route.title)}</title>`
        );
        fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf-8');
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), githubPagesSpaRoutes()],
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});

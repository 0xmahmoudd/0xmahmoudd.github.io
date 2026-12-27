import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import CodeBlock from './CodeBlock.jsx';
import MermaidDiagram from './MermaidDiagram.jsx';
import YouTubeEmbed, { extractYouTubeId } from './YouTubeEmbed.jsx';

const SANITIZE_SCHEMA = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [
      ...(defaultSchema.attributes?.code || []),
      ['className', /^language-[a-z0-9_+#-]+$/i],
    ],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto', 'tel'],
    src: ['http', 'https'],
  },
};

function isSafeMediaUrl(url) {
  const raw = String(url || '').trim();
  return /^https?:\/\//i.test(raw) || raw.startsWith('/content/');
}

function isVideoUrl(url) {
  return /\.(mp4|webm)(\?.*)?$/i.test(String(url || '').trim());
}

export default function MarkdownView({ content }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeSanitize, SANITIZE_SCHEMA]]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, node }) {
            const match = /language-([^\s]+)/i.exec(className || '');
            const raw = String(children ?? '').replace(/\n$/, '');
            const isBlock = Boolean(match) || raw.includes('\n') || node?.position?.start?.line !== node?.position?.end?.line;

            if (!isBlock) {
              return <code>{children}</code>;
            }

            const lang = (match?.[1] || 'text').toLowerCase();
            if (lang === 'mermaid') {
              return <MermaidDiagram chart={raw} />;
            }

            return <CodeBlock code={raw} language={lang} />;
          },
          p({ children }) {
            const arr = React.Children.toArray(children);
            if (arr.length === 1 && React.isValidElement(arr[0]) && arr[0].props?.href) {
              const ytId = extractYouTubeId(arr[0].props.href);
              if (ytId) {
                return <YouTubeEmbed videoId={ytId} />;
              }
            }
            return <p>{children}</p>;
          },
          a({ href, children }) {
            const safeHref = href && /^(https?:|mailto:|tel:|\/|#)/i.test(href) ? href : undefined;
            const isExternal = safeHref && /^https?:\/\//i.test(safeHref);
            return (
              <a
                href={safeHref}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
          img({ src, alt }) {
            if (!isSafeMediaUrl(src)) return null;
            if (isVideoUrl(src)) {
              return <video controls playsInline muted loop src={src} aria-label={alt || 'Embedded video'} />;
            }
            return <img src={src} alt={alt || ''} loading="lazy" />;
          },
        }}
      >
        {String(content || '')}
      </ReactMarkdown>
    </div>
  );
}

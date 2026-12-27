import React, { useEffect, useRef, useState } from 'react';
import { Code2, GitFork, Image as ImageIcon, Video, X } from 'lucide-react';
import MarkdownView from '../MarkdownView.jsx';
import { createDefaultArticleTemplate, slugify } from '../../lib/content.js';

export default function ArticleEditor({ projectId, initialArticle, initialContent, isNew, existingSlugs = [], onSave, onClose }) {
  const [title, setTitle] = useState(initialArticle?.title || '');
  const [slug, setSlug] = useState(initialArticle?.slug || '');
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [summary, setSummary] = useState(initialArticle?.summary || '');
  const [date, setDate] = useState(initialArticle?.date || new Date().toISOString().slice(0, 7));
  const [tagsText, setTagsText] = useState((initialArticle?.tags || []).join(', '));
  const [status, setStatus] = useState(initialArticle?.status || 'draft');
  const [content, setContent] = useState(
    initialContent !== undefined && initialContent !== null
      ? initialContent
      : createDefaultArticleTemplate(initialArticle?.title || 'this project')
  );
  const [mobileTab, setMobileTab] = useState('write'); // 'write' | 'preview'
  const [error, setError] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleTitleChange = (val) => {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  };

  const insertSnippet = (snippet) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n\n${snippet}\n`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = `${content.slice(0, start)}${snippet}${content.slice(end)}`;
    setContent(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    const cleanSlug = slugify(slug || cleanTitle);
    if (!cleanTitle) {
      setError('Article title is required.');
      return;
    }
    if (!cleanSlug) {
      setError('Article URL slug is required.');
      return;
    }

    const otherSlugs = isNew
      ? existingSlugs
      : existingSlugs.filter((s) => s !== initialArticle?.slug);
    if (otherSlugs.includes(cleanSlug)) {
      setError(`Another article already uses the slug "${cleanSlug}". Pick a unique one.`);
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onSave({
      projectId,
      isNew,
      previousSlug: isNew ? null : initialArticle?.slug,
      slug: cleanSlug,
      meta: {
        title: cleanTitle,
        summary: summary.trim(),
        date: date.trim(),
        tags,
        status: status === 'published' ? 'published' : 'draft',
      },
      content,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Article editor" onClick={onClose}>
      <div className="modal-panel modal-panel-full" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
              {isNew ? 'New article' : `Edit ${initialArticle?.slug}.md`}
            </span>
            <span className={`chip ${status === 'published' ? 'chip-green' : 'chip-yellow'}`}>
              {status}
            </span>
          </div>
          <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={onClose} aria-label="Close editor">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div className="modal-body">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem' }}>
              <div className="field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="art-title">Title</label>
                <input
                  id="art-title"
                  className="input"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="How I solved…"
                  required
                />
              </div>
              <div className="field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="art-slug">URL slug</label>
                <input
                  id="art-slug"
                  className="input mono"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="my-article-slug"
                  required
                />
              </div>
              <div className="field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="art-status">Status</label>
                <select
                  id="art-status"
                  className="select mono"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="draft">draft (hidden from visitors)</option>
                  <option value="published">published (public URL)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.7rem' }}>
              <div className="field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="art-summary">Short summary</label>
                <input
                  id="art-summary"
                  className="input"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="One sentence explaining what this article covers"
                />
              </div>
              <div className="field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="art-tags">Tags (comma-separated)</label>
                <input
                  id="art-tags"
                  className="input"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Go, PostgreSQL, Docker"
                />
              </div>
              <div className="field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="art-date">Date</label>
                <input
                  id="art-date"
                  className="input mono"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  placeholder="2026-12"
                />
              </div>
            </div>

            <div className="editor-tabs-mobile">
              <button
                type="button"
                className={`btn btn-sm ${mobileTab === 'write' ? 'btn-primary' : ''}`}
                onClick={() => setMobileTab('write')}
              >
                Markdown
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mobileTab === 'preview' ? 'btn-primary' : ''}`}
                onClick={() => setMobileTab('preview')}
              >
                Preview
              </button>
            </div>

            <div className="editor-split">
              <div className={`editor-pane ${mobileTab !== 'write' ? 'editor-hidden-mobile' : ''}`}>
                <div className="editor-pane-head">
                  <span>markdown</span>
                  <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Insert code block"
                      onClick={() => insertSnippet('\n```go\n// code here\n```\n')}
                    >
                      <Code2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Insert Mermaid diagram"
                      onClick={() => insertSnippet('\n```mermaid\nflowchart LR\n  A[Start] --> B[End]\n```\n')}
                    >
                      <GitFork size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Insert YouTube link"
                      onClick={() => insertSnippet('\nhttps://youtu.be/VIDEO_ID_HERE\n')}
                    >
                      <Video size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Insert image or GIF URL"
                      onClick={() => insertSnippet('\n![Alt text](https://example.com/image.png)\n')}
                    >
                      <ImageIcon size={13} />
                    </button>
                  </div>
                </div>
                <textarea
                  ref={textareaRef}
                  className="editor-textarea"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your article in Markdown…"
                />
              </div>

              <div className={`editor-pane ${mobileTab !== 'preview' ? 'editor-hidden-mobile' : ''}`}>
                <div className="editor-pane-head">
                  <span>live preview</span>
                  <span className="subtle">Dark 2026 + strict Mermaid</span>
                </div>
                <div className="editor-preview">
                  <MarkdownView content={content} />
                </div>
              </div>
            </div>

            {error && (
              <div className="alert alert-error" role="alert" style={{ marginTop: '0.8rem' }}>
                {error}
              </div>
            )}
          </div>

          <div className="modal-foot">
            <span className="subtle mono" style={{ fontSize: '0.74rem', marginRight: 'auto' }}>
              Changes stage locally until you click Save (1 commit).
            </span>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-sm btn-primary">
              Stage article
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

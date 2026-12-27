import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Link2, Pencil, Trash2 } from 'lucide-react';
import Pane from '../components/Pane.jsx';
import MarkdownView from '../components/MarkdownView.jsx';
import ArticleEditor from '../components/editors/ArticleEditor.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { useArmedAction } from '../hooks/useArmedAction.js';
import { findArticleMeta, findProject, getAllArticleSlugs } from '../lib/content.js';

export default function ArticlePage() {
  const { projectId, slug } = useParams();
  const navigate = useNavigate();
  const { site, isUnlocked, getArticleContent, saveArticleDraft, deleteArticleDraft } = usePortfolio();
  const { isArmed, confirmOrArm } = useArmedAction();

  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);

  const project = findProject(site, projectId);
  const meta = findArticleMeta(project, slug);

  useEffect(() => {
    if (!meta) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    getArticleContent(meta.slug)
      .then((text) => {
        if (!active) return;
        setContent(text ?? '');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Could not load article.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [meta, getArticleContent]);

  useEffect(() => {
    if (meta?.title && site?.profile?.name) {
      document.title = `${meta.title} — ${site.profile.name}`;
    }
  }, [meta, site]);

  if (!site) return null;

  if (!project || !meta) {
    return (
      <div className="workspace-grid workspace-grid-single">
        <Pane path={`projects/${projectId || '?'}/${slug || '?'}`}>
          <h2>Article not found</h2>
          <p className="muted" style={{ marginTop: '0.5rem' }}>
            This article link may have moved or been deleted.
          </p>
          <div className="action-row">
            <Link to={project ? `/projects/${project.id}` : '/projects'} className="btn btn-sm">
              <ArrowLeft size={13} />
              <span>Back to projects</span>
            </Link>
          </div>
        </Pane>
      </div>
    );
  }

  if (meta.status !== 'published' && !isUnlocked) {
    return (
      <div className="workspace-grid workspace-grid-single">
        <Pane path={`projects/${project.id}/${meta.slug}.md`}>
          <h2>Draft article</h2>
          <p className="muted" style={{ marginTop: '0.5rem' }}>
            This article has not been published yet.
          </p>
          <div className="action-row">
            <Link to={`/projects/${project.id}`} className="btn btn-sm">
              <ArrowLeft size={13} />
              <span>Back to {project.title}</span>
            </Link>
          </div>
        </Pane>
      </div>
    );
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="workspace-grid workspace-grid-single">
      <Pane
        path={`projects/${project.id}/${meta.slug}.md`}
        actions={
          <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
            <button type="button" className="btn btn-sm btn-ghost" onClick={handleCopyLink} title="Copy shareable URL">
              {copied ? <Check size={13} style={{ color: 'var(--green)' }} /> : <Link2 size={13} />}
              <span className="hide-mobile">{copied ? 'Copied' : 'Copy link'}</span>
            </button>
            {isUnlocked && (
              <>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditorOpen(true)}>
                  <Pencil size={12} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() =>
                    confirmOrArm(`del-art-page-${meta.slug}`, () => {
                      deleteArticleDraft(project.id, meta.slug);
                      navigate(`/projects/${project.id}`);
                    })
                  }
                >
                  <Trash2 size={12} />
                  <span>{isArmed(`del-art-page-${meta.slug}`) ? 'Confirm' : 'Delete'}</span>
                </button>
              </>
            )}
          </div>
        }
      >
        <div style={{ marginBottom: '1rem' }}>
          <Link to={`/projects/${project.id}`} className="btn btn-sm">
            <ArrowLeft size={13} />
            <span>Back to {project.title}</span>
          </Link>
        </div>

        <header className="article-header">
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h1 style={{ fontSize: 'clamp(1.45rem, 3.4vw, 2rem)' }}>{meta.title}</h1>
            {meta.status === 'draft' && <span className="chip chip-yellow">draft</span>}
          </div>
          {meta.summary && <p className="muted" style={{ fontSize: '1rem' }}>{meta.summary}</p>}
          <div className="article-meta-row">
            {meta.date && <span>{meta.date}</span>}
            <span>· {project.title}</span>
            <div className="chip-list">
              {(meta.tags || []).map((tag) => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </header>

        {loading ? (
          <p className="muted mono" style={{ fontSize: '0.86rem' }}>Loading article…</p>
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : (
          <MarkdownView content={content} />
        )}
      </Pane>

      {editorOpen && (
        <ArticleEditor
          projectId={project.id}
          initialArticle={meta}
          initialContent={content ?? ''}
          isNew={false}
          existingSlugs={getAllArticleSlugs(site)}
          onClose={() => setEditorOpen(false)}
          onSave={(payload) => {
            saveArticleDraft(payload);
            setContent(payload.content);
            setEditorOpen(false);
            if (payload.slug !== meta.slug) {
              navigate(`/projects/${project.id}/${payload.slug}`, { replace: true });
            }
          }}
        />
      )}
    </div>
  );
}

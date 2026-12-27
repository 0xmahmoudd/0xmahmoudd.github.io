import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, FileText, GitCommitHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import Pane from '../components/Pane.jsx';
import EditorModal from '../components/editors/EditorModal.jsx';
import ArticleEditor from '../components/editors/ArticleEditor.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { useArmedAction } from '../hooks/useArmedAction.js';
import { getAllArticleSlugs, slugify } from '../lib/content.js';

export default function ProjectsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { site, isUnlocked, mutateSite, saveArticleDraft, deleteArticleDraft } = usePortfolio();
  const { isArmed, confirmOrArm } = useArmedAction();

  const [projModal, setProjModal] = useState(null); // { isNew, data }
  const [noteModal, setNoteModal] = useState(null); // { isNew, data }
  const [artEditorOpen, setArtEditorOpen] = useState(false);

  if (!site) return null;
  const projects = site.projects || [];
  const selected = projectId
    ? projects.find((p) => p.id === projectId) || projects[0]
    : projects[0];
  const isPickedMobile = Boolean(projectId);

  const openNewProject = () =>
    setProjModal({
      isNew: true,
      data: {
        id: '',
        idTouched: false,
        title: '',
        badge: '',
        summary: '',
        description: '',
        stackText: '',
        repoUrl: '',
        demoUrl: '',
      },
    });

  const openEditProject = (p) =>
    setProjModal({
      isNew: false,
      originalId: p.id,
      data: {
        id: p.id,
        idTouched: true,
        title: p.title || '',
        badge: p.badge || '',
        summary: p.summary || '',
        description: p.description || '',
        stackText: (p.stack || []).join(', '),
        repoUrl: p.repoUrl || '',
        demoUrl: p.demoUrl || '',
      },
    });

  const handleSaveProject = () => {
    const { data, isNew, originalId } = projModal;
    const cleanId = slugify(data.id || data.title) || `project-${Date.now()}`;
    const updatedFields = {
      id: cleanId,
      title: data.title.trim(),
      badge: data.badge.trim(),
      summary: data.summary.trim(),
      description: data.description.trim(),
      stack: data.stackText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      repoUrl: data.repoUrl.trim(),
      demoUrl: data.demoUrl.trim(),
    };

    mutateSite((draft) => {
      draft.projects = draft.projects || [];
      if (isNew) {
        draft.projects.unshift({ ...updatedFields, notes: [], articles: [] });
      } else {
        const idx = draft.projects.findIndex((p) => p.id === originalId);
        if (idx >= 0) {
          draft.projects[idx] = { ...draft.projects[idx], ...updatedFields };
        }
      }
    });

    setProjModal(null);
    navigate(`/projects/${cleanId}`);
  };

  const openNewNote = () =>
    setNoteModal({
      isNew: true,
      data: {
        id: `n-${Date.now()}`,
        title: '',
        date: '',
        body: '',
      },
    });

  const openEditNote = (note) =>
    setNoteModal({
      isNew: false,
      data: {
        id: note.id,
        title: note.title || '',
        date: note.date || '',
        body: note.body || '',
      },
    });

  const handleSaveNote = () => {
    if (!selected) return;
    const { data, isNew } = noteModal;
    const saved = {
      id: data.id,
      title: data.title.trim(),
      date: data.date.trim(),
      body: data.body.trim(),
    };

    mutateSite((draft) => {
      const target = (draft.projects || []).find((p) => p.id === selected.id);
      if (!target) return;
      target.notes = target.notes || [];
      if (isNew) {
        target.notes.unshift(saved);
      } else {
        const idx = target.notes.findIndex((n) => n.id === saved.id);
        if (idx >= 0) target.notes[idx] = saved;
      }
    });
    setNoteModal(null);
  };

  const visibleArticles = selected
    ? (selected.articles || []).filter((a) => isUnlocked || a.status === 'published')
    : [];

  return (
    <div className={`workspace-grid workspace-grid-projects ${isPickedMobile ? 'projects-picked' : 'projects-unpicked'}`}>
      <Pane
        path="projects"
        className="projects-list-pane"
        bodyClassName="pane-body-compact"
        actions={
          isUnlocked && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={openNewProject}>
              <Plus size={13} />
              <span>Add</span>
            </button>
          )
        }
      >
        <div className="project-list">
          {projects.map((p) => {
            const artCount = (p.articles || []).filter((a) => isUnlocked || a.status === 'published').length;
            const noteCount = (p.notes || []).length;
            const isActive = selected && p.id === selected.id;
            return (
              <Link
                key={p.id}
                to={`/projects/${p.id}`}
                className={`project-list-item ${isActive ? 'active' : ''}`}
              >
                <div className="project-list-title-row">
                  <span className="project-list-title">{p.title}</span>
                  {p.badge && <span className="chip chip-accent" style={{ fontSize: '0.67rem', padding: '0.1rem 0.42rem' }}>{p.badge}</span>}
                </div>
                <span className="muted" style={{ fontSize: '0.82rem', lineHeight: 1.4 }}>
                  {(p.stack || []).slice(0, 4).join(', ')}
                </span>
                <span className="project-list-meta">
                  {artCount} {artCount === 1 ? 'article' : 'articles'} · {noteCount} {noteCount === 1 ? 'log' : 'logs'}
                </span>
              </Link>
            );
          })}
        </div>
      </Pane>

      <Pane
        path={selected ? `projects/${selected.id}` : 'projects'}
        className="projects-detail-pane"
        actions={
          selected && isUnlocked && (
            <div style={{ display: 'flex', gap: '0.3rem' }}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => openEditProject(selected)}>
                <Pencil size={12} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() =>
                  confirmOrArm(`del-proj-${selected.id}`, () => {
                    mutateSite((draft) => {
                      draft.projects = (draft.projects || []).filter((p) => p.id !== selected.id);
                    });
                    navigate('/projects');
                  })
                }
              >
                <Trash2 size={12} />
                <span>{isArmed(`del-proj-${selected.id}`) ? 'Confirm' : 'Delete'}</span>
              </button>
            </div>
          )
        }
      >
        <Link to="/projects" className="btn btn-sm project-back-btn">
          <ArrowLeft size={14} />
          <span>Back to projects</span>
        </Link>

        {!selected ? (
          <p className="muted">No projects yet.</p>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '0.55rem' }}>
              <h2>{selected.title}</h2>
              {selected.badge && <span className="chip chip-accent">{selected.badge}</span>}
            </div>

            <p style={{ fontSize: '0.98rem', marginBottom: '0.6rem' }}>{selected.summary}</p>
            {selected.description && (
              <p className="muted" style={{ fontSize: '0.92rem', lineHeight: 1.65, marginBottom: '0.95rem' }}>
                {selected.description}
              </p>
            )}

            <div className="chip-list" style={{ marginBottom: '1rem' }}>
              {(selected.stack || []).map((tech) => (
                <span key={tech} className="chip">
                  {tech}
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {selected.repoUrl && /^https:\/\//i.test(selected.repoUrl) && (
                <a href={selected.repoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-primary">
                  <span>Source code</span>
                  <ExternalLink size={12} />
                </a>
              )}
              {selected.demoUrl && /^https:\/\//i.test(selected.demoUrl) && (
                <a href={selected.demoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                  <span>Demo / Live</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div className="sub-heading">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <FileText size={13} />
                <span>articles</span>
              </span>
              {isUnlocked && (
                <button type="button" className="btn btn-sm" onClick={() => setArtEditorOpen(true)}>
                  <Plus size={12} />
                  <span>Write article</span>
                </button>
              )}
            </div>

            {visibleArticles.length === 0 ? (
              <p className="subtle mono" style={{ fontSize: '0.82rem' }}>No articles published yet.</p>
            ) : (
              <div className="article-links">
                {visibleArticles.map((art) => (
                  <div key={art.slug} className="article-link-card">
                    <div className="article-link-head">
                      <Link to={`/projects/${selected.id}/${art.slug}`} className="article-link-title">
                        {art.title}
                      </Link>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        {art.status === 'draft' && <span className="chip chip-yellow">draft</span>}
                        {art.date && <span className="subtle mono" style={{ fontSize: '0.73rem' }}>{art.date}</span>}
                        {isUnlocked && (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost btn-icon"
                            style={{ minHeight: '1.6rem', width: '1.6rem' }}
                            title="Delete article"
                            onClick={() =>
                              confirmOrArm(`del-art-${art.slug}`, () =>
                                deleteArticleDraft(selected.id, art.slug)
                              )
                            }
                          >
                            <Trash2 size={12} style={{ color: isArmed(`del-art-${art.slug}`) ? 'var(--red)' : undefined }} />
                          </button>
                        )}
                      </div>
                    </div>
                    {art.summary && (
                      <p className="muted" style={{ fontSize: '0.86rem' }}>{art.summary}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="sub-heading">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <GitCommitHorizontal size={14} />
                <span>git log</span>
              </span>
              {isUnlocked && (
                <button type="button" className="btn btn-sm" onClick={openNewNote}>
                  <Plus size={12} />
                  <span>Add note</span>
                </button>
              )}
            </div>

            {(selected.notes || []).length === 0 ? (
              <p className="subtle mono" style={{ fontSize: '0.82rem' }}>No log notes yet.</p>
            ) : (
              <div className="git-log">
                {selected.notes.map((note) => (
                  <div key={note.id} className="git-log-item">
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <h3>{note.title}</h3>
                      {note.date && <span className="subtle mono" style={{ fontSize: '0.74rem' }}>{note.date}</span>}
                    </div>
                    <p className="git-log-body">{note.body}</p>
                    {isUnlocked && (
                      <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.2rem' }}>
                        <button type="button" className="btn btn-sm" onClick={() => openEditNote(note)}>
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() =>
                            confirmOrArm(`del-note-${note.id}`, () =>
                              mutateSite((draft) => {
                                const target = (draft.projects || []).find((p) => p.id === selected.id);
                                if (target) {
                                  target.notes = (target.notes || []).filter((n) => n.id !== note.id);
                                }
                              })
                            )
                          }
                        >
                          <Trash2 size={11} />
                          <span>{isArmed(`del-note-${note.id}`) ? 'Confirm' : 'Delete'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Pane>

      {projModal && (
        <EditorModal
          title={projModal.isNew ? 'Add project' : 'Edit project'}
          wide
          onClose={() => setProjModal(null)}
          onSubmit={handleSaveProject}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.7rem' }}>
            <div className="field">
              <label htmlFor="p-title">Title</label>
              <input
                id="p-title"
                className="input"
                value={projModal.data.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setProjModal({
                    ...projModal,
                    data: {
                      ...projModal.data,
                      title,
                      id: projModal.data.idTouched ? projModal.data.id : slugify(title),
                    },
                  });
                }}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="p-id">URL slug / id</label>
              <input
                id="p-id"
                className="input mono"
                value={projModal.data.id}
                onChange={(e) =>
                  setProjModal({
                    ...projModal,
                    data: { ...projModal.data, id: e.target.value, idTouched: true },
                  })
                }
                required
              />
            </div>
            <div className="field">
              <label htmlFor="p-badge">Badge (optional)</label>
              <input
                id="p-badge"
                className="input"
                placeholder="Full Stack / Go CLI"
                value={projModal.data.badge}
                onChange={(e) =>
                  setProjModal({ ...projModal, data: { ...projModal.data, badge: e.target.value } })
                }
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="p-summary">Short summary</label>
            <textarea
              id="p-summary"
              className="textarea"
              rows={2}
              value={projModal.data.summary}
              onChange={(e) =>
                setProjModal({ ...projModal, data: { ...projModal.data, summary: e.target.value } })
              }
              required
            />
          </div>
          <div className="field">
            <label htmlFor="p-desc">Details (optional)</label>
            <textarea
              id="p-desc"
              className="textarea"
              rows={3}
              value={projModal.data.description}
              onChange={(e) =>
                setProjModal({ ...projModal, data: { ...projModal.data, description: e.target.value } })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="p-stack">Stack (comma-separated)</label>
            <input
              id="p-stack"
              className="input"
              value={projModal.data.stackText}
              onChange={(e) =>
                setProjModal({ ...projModal, data: { ...projModal.data, stackText: e.target.value } })
              }
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.7rem' }}>
            <div className="field">
              <label htmlFor="p-repo">Repository URL (https://)</label>
              <input
                id="p-repo"
                className="input mono"
                value={projModal.data.repoUrl}
                onChange={(e) =>
                  setProjModal({ ...projModal, data: { ...projModal.data, repoUrl: e.target.value } })
                }
              />
            </div>
            <div className="field">
              <label htmlFor="p-demo">Demo / Video URL (optional)</label>
              <input
                id="p-demo"
                className="input mono"
                value={projModal.data.demoUrl}
                onChange={(e) =>
                  setProjModal({ ...projModal, data: { ...projModal.data, demoUrl: e.target.value } })
                }
              />
            </div>
          </div>
        </EditorModal>
      )}

      {noteModal && (
        <EditorModal
          title={noteModal.isNew ? 'Add git log note' : 'Edit git log note'}
          onClose={() => setNoteModal(null)}
          onSubmit={handleSaveNote}
        >
          <div className="field">
            <label htmlFor="n-title">What changed</label>
            <input
              id="n-title"
              className="input"
              value={noteModal.data.title}
              onChange={(e) =>
                setNoteModal({ ...noteModal, data: { ...noteModal.data, title: e.target.value } })
              }
              required
            />
          </div>
          <div className="field">
            <label htmlFor="n-date">Date (optional)</label>
            <input
              id="n-date"
              className="input mono"
              placeholder="e.g. Oct 2026"
              value={noteModal.data.date}
              onChange={(e) =>
                setNoteModal({ ...noteModal, data: { ...noteModal.data, date: e.target.value } })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="n-body">How you did it & what improved</label>
            <textarea
              id="n-body"
              className="textarea"
              rows={5}
              value={noteModal.data.body}
              onChange={(e) =>
                setNoteModal({ ...noteModal, data: { ...noteModal.data, body: e.target.value } })
              }
              required
            />
          </div>
        </EditorModal>
      )}

      {artEditorOpen && selected && (
        <ArticleEditor
          projectId={selected.id}
          isNew
          existingSlugs={getAllArticleSlugs(site)}
          onClose={() => setArtEditorOpen(false)}
          onSave={(payload) => {
            saveArticleDraft(payload);
            setArtEditorOpen(false);
            navigate(`/projects/${selected.id}/${payload.slug}`);
          }}
        />
      )}
    </div>
  );
}

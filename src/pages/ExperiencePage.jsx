import React, { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import Pane from '../components/Pane.jsx';
import EditorModal from '../components/editors/EditorModal.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { useArmedAction } from '../hooks/useArmedAction.js';

function emptyExperience() {
  return {
    id: `exp-${Date.now()}`,
    title: '',
    org: '',
    location: '',
    period: '',
    link: '',
    summary: '',
    highlightsText: '',
    tagsText: '',
  };
}

export default function ExperiencePage() {
  const { site, isUnlocked, mutateSite } = usePortfolio();
  const [editing, setEditing] = useState(null); // { isNew, data }
  const { isArmed, confirmOrArm } = useArmedAction();

  if (!site) return null;
  const entries = site.experience || [];

  const openNew = () => setEditing({ isNew: true, data: emptyExperience() });

  const openEdit = (item) =>
    setEditing({
      isNew: false,
      data: {
        id: item.id,
        title: item.title || '',
        org: item.org || '',
        location: item.location || '',
        period: item.period || '',
        link: item.link || '',
        summary: item.summary || '',
        highlightsText: (item.highlights || []).join('\n'),
        tagsText: (item.tags || []).join(', '),
      },
    });

  const handleSave = () => {
    const { data, isNew } = editing;
    const saved = {
      id: data.id,
      title: data.title.trim(),
      org: data.org.trim(),
      location: data.location.trim(),
      period: data.period.trim(),
      link: data.link.trim(),
      summary: data.summary.trim(),
      highlights: data.highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      tags: data.tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    mutateSite((draft) => {
      draft.experience = draft.experience || [];
      if (isNew) {
        draft.experience.unshift(saved);
      } else {
        const idx = draft.experience.findIndex((e) => e.id === saved.id);
        if (idx >= 0) draft.experience[idx] = saved;
      }
    });
    setEditing(null);
  };

  return (
    <div className="workspace-grid workspace-grid-single">
      <Pane
        path="experience"
        actions={
          isUnlocked && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={openNew}>
              <Plus size={13} />
              <span>Add</span>
            </button>
          )
        }
      >
        <div className="section-header">
          <h2>Experience & Open Source</h2>
        </div>

        <div className="entry-list">
          {entries.map((item) => (
            <article key={item.id} className="entry-card">
              <div className="entry-top">
                <div className="entry-title-wrap">
                  <h3>{item.title}</h3>
                  {item.org && (
                    item.link && /^https:\/\//i.test(item.link) ? (
                      <a href={item.link} target="_blank" rel="noopener noreferrer" className="entry-org" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                        <span>@ {item.org}</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="entry-org">@ {item.org}</span>
                    )
                  )}
                </div>
                <span className="entry-period">
                  {[item.period, item.location].filter(Boolean).join(' · ')}
                </span>
              </div>

              {item.summary && <p style={{ color: 'var(--text)', fontSize: '0.94rem' }}>{item.summary}</p>}

              {(item.highlights || []).length > 0 && (
                <ul className="entry-bullets">
                  {item.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.2rem' }}>
                <div className="chip-list">
                  {(item.tags || []).map((tag) => (
                    <span key={tag} className="chip">
                      {tag}
                    </span>
                  ))}
                </div>

                {isUnlocked && (
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button type="button" className="btn btn-sm" onClick={() => openEdit(item)}>
                      <Pencil size={12} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        confirmOrArm(`exp-${item.id}`, () =>
                          mutateSite((draft) => {
                            draft.experience = (draft.experience || []).filter((e) => e.id !== item.id);
                          })
                        )
                      }
                    >
                      <Trash2 size={12} />
                      <span>{isArmed(`exp-${item.id}`) ? 'Confirm' : 'Delete'}</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </Pane>

      {editing && (
        <EditorModal
          title={editing.isNew ? 'Add experience entry' : 'Edit experience entry'}
          wide
          onClose={() => setEditing(null)}
          onSubmit={handleSave}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem' }}>
            <div className="field">
              <label htmlFor="exp-title">Title / Role</label>
              <input id="exp-title" className="input" value={editing.data.title} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, title: e.target.value } })} required />
            </div>
            <div className="field">
              <label htmlFor="exp-org">Organization / Project</label>
              <input id="exp-org" className="input" value={editing.data.org} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, org: e.target.value } })} />
            </div>
            <div className="field">
              <label htmlFor="exp-period">Period</label>
              <input id="exp-period" className="input mono" value={editing.data.period} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, period: e.target.value } })} />
            </div>
            <div className="field">
              <label htmlFor="exp-loc">Location</label>
              <input id="exp-loc" className="input" value={editing.data.location} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, location: e.target.value } })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="exp-link">Link (optional, https://)</label>
            <input id="exp-link" className="input mono" value={editing.data.link} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, link: e.target.value } })} />
          </div>
          <div className="field">
            <label htmlFor="exp-summary">Summary</label>
            <textarea id="exp-summary" className="textarea" rows={2} value={editing.data.summary} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, summary: e.target.value } })} />
          </div>
          <div className="field">
            <label htmlFor="exp-bullets">Highlights (one per line)</label>
            <textarea id="exp-bullets" className="textarea" rows={4} value={editing.data.highlightsText} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, highlightsText: e.target.value } })} />
          </div>
          <div className="field">
            <label htmlFor="exp-tags">Tags (comma-separated)</label>
            <input id="exp-tags" className="input" value={editing.data.tagsText} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, tagsText: e.target.value } })} />
          </div>
        </EditorModal>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import Pane from '../components/Pane.jsx';
import EditorModal from '../components/editors/EditorModal.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { useArmedAction } from '../hooks/useArmedAction.js';

function emptyEdu() {
  return {
    id: `edu-${Date.now()}`,
    title: '',
    institution: '',
    location: '',
    period: '',
    details: '',
    credentialUrl: '',
    tagsText: '',
  };
}

export default function EducationPage() {
  const { site, isUnlocked, mutateSite } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const { isArmed, confirmOrArm } = useArmedAction();

  if (!site) return null;
  const entries = site.education || [];

  const openNew = () => setEditing({ isNew: true, data: emptyEdu() });

  const openEdit = (item) =>
    setEditing({
      isNew: false,
      data: {
        id: item.id,
        title: item.title || '',
        institution: item.institution || '',
        location: item.location || '',
        period: item.period || '',
        details: item.details || '',
        credentialUrl: item.credentialUrl || '',
        tagsText: (item.tags || []).join(', '),
      },
    });

  const handleSave = () => {
    const { data, isNew } = editing;
    const saved = {
      id: data.id,
      title: data.title.trim(),
      institution: data.institution.trim(),
      location: data.location.trim(),
      period: data.period.trim(),
      details: data.details.trim(),
      credentialUrl: data.credentialUrl.trim(),
      tags: data.tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    mutateSite((draft) => {
      draft.education = draft.education || [];
      if (isNew) {
        draft.education.push(saved);
      } else {
        const idx = draft.education.findIndex((e) => e.id === saved.id);
        if (idx >= 0) draft.education[idx] = saved;
      }
    });
    setEditing(null);
  };

  return (
    <div className="workspace-grid workspace-grid-single">
      <Pane
        path="education"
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
          <h2>Education & Courses</h2>
        </div>

        <div className="entry-list">
          {entries.map((item) => (
            <article key={item.id} className="entry-card">
              <div className="entry-top">
                <div className="entry-title-wrap">
                  <h3>{item.title}</h3>
                  {item.institution && <span className="entry-org">@ {item.institution}</span>}
                </div>
                <span className="entry-period">
                  {[item.period, item.location].filter(Boolean).join(' · ')}
                </span>
              </div>

              {item.details && <p style={{ color: 'var(--text-sub)', fontSize: '0.94rem' }}>{item.details}</p>}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div className="chip-list">
                  {(item.tags || []).map((tag) => (
                    <span key={tag} className="chip">
                      {tag}
                    </span>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {item.credentialUrl && /^https:\/\//i.test(item.credentialUrl) && (
                    <a
                      href={item.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                    >
                      <span>Credential</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                  {isUnlocked && (
                    <>
                      <button type="button" className="btn btn-sm" onClick={() => openEdit(item)}>
                        <Pencil size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          confirmOrArm(`edu-${item.id}`, () =>
                            mutateSite((draft) => {
                              draft.education = (draft.education || []).filter((e) => e.id !== item.id);
                            })
                          )
                        }
                      >
                        <Trash2 size={12} />
                        <span>{isArmed(`edu-${item.id}`) ? 'Confirm' : 'Delete'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </Pane>

      {editing && (
        <EditorModal
          title={editing.isNew ? 'Add education entry' : 'Edit education entry'}
          wide
          onClose={() => setEditing(null)}
          onSubmit={handleSave}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem' }}>
            <div className="field">
              <label htmlFor="edu-title">Degree / Course title</label>
              <input id="edu-title" className="input" value={editing.data.title} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, title: e.target.value } })} required />
            </div>
            <div className="field">
              <label htmlFor="edu-inst">University / Provider</label>
              <input id="edu-inst" className="input" value={editing.data.institution} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, institution: e.target.value } })} />
            </div>
            <div className="field">
              <label htmlFor="edu-period">Period</label>
              <input id="edu-period" className="input mono" value={editing.data.period} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, period: e.target.value } })} />
            </div>
            <div className="field">
              <label htmlFor="edu-loc">Location</label>
              <input id="edu-loc" className="input" value={editing.data.location} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, location: e.target.value } })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="edu-details">Details (GPA, summary)</label>
            <textarea id="edu-details" className="textarea" rows={3} value={editing.data.details} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, details: e.target.value } })} />
          </div>
          <div className="field">
            <label htmlFor="edu-cred">Credential URL (optional, https://)</label>
            <input id="edu-cred" className="input mono" value={editing.data.credentialUrl} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, credentialUrl: e.target.value } })} />
          </div>
          <div className="field">
            <label htmlFor="edu-tags">Coursework / topics (comma-separated)</label>
            <input id="edu-tags" className="input" value={editing.data.tagsText} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, tagsText: e.target.value } })} />
          </div>
        </EditorModal>
      )}
    </div>
  );
}

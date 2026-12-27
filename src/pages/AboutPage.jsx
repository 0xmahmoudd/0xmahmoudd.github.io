import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import Pane from '../components/Pane.jsx';
import MarkdownView from '../components/MarkdownView.jsx';
import EditorModal from '../components/editors/EditorModal.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { processProfilePhoto } from '../lib/imageUpload.js';
import { WORKSPACES } from '../lib/content.js';

export default function AboutPage() {
  const {
    site,
    profilePhotoSrc,
    isUnlocked,
    setCvModalOpen,
    mutateSite,
    setProfilePhotoDraft,
    deleteProfilePhotoDraft,
  } = usePortfolio();

  const [modal, setModal] = useState(null); // 'profile' | 'system' | 'skills' | 'names' | null
  const [formState, setFormState] = useState(null);
  const [photoError, setPhotoError] = useState('');

  if (!site) return null;
  const { profile, system = [], skills = [], sectionNames = {} } = site;

  const openProfileEditor = () => {
    setFormState({
      name: profile.name || '',
      role: profile.role || '',
      intro: profile.intro || '',
      about: profile.about || '',
      cvUrl: profile.cvUrl || '',
    });
    setModal('profile');
  };

  const openSystemEditor = () => {
    setFormState(system.map((r) => ({ ...r })));
    setModal('system');
  };

  const openSkillsEditor = () => {
    setFormState(
      skills.map((g) => ({
        group: g.group || '',
        itemsText: (g.items || []).join(', '),
      }))
    );
    setModal('skills');
  };

  const openNamesEditor = () => {
    const obj = {};
    for (const ws of WORKSPACES) {
      obj[ws] = sectionNames[ws] || ws;
    }
    setFormState(obj);
    setModal('names');
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    try {
      const processed = await processProfilePhoto(file);
      setProfilePhotoDraft(processed);
    } catch (err) {
      setPhotoError(err?.message || 'Could not process image.');
    }
  };

  return (
    <div className="workspace-grid workspace-grid-about">
      <Pane
        path="about.md"
        actions={
          isUnlocked && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={openProfileEditor}>
              <Pencil size={12} />
              <span>Edit</span>
            </button>
          )
        }
      >
        <div className="hero-header">
          {profilePhotoSrc && (
            <img className="avatar-img" src={profilePhotoSrc} alt={profile.name} />
          )}
          <div className="hero-meta">
            <h1>{profile.name}</h1>
            <span className="hero-role">{profile.role}</span>
          </div>
        </div>

        <p className="hero-intro">{profile.intro}</p>

        <div className="about-prose">
          <MarkdownView content={profile.about} />
        </div>

        <div className="action-row">
          <button type="button" className="btn btn-primary" onClick={() => setCvModalOpen(true)}>
            <FileText size={15} />
            <span>View CV</span>
          </button>
          <Link to="/projects" className="btn">
            <span>Browse projects</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {isUnlocked && (
          <div className="action-row" style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px dashed var(--border)' }}>
            <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={13} />
              <span>{profilePhotoSrc ? 'Change photo' : 'Upload photo'}</span>
              <input type="file" accept="image/*" hidden onChange={handlePhotoChange} />
            </label>
            {profilePhotoSrc && (
              <button type="button" className="btn btn-sm btn-danger" onClick={deleteProfilePhotoDraft}>
                <Trash2 size={13} />
                <span>Remove photo</span>
              </button>
            )}
            {photoError && <span className="subtle" style={{ color: 'var(--red)', fontSize: '0.8rem' }}>{photoError}</span>}
          </div>
        )}

        <hr className="divider" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <span className="mono muted" style={{ fontSize: '0.8rem' }}>~/stack</span>
          {isUnlocked && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={openSkillsEditor}>
              <Pencil size={12} />
              <span>Edit skills</span>
            </button>
          )}
        </div>

        <div className="skills-grid">
          {skills.map((group) => (
            <div key={group.group}>
              <div className="skill-group-title">{group.group}</div>
              <div className="chip-list">
                {(group.items || []).map((item) => (
                  <span key={item} className="chip">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Pane>

      <Pane
        path="system"
        actions={
          isUnlocked && (
            <div style={{ display: 'flex', gap: '0.25rem' }}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={openSystemEditor}>
                <Pencil size={12} />
                <span>Edit</span>
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={openNamesEditor}>
                <span>Sections</span>
              </button>
            </div>
          )
        }
      >
        <dl className="sys-dl">
          {system.map((row, idx) => (
            <React.Fragment key={`${row.key}-${idx}`}>
              <dt>{row.key}</dt>
              <dd>{row.value}</dd>
            </React.Fragment>
          ))}
        </dl>
      </Pane>

      {modal === 'profile' && formState && (
        <EditorModal
          title="Edit profile & about"
          wide
          onClose={() => setModal(null)}
          onSubmit={() => {
            mutateSite((draft) => {
              draft.profile.name = formState.name.trim();
              draft.profile.role = formState.role.trim();
              draft.profile.intro = formState.intro.trim();
              draft.profile.about = formState.about.trim();
              draft.profile.cvUrl = formState.cvUrl.trim();
            });
            setModal(null);
          }}
        >
          <div className="field">
            <label htmlFor="prof-name">Name</label>
            <input id="prof-name" className="input" value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="prof-role">Role</label>
            <input id="prof-role" className="input" value={formState.role} onChange={(e) => setFormState({ ...formState, role: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="prof-intro">Intro line</label>
            <textarea id="prof-intro" className="textarea" rows={2} value={formState.intro} onChange={(e) => setFormState({ ...formState, intro: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="prof-about">About (Markdown links supported)</label>
            <textarea id="prof-about" className="textarea" rows={6} value={formState.about} onChange={(e) => setFormState({ ...formState, about: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="prof-cv">CV Google Drive share link</label>
            <input id="prof-cv" className="input mono" value={formState.cvUrl} onChange={(e) => setFormState({ ...formState, cvUrl: e.target.value })} placeholder="https://drive.google.com/file/d/.../view" />
          </div>
        </EditorModal>
      )}

      {modal === 'system' && Array.isArray(formState) && (
        <EditorModal
          title="Edit system info"
          wide
          onClose={() => setModal(null)}
          onSubmit={() => {
            mutateSite((draft) => {
              draft.system = formState
                .map((r) => ({ key: r.key.trim(), value: r.value.trim() }))
                .filter((r) => r.key || r.value);
            });
            setModal(null);
          }}
        >
          {formState.map((row, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '140px 1fr auto', gap: '0.45rem', marginBottom: '0.5rem', alignItems: 'center' }}>
              <input
                className="input mono"
                placeholder="key"
                value={row.key}
                onChange={(e) => {
                  const next = [...formState];
                  next[idx] = { ...row, key: e.target.value };
                  setFormState(next);
                }}
              />
              <input
                className="input"
                placeholder="value"
                value={row.value}
                onChange={(e) => {
                  const next = [...formState];
                  next[idx] = { ...row, value: e.target.value };
                  setFormState(next);
                }}
              />
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-icon"
                aria-label="Remove row"
                onClick={() => setFormState(formState.filter((_, i) => i !== idx))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setFormState([...formState, { key: '', value: '' }])}
          >
            <Plus size={13} />
            <span>Add row</span>
          </button>
        </EditorModal>
      )}

      {modal === 'skills' && Array.isArray(formState) && (
        <EditorModal
          title="Edit skill groups"
          wide
          onClose={() => setModal(null)}
          onSubmit={() => {
            mutateSite((draft) => {
              draft.skills = formState
                .map((g) => ({
                  group: g.group.trim(),
                  items: g.itemsText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                }))
                .filter((g) => g.group);
            });
            setModal(null);
          }}
        >
          {formState.map((g, idx) => (
            <div key={idx} className="entry-card" style={{ marginBottom: '0.7rem' }}>
              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                <input
                  className="input mono"
                  placeholder="Group title"
                  value={g.group}
                  onChange={(e) => {
                    const next = [...formState];
                    next[idx] = { ...g, group: e.target.value };
                    setFormState(next);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-ghost btn-icon"
                  aria-label="Delete group"
                  onClick={() => setFormState(formState.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <input
                className="input"
                placeholder="Comma-separated items"
                value={g.itemsText}
                onChange={(e) => {
                  const next = [...formState];
                  next[idx] = { ...g, itemsText: e.target.value };
                  setFormState(next);
                }}
              />
            </div>
          ))}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setFormState([...formState, { group: '', itemsText: '' }])}
          >
            <Plus size={13} />
            <span>Add group</span>
          </button>
        </EditorModal>
      )}

      {modal === 'names' && formState && (
        <EditorModal
          title="Edit section names"
          onClose={() => setModal(null)}
          onSubmit={() => {
            mutateSite((draft) => {
              draft.sectionNames = { ...formState };
            });
            setModal(null);
          }}
        >
          {WORKSPACES.map((ws, i) => (
            <div key={ws} className="field">
              <label htmlFor={`sec-${ws}`}>Workspace {i + 1} ({ws})</label>
              <input
                id={`sec-${ws}`}
                className="input mono"
                value={formState[ws]}
                onChange={(e) => setFormState({ ...formState, [ws]: e.target.value })}
                required
              />
            </div>
          ))}
        </EditorModal>
      )}
    </div>
  );
}

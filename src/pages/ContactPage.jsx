import React, { useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import Pane from '../components/Pane.jsx';
import EditorModal from '../components/editors/EditorModal.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';

export default function ContactPage() {
  const { site, isUnlocked, setCvModalOpen, mutateSite } = usePortfolio();
  const [copiedId, setCopiedId] = useState(null);
  const [modal, setModal] = useState(null); // 'contacts' | 'cv' | null
  const [contactsDraft, setContactsDraft] = useState([]);
  const [cvDraft, setCvDraft] = useState('');

  if (!site) return null;
  const contacts = site.contacts || [];

  const handleCopy = async (id, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="workspace-grid workspace-grid-single">
      <Pane
        path="contact"
        actions={
          isUnlocked && (
            <div style={{ display: 'flex', gap: '0.3rem' }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setContactsDraft(contacts.map((c) => ({ ...c })));
                  setModal('contacts');
                }}
              >
                <Pencil size={12} />
                <span>Edit contacts</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setCvDraft(site?.profile?.cvUrl || '');
                  setModal('cv');
                }}
              >
                <span>Edit CV link</span>
              </button>
            </div>
          )
        }
      >
        <div className="section-header">
          <div>
            <h2>Get in touch</h2>
            <p className="muted" style={{ marginTop: '0.35rem', fontSize: '0.94rem' }}>
              The fastest way to reach me is email or LinkedIn.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setCvModalOpen(true)}>
            <FileText size={15} />
            <span>View CV</span>
          </button>
        </div>

        <div className="contact-grid">
          {contacts.map((c) => {
            const safeHref = c.href && /^(https?:|mailto:|tel:)/i.test(c.href) ? c.href : '';
            const isExternal = safeHref && /^https?:\/\//i.test(safeHref);
            return (
              <div key={c.id} className="contact-card">
                <div className="contact-card-head">
                  <span className="contact-label">{c.label}</span>
                  {c.copyable && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost btn-icon"
                      style={{ minHeight: '1.7rem', width: '1.7rem' }}
                      onClick={() => handleCopy(c.id, c.value)}
                      aria-label={`Copy ${c.label}`}
                    >
                      {copiedId === c.id ? <Check size={13} style={{ color: 'var(--green)' }} /> : <Copy size={13} />}
                    </button>
                  )}
                </div>
                {safeHref ? (
                  <a
                    href={safeHref}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    className="contact-value"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                  >
                    <span>{c.value}</span>
                    {isExternal && <ExternalLink size={12} />}
                  </a>
                ) : (
                  <span className="contact-value">{c.value}</span>
                )}
              </div>
            );
          })}
        </div>
      </Pane>

      {modal === 'contacts' && (
        <EditorModal
          title="Edit contact links"
          wide
          onClose={() => setModal(null)}
          onSubmit={() => {
            mutateSite((draft) => {
              draft.contacts = contactsDraft
                .map((c) => ({
                  id: c.id || `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  label: c.label.trim(),
                  value: c.value.trim(),
                  href: c.href.trim(),
                  copyable: Boolean(c.copyable),
                }))
                .filter((c) => c.label && c.value);
            });
            setModal(null);
          }}
        >
          {contactsDraft.map((c, idx) => (
            <div key={c.id || idx} className="entry-card" style={{ marginBottom: '0.65rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.45rem', alignItems: 'center' }}>
                <input
                  className="input mono"
                  placeholder="Label (e.g. Email)"
                  value={c.label}
                  onChange={(e) => {
                    const next = [...contactsDraft];
                    next[idx] = { ...c, label: e.target.value };
                    setContactsDraft(next);
                  }}
                />
                <input
                  className="input"
                  placeholder="Display value"
                  value={c.value}
                  onChange={(e) => {
                    const next = [...contactsDraft];
                    next[idx] = { ...c, value: e.target.value };
                    setContactsDraft(next);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-ghost btn-icon"
                  aria-label="Remove contact"
                  onClick={() => setContactsDraft(contactsDraft.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  className="input mono"
                  style={{ flex: 1, minWidth: '12rem' }}
                  placeholder="href (https://, mailto:, tel:, or blank)"
                  value={c.href}
                  onChange={(e) => {
                    const next = [...contactsDraft];
                    next[idx] = { ...c, href: e.target.value };
                    setContactsDraft(next);
                  }}
                />
                <label className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(c.copyable)}
                    onChange={(e) => {
                      const next = [...contactsDraft];
                      next[idx] = { ...c, copyable: e.target.checked };
                      setContactsDraft(next);
                    }}
                  />
                  <span>copy button</span>
                </label>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              setContactsDraft([
                ...contactsDraft,
                { id: `c-${Date.now()}`, label: '', value: '', href: '', copyable: false },
              ])
            }
          >
            <Plus size={13} />
            <span>Add contact</span>
          </button>
        </EditorModal>
      )}

      {modal === 'cv' && (
        <EditorModal
          title="Update CV Google Drive link"
          onClose={() => setModal(null)}
          onSubmit={() => {
            mutateSite((draft) => {
              draft.profile.cvUrl = cvDraft.trim();
            });
            setModal(null);
          }}
        >
          <div className="field">
            <label htmlFor="cv-drive-url">Google Drive share link</label>
            <input
              id="cv-drive-url"
              className="input mono"
              value={cvDraft}
              onChange={(e) => setCvDraft(e.target.value)}
              placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=drive_link"
              required
            />
            <span className="field-hint">
              When you upload a new version of the same file in Google Drive (Manage versions), the link stays the same and the site automatically displays the new PDF.
            </span>
          </div>
        </EditorModal>
      )}
    </div>
  );
}

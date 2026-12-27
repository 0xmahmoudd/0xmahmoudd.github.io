import React, { useEffect } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { getDriveCvLinks } from '../lib/drive.js';

export default function CvModal() {
  const { site, cvModalOpen, setCvModalOpen } = usePortfolio();

  useEffect(() => {
    if (!cvModalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setCvModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cvModalOpen, setCvModalOpen]);

  if (!cvModalOpen) return null;

  const { previewUrl, openUrl, downloadUrl } = getDriveCvLinks(site?.profile?.cvUrl);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="CV preview"
      onClick={() => setCvModalOpen(false)}
    >
      <div className="modal-panel modal-panel-full" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
            <FileText size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span className="mono" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              ~/cv.pdf
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
            {openUrl && (
              <a
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-primary"
              >
                <ExternalLink size={13} />
                <span>Open</span>
              </a>
            )}
            {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                <Download size={13} />
                <span>Download</span>
              </a>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-icon"
              onClick={() => setCvModalOpen(false)}
              aria-label="Close CV preview"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ padding: '0.45rem 1rem', fontSize: '0.79rem', background: 'var(--bg-surface)', color: 'var(--text-sub)' }}>
          Loaded directly from Google Drive. If the preview does not render on your browser, use <strong>Open</strong> or <strong>Download</strong> above.
        </div>

        <div className="cv-frame-wrap">
          {previewUrl ? (
            <iframe
              className="cv-iframe"
              src={previewUrl}
              title="CV Preview (Google Drive)"
              loading="lazy"
              allow="autoplay"
            />
          ) : (
            <div style={{ padding: '2rem', textAlign: 'center' }}>
              <p className="muted">No valid Google Drive CV link is configured yet.</p>
              {openUrl && (
                <a href={openUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ marginTop: '0.85rem' }}>
                  <ExternalLink size={14} />
                  <span>Open link</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

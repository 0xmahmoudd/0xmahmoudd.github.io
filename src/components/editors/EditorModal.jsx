import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function EditorModal({ title, wide = false, full = false, onClose, onSubmit, submitLabel = 'Apply', children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const panelClass = full
    ? 'modal-panel modal-panel-full'
    : wide
      ? 'modal-panel modal-panel-wide'
      : 'modal-panel';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={panelClass} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="mono" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            {title}
          </span>
          <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
        >
          <div className="modal-body">{children}</div>
          <div className="modal-foot">
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-sm btn-primary">
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

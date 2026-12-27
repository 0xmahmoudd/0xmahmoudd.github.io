import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext.jsx';

export default function EditToolbar() {
  const {
    isUnlocked,
    dirtyCount,
    saving,
    syncError,
    clearSyncError,
    deployStatus,
    dismissDeployStatus,
    saveAllToGitHub,
    discardDraft,
    reloadLatestFromGitHub,
    lockEditMode,
    forgetThisDevice,
    openEditAuth,
  } = usePortfolio();

  const shouldRender = isUnlocked || dirtyCount > 0 || syncError || deployStatus;
  if (!shouldRender) return null;

  return (
    <div className="edit-toolbar">
      <div className="edit-toolbar-inner">
        <div className="edit-toolbar-group">
          {isUnlocked ? (
            <span className="chip chip-green">edit mode</span>
          ) : dirtyCount > 0 ? (
            <span className="chip chip-yellow">unsaved local draft</span>
          ) : null}

          {dirtyCount > 0 && (
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-sub)' }}>
              {dirtyCount} pending {dirtyCount === 1 ? 'change' : 'changes'}
            </span>
          )}
        </div>

        <div className="edit-toolbar-group">
          {dirtyCount > 0 && (
            <>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={saving}
                onClick={() => saveAllToGitHub()}
              >
                {saving ? <Loader2 size={13} /> : <Save size={13} />}
                <span>{saving ? 'Saving…' : 'Save (1 commit)'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={saving}
                onClick={discardDraft}
              >
                <RotateCcw size={13} />
                <span>Discard</span>
              </button>
            </>
          )}

          {isUnlocked ? (
            <>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={lockEditMode}
                title="Lock edit mode (clears decrypted token from memory)"
              >
                <Lock size={13} />
                <span>Lock</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={forgetThisDevice}
                title="Delete encrypted token from this browser"
                style={{ color: 'var(--red)' }}
              >
                <Trash2 size={13} />
                <span className="hide-mobile">Forget device</span>
              </button>
            </>
          ) : (
            dirtyCount > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => openEditAuth('auto')}
              >
                <span>Unlock to save</span>
              </button>
            )
          )}
        </div>
      </div>

      {syncError && (
        <div style={{ maxWidth: 'var(--max-w)', margin: '0 auto', padding: '0 0.9rem 0.55rem' }}>
          <div className="alert alert-error" role="alert" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <AlertCircle size={15} style={{ color: 'var(--red)', flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: '14rem' }}>{syncError.message}</span>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              {(syncError.code === 'TOKEN_INVALID' || syncError.code === 'TOKEN_FORBIDDEN') && (
                <button type="button" className="btn btn-sm" onClick={() => openEditAuth('replace')}>
                  Replace token
                </button>
              )}
              {syncError.code === 'CONFLICT' && (
                <button type="button" className="btn btn-sm" onClick={reloadLatestFromGitHub}>
                  <RefreshCw size={13} />
                  <span>Reload latest</span>
                </button>
              )}
              <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={clearSyncError} aria-label="Dismiss error">
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {deployStatus && (
        <div style={{ maxWidth: 'var(--max-w)', margin: '0 auto', padding: '0 0.9rem 0.55rem' }}>
          <div
            className={`alert ${
              deployStatus.state === 'success'
                ? 'alert-success'
                : deployStatus.state === 'failure'
                  ? 'alert-error'
                  : 'alert-info'
            }`}
            style={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            {deployStatus.state === 'success' ? (
              <CheckCircle2 size={15} style={{ color: 'var(--green)', flexShrink: 0 }} />
            ) : deployStatus.state === 'failure' ? (
              <AlertCircle size={15} style={{ color: 'var(--red)', flexShrink: 0 }} />
            ) : (
              <Loader2 size={15} style={{ color: 'var(--blue)', flexShrink: 0 }} />
            )}
            <span style={{ flex: 1, minWidth: '12rem' }}>
              <strong>{deployStatus.label}</strong>
              {deployStatus.state !== 'success' && deployStatus.state !== 'failure'
                ? ' Changes go live after GitHub Actions finishes.'
                : ''}
            </span>
            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              {(deployStatus.url || deployStatus.commitUrl) && (
                <a
                  href={deployStatus.url || deployStatus.commitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  <span>View</span>
                  <ExternalLink size={12} />
                </a>
              )}
              <button type="button" className="btn btn-sm btn-ghost btn-icon" onClick={dismissDeployStatus} aria-label="Dismiss status">
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

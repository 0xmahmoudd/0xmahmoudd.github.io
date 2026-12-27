import React, { useEffect, useState } from 'react';
import { AlertCircle, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { MIN_PASSPHRASE_LENGTH, validatePassphrase } from '../lib/crypto.js';

export default function EditAuthModal() {
  const {
    hasVault,
    repoConfig,
    authModalOpen,
    authModalMode,
    setAuthModalOpen,
    setupVaultAndUnlock,
    unlockWithPassphrase,
    forgetThisDevice,
  } = usePortfolio();

  const [mode, setMode] = useState('unlock'); // 'unlock' | 'setup'
  const [token, setToken] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authModalOpen) return;
    setError('');
    setToken('');
    setPassphrase('');
    setConfirmPassphrase('');
    if (authModalMode === 'setup' || authModalMode === 'replace' || !hasVault) {
      setMode('setup');
    } else {
      setMode('unlock');
    }
  }, [authModalOpen, authModalMode, hasVault]);

  useEffect(() => {
    if (!authModalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'setup') {
      if (!token.trim()) {
        setError('Paste your fine-grained GitHub personal access token.');
        return;
      }
      const passErr = validatePassphrase(passphrase);
      if (passErr) {
        setError(passErr);
        return;
      }
      if (passphrase !== confirmPassphrase) {
        setError('Passphrases do not match.');
        return;
      }

      setSubmitting(true);
      try {
        await setupVaultAndUnlock({ token, passphrase });
      } catch (err) {
        setError(err?.message || 'Could not verify token or save encrypted vault.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!passphrase) {
      setError('Enter your passphrase to unlock this device.');
      return;
    }

    setSubmitting(true);
    try {
      await unlockWithPassphrase(passphrase);
    } catch (err) {
      setError(err?.message || 'Could not unlock edit mode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Edit mode authentication"
      onClick={() => setAuthModalOpen(false)}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <KeyRound size={16} style={{ color: 'var(--accent)' }} />
            <span className="mono" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
              {mode === 'setup'
                ? authModalMode === 'replace'
                  ? 'Replace GitHub Token'
                  : 'Set Up Edit Mode'
                : 'Unlock Edit Mode'}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-icon"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
              <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: '0.15rem', color: 'var(--blue)' }} />
              <span>
                Your token stays strictly in this browser, encrypted with Web Crypto (PBKDF2-SHA256 + AES-GCM).
                Only <strong>{repoConfig.owner}/{repoConfig.name}</strong> with <strong>Contents: Read and write</strong> is needed.
              </span>
            </div>

            {mode === 'setup' ? (
              <>
                <div className="field">
                  <label htmlFor="pat-input">Fine-grained GitHub PAT</label>
                  <input
                    id="pat-input"
                    className="input mono"
                    type="password"
                    autoComplete="off"
                    placeholder="github_pat_..."
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="pass-input">
                    Device passphrase (min {MIN_PASSPHRASE_LENGTH} characters)
                  </label>
                  <input
                    id="pass-input"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    placeholder="A long passphrase only you know"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    required
                  />
                  <span className="field-hint">
                    Do not use a short PIN. If browser storage is ever copied, a strong passphrase protects the encrypted token.
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="pass-confirm-input">Confirm passphrase</label>
                  <input
                    id="pass-confirm-input"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat passphrase"
                    value={confirmPassphrase}
                    onChange={(e) => setConfirmPassphrase(e.target.value)}
                    required
                  />
                </div>
              </>
            ) : (
              <div className="field">
                <label htmlFor="unlock-pass-input">Device passphrase</label>
                <input
                  id="unlock-pass-input"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your passphrase"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  autoFocus
                  required
                />
                <span className="field-hint">
                  The decrypted token stays only in memory while this tab is unlocked.
                </span>
              </div>
            )}

            {error && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '0.15rem', color: 'var(--red)' }} />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="modal-foot" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {hasVault && mode === 'unlock' && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setMode('setup')}>
                  Replace token
                </button>
              )}
              {hasVault && (
                <button type="button" className="btn btn-sm btn-danger" onClick={forgetThisDevice}>
                  <Trash2 size={13} />
                  <span>Forget device</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button type="button" className="btn btn-sm" onClick={() => setAuthModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-primary" disabled={submitting}>
                {submitting ? 'Verifying…' : mode === 'setup' ? 'Encrypt & Unlock' : 'Unlock'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

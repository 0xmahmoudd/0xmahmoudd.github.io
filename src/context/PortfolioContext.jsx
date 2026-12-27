import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cloneSite, fetchStaticArticle, fetchStaticSite } from '../lib/content.js';
import { clearVault, decryptToken, encryptToken, loadVault, saveVault } from '../lib/crypto.js';
import { clearDraft, countDraftChanges, createEmptyDraft, loadDraft, saveDraft } from '../lib/drafts.js';
import { commitAllChanges, fetchDeployStatus, GitHubApiError, loadRemoteState, verifyTokenAccess } from '../lib/github.js';

const PortfolioContext = createContext(null);

export function PortfolioProvider({ children }) {
  const [baseSite, setBaseSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Encrypted PAT vault metadata (presence only; token stays strictly in memory)
  const [hasVault, setHasVault] = useState(() => Boolean(loadVault()));
  const tokenRef = useRef('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [baseCommitSha, setBaseCommitSha] = useState(null);
  const [remoteArticles, setRemoteArticles] = useState({});
  const [staticArticles, setStaticArticles] = useState({});

  // Unsaved draft persisted in browser localStorage
  const [draft, setDraft] = useState(() => loadDraft());

  // Sync / deploy status
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState(null); // { code, message }
  const [deployStatus, setDeployStatus] = useState(null); // { commitSha, commitUrl, state, label, url }
  const pollTimerRef = useRef(null);

  // Active modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('auto'); // 'auto' | 'setup' | 'replace'
  const [cvModalOpen, setCvModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Load initial static site.json
  useEffect(() => {
    let active = true;
    fetchStaticSite()
      .then((data) => {
        if (!active) return;
        setBaseSite(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Failed to load site data.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup deploy poll timer & clear in-memory token on unload
  useEffect(() => {
    const clearSecrets = () => {
      tokenRef.current = '';
    };
    window.addEventListener('beforeunload', clearSecrets);
    return () => {
      window.removeEventListener('beforeunload', clearSecrets);
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      tokenRef.current = '';
    };
  }, []);

  // Persist draft whenever it changes
  useEffect(() => {
    if (draft && countDraftChanges(draft) > 0) {
      saveDraft(draft);
    } else if (!draft) {
      clearDraft();
    }
  }, [draft]);

  const site = useMemo(() => {
    if (draft?.site) return draft.site;
    return baseSite;
  }, [draft, baseSite]);

  const repoConfig = useMemo(() => {
    return (
      site?.repo ||
      baseSite?.repo || {
        owner: '0xmahmoudd',
        name: '0xmahmoudd.github.io',
        branch: 'main',
      }
    );
  }, [site, baseSite]);

  const dirtyCount = useMemo(() => countDraftChanges(draft), [draft]);

  const syncFromRemote = useCallback(async (token, cfg) => {
    const state = await loadRemoteState({
      owner: cfg.owner,
      repo: cfg.name,
      branch: cfg.branch,
      token,
    });
    setBaseCommitSha(state.baseCommitSha);
    setBaseSite(state.site);
    setRemoteArticles(state.articles);
    setSyncError(null);
    return state;
  }, []);

  const setupVaultAndUnlock = useCallback(
    async ({ token, passphrase }) => {
      const cfg = repoConfig;
      // Verify token works against the repo first
      await verifyTokenAccess({
        owner: cfg.owner,
        repo: cfg.name,
        branch: cfg.branch,
        token: token.trim(),
      });

      const vault = await encryptToken(token.trim(), passphrase);
      saveVault(vault);
      setHasVault(true);

      tokenRef.current = token.trim();
      setIsUnlocked(true);

      await syncFromRemote(tokenRef.current, cfg);
      setAuthModalOpen(false);
    },
    [repoConfig, syncFromRemote]
  );

  const unlockWithPassphrase = useCallback(
    async (passphrase) => {
      const vault = loadVault();
      if (!vault) {
        throw new Error('No saved token found on this device. Add your GitHub token first.');
      }
      const token = await decryptToken(vault, passphrase);
      const cfg = repoConfig;

      await verifyTokenAccess({
        owner: cfg.owner,
        repo: cfg.name,
        branch: cfg.branch,
        token,
      });

      tokenRef.current = token;
      setIsUnlocked(true);

      await syncFromRemote(token, cfg);
      setAuthModalOpen(false);
    },
    [repoConfig, syncFromRemote]
  );

  const lockEditMode = useCallback(() => {
    tokenRef.current = '';
    setIsUnlocked(false);
    setAuthModalOpen(false);
  }, []);

  const forgetThisDevice = useCallback(() => {
    tokenRef.current = '';
    clearVault();
    setHasVault(false);
    setIsUnlocked(false);
    setAuthModalOpen(false);
  }, []);

  const openEditAuth = useCallback((mode = 'auto') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  // Draft mutation helpers
  const mutateSite = useCallback(
    (updater) => {
      setDraft((prev) => {
        const currentSite = prev?.site ? cloneSite(prev.site) : cloneSite(baseSite);
        if (!currentSite) return prev;
        updater(currentSite);
        return {
          ...(prev || createEmptyDraft(baseCommitSha)),
          baseCommitSha: prev?.baseCommitSha || baseCommitSha,
          site: currentSite,
          siteChanged: true,
          updatedAt: Date.now(),
        };
      });
    },
    [baseSite, baseCommitSha]
  );

  const saveArticleDraft = useCallback(
    ({ projectId, slug, meta, content, isNew, previousSlug }) => {
      setDraft((prev) => {
        const currentSite = prev?.site ? cloneSite(prev.site) : cloneSite(baseSite);
        if (!currentSite) return prev;

        const project = currentSite.projects.find((p) => p.id === projectId);
        if (!project) return prev;

        project.articles = project.articles || [];
        if (isNew) {
          project.articles.unshift({ ...meta, slug });
        } else {
          const targetSlug = previousSlug || slug;
          const idx = project.articles.findIndex((a) => a.slug === targetSlug);
          if (idx >= 0) {
            project.articles[idx] = { ...project.articles[idx], ...meta, slug };
          } else {
            project.articles.unshift({ ...meta, slug });
          }
        }

        const nextArticles = { ...(prev?.articles || {}), [slug]: content };
        const nextDeleted = new Set(prev?.deletedArticles || []);
        nextDeleted.delete(slug);

        if (previousSlug && previousSlug !== slug) {
          delete nextArticles[previousSlug];
          nextDeleted.add(previousSlug);
        }

        return {
          ...(prev || createEmptyDraft(baseCommitSha)),
          baseCommitSha: prev?.baseCommitSha || baseCommitSha,
          site: currentSite,
          siteChanged: true,
          articles: nextArticles,
          deletedArticles: Array.from(nextDeleted),
          updatedAt: Date.now(),
        };
      });
    },
    [baseSite, baseCommitSha]
  );

  const deleteArticleDraft = useCallback(
    (projectId, slug) => {
      setDraft((prev) => {
        const currentSite = prev?.site ? cloneSite(prev.site) : cloneSite(baseSite);
        if (!currentSite) return prev;

        const project = currentSite.projects.find((p) => p.id === projectId);
        if (project) {
          project.articles = (project.articles || []).filter((a) => a.slug !== slug);
        }

        const nextArticles = { ...(prev?.articles || {}) };
        delete nextArticles[slug];
        const nextDeleted = new Set(prev?.deletedArticles || []);
        nextDeleted.add(slug);

        return {
          ...(prev || createEmptyDraft(baseCommitSha)),
          baseCommitSha: prev?.baseCommitSha || baseCommitSha,
          site: currentSite,
          siteChanged: true,
          articles: nextArticles,
          deletedArticles: Array.from(nextDeleted),
          updatedAt: Date.now(),
        };
      });
    },
    [baseSite, baseCommitSha]
  );

  const setProfilePhotoDraft = useCallback(
    (photoData) => {
      setDraft((prev) => {
        const currentSite = prev?.site ? cloneSite(prev.site) : cloneSite(baseSite);
        if (!currentSite) return prev;
        currentSite.profile.photo = photoData.publicPath;
        return {
          ...(prev || createEmptyDraft(baseCommitSha)),
          baseCommitSha: prev?.baseCommitSha || baseCommitSha,
          site: currentSite,
          siteChanged: true,
          photoUpload: photoData,
          photoDeleted: false,
          updatedAt: Date.now(),
        };
      });
    },
    [baseSite, baseCommitSha]
  );

  const deleteProfilePhotoDraft = useCallback(() => {
    setDraft((prev) => {
      const currentSite = prev?.site ? cloneSite(prev.site) : cloneSite(baseSite);
      if (!currentSite) return prev;
      const oldPhoto = baseSite?.profile?.photo || '';
      currentSite.profile.photo = '';
      return {
        ...(prev || createEmptyDraft(baseCommitSha)),
        baseCommitSha: prev?.baseCommitSha || baseCommitSha,
        site: currentSite,
        siteChanged: true,
        photoUpload: null,
        photoDeleted: Boolean(oldPhoto && oldPhoto.startsWith('/content/')),
        previousPhotoPath: oldPhoto && oldPhoto.startsWith('/content/') ? `public${oldPhoto}` : null,
        updatedAt: Date.now(),
      };
    });
  }, [baseSite, baseCommitSha]);

  const discardDraft = useCallback(() => {
    clearDraft();
    setDraft(null);
    setSyncError(null);
  }, []);

  const reloadLatestFromGitHub = useCallback(async () => {
    if (!tokenRef.current) {
      openEditAuth('auto');
      return;
    }
    setSyncError(null);
    await syncFromRemote(tokenRef.current, repoConfig);
    clearDraft();
    setDraft(null);
  }, [openEditAuth, repoConfig, syncFromRemote]);

  const startDeployPolling = useCallback((cfg, commitSha, commitUrl) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    setDeployStatus({
      commitSha,
      commitUrl,
      state: 'queued',
      label: 'Commit pushed. Waiting for GitHub Actions…',
      url: commitUrl,
    });

    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const status = await fetchDeployStatus({
          owner: cfg.owner,
          repo: cfg.name,
          commitSha,
          token: tokenRef.current || undefined,
        });
        setDeployStatus({ commitSha, commitUrl, ...status });
        if (status.state === 'success' || status.state === 'failure' || attempts >= 36) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
      } catch {
        if (attempts >= 12) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
      }
    };

    setTimeout(poll, 3000);
    pollTimerRef.current = setInterval(poll, 8000);
  }, []);

  const saveAllToGitHub = useCallback(
    async (commitMessage = 'chore(content): update portfolio') => {
      if (!tokenRef.current || !isUnlocked) {
        setSyncError({
          code: 'NO_TOKEN',
          message: 'Unlock edit mode with your passphrase before saving to GitHub.',
        });
        openEditAuth('auto');
        return false;
      }

      if (!draft || countDraftChanges(draft) === 0) return true;

      const effectiveBaseSha = draft.baseCommitSha || baseCommitSha;
      if (!effectiveBaseSha) {
        setSyncError({
          code: 'NO_BASE_SHA',
          message: 'Missing base commit reference. Reload from GitHub and try again.',
        });
        return false;
      }

      const filesToWrite = [];
      const filesToDelete = [];

      if (draft.siteChanged && draft.site) {
        filesToWrite.push({
          path: 'public/content/site.json',
          content: `${JSON.stringify(draft.site, null, 2)}\n`,
          encoding: 'utf-8',
        });
      }

      for (const [slug, markdown] of Object.entries(draft.articles || {})) {
        filesToWrite.push({
          path: `public/content/articles/${slug}.md`,
          content: markdown,
          encoding: 'utf-8',
        });
      }

      for (const deletedSlug of draft.deletedArticles || []) {
        filesToDelete.push(`public/content/articles/${deletedSlug}.md`);
      }

      if (draft.photoUpload) {
        filesToWrite.push({
          path: draft.photoUpload.path,
          content: draft.photoUpload.base64,
          encoding: 'base64',
        });
      } else if (draft.photoDeleted && draft.previousPhotoPath) {
        filesToDelete.push(draft.previousPhotoPath);
      }

      setSaving(true);
      setSyncError(null);

      try {
        const result = await commitAllChanges({
          owner: repoConfig.owner,
          repo: repoConfig.name,
          branch: repoConfig.branch,
          token: tokenRef.current,
          baseCommitSha: effectiveBaseSha,
          filesToWrite,
          filesToDelete,
          message: commitMessage,
        });

        // Promote draft state to committed base state
        setBaseCommitSha(result.commitSha);
        if (draft.site) setBaseSite(draft.site);
        if (draft.articles && Object.keys(draft.articles).length > 0) {
          setRemoteArticles((prev) => ({ ...prev, ...draft.articles }));
        }
        clearDraft();
        setDraft(null);
        setSaving(false);

        startDeployPolling(repoConfig, result.commitSha, result.commitUrl);
        return true;
      } catch (err) {
        setSaving(false);
        if (err instanceof GitHubApiError) {
          setSyncError({ code: err.code, message: err.message });
        } else {
          setSyncError({
            code: 'API_ERROR',
            message: err?.message || 'Failed to save changes to GitHub.',
          });
        }
        return false;
      }
    },
    [draft, isUnlocked, baseCommitSha, repoConfig, openEditAuth, startDeployPolling]
  );

  // Resolve article content (draft > remote API > static file)
  const getArticleContent = useCallback(
    async (slug) => {
      if (draft?.articles && Object.prototype.hasOwnProperty.call(draft.articles, slug)) {
        return draft.articles[slug];
      }
      if (Object.prototype.hasOwnProperty.call(remoteArticles, slug)) {
        return remoteArticles[slug];
      }
      if (Object.prototype.hasOwnProperty.call(staticArticles, slug)) {
        return staticArticles[slug];
      }
      const loaded = await fetchStaticArticle(slug);
      if (loaded !== null) {
        setStaticArticles((prev) => ({ ...prev, [slug]: loaded }));
      }
      return loaded;
    },
    [draft, remoteArticles, staticArticles]
  );

  // Resolve profile photo src (unsaved preview > committed path)
  const profilePhotoSrc = useMemo(() => {
    if (draft?.photoUpload?.previewUrl) return draft.photoUpload.previewUrl;
    return site?.profile?.photo || '';
  }, [draft, site]);

  const value = {
    site,
    baseSite,
    loading,
    loadError,
    repoConfig,
    profilePhotoSrc,
    hasVault,
    isUnlocked,
    dirtyCount,
    draft,
    saving,
    syncError,
    clearSyncError: () => setSyncError(null),
    deployStatus,
    dismissDeployStatus: () => setDeployStatus(null),
    authModalOpen,
    authModalMode,
    setAuthModalOpen,
    openEditAuth,
    cvModalOpen,
    setCvModalOpen,
    searchOpen,
    setSearchOpen,
    setupVaultAndUnlock,
    unlockWithPassphrase,
    lockEditMode,
    forgetThisDevice,
    mutateSite,
    saveArticleDraft,
    deleteArticleDraft,
    setProfilePhotoDraft,
    deleteProfilePhotoDraft,
    discardDraft,
    reloadLatestFromGitHub,
    saveAllToGitHub,
    getArticleContent,
  };

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) {
    throw new Error('usePortfolio must be used inside PortfolioProvider');
  }
  return ctx;
}

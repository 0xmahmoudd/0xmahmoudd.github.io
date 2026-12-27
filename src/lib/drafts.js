export const DRAFT_STORAGE_KEY = 'portfolio_unsaved_draft_v1';

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Storage quota exceeded — caller can still save directly to GitHub
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function countDraftChanges(draft) {
  if (!draft) return 0;
  let count = 0;
  if (draft.siteChanged) count += 1;
  count += Object.keys(draft.articles || {}).length;
  count += (draft.deletedArticles || []).length;
  if (draft.photoUpload) count += 1;
  if (draft.photoDeleted) count += 1;
  return count;
}

export function createEmptyDraft(baseCommitSha = null) {
  return {
    baseCommitSha,
    site: null,
    siteChanged: false,
    articles: {}, // { [slug]: markdownString }
    deletedArticles: [], // string[]
    photoUpload: null, // { path: 'public/content/avatar.jpg', base64: '...', previewUrl: 'data:image/jpeg;base64,...' }
    photoDeleted: false,
    previousPhotoPath: null,
    updatedAt: Date.now(),
  };
}

/**
 * Parse a Google Drive share link (or bare file ID) into preview/open/download URLs.
 */
export function extractDriveFileId(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;

  // Match /file/d/<ID>
  const fileMatch = raw.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) return fileMatch[1];

  // Match ?id=<ID> or &id=<ID>
  const idMatch = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch) return idMatch[1];

  // Allow bare Drive file ID
  if (/^[a-zA-Z0-9_-]{15,80}$/.test(raw)) return raw;

  return null;
}

export function getDriveCvLinks(url) {
  const fileId = extractDriveFileId(url);
  if (!fileId) {
    const safeUrl = /^https:\/\//i.test(String(url || '').trim()) ? String(url).trim() : '';
    return {
      fileId: null,
      previewUrl: '',
      openUrl: safeUrl,
      downloadUrl: safeUrl,
    };
  }
  return {
    fileId,
    previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    openUrl: `https://drive.google.com/file/d/${fileId}/view`,
    downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
  };
}

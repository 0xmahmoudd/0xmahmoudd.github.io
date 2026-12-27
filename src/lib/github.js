const API_BASE = 'https://api.github.com';

export class GitHubApiError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'GitHubApiError';
    this.code = code;
    this.status = status;
  }
}

function decodeBase64Utf8(base64Str) {
  const clean = String(base64Str || '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function classifyGitHubError(status, message = '', context = '') {
  if (status === 401) {
    return new GitHubApiError(
      'TOKEN_INVALID',
      'Your GitHub token is expired, revoked, or invalid. Replace your token to save — your unsaved draft is safe in this browser.',
      401
    );
  }
  if (status === 403) {
    return new GitHubApiError(
      'TOKEN_FORBIDDEN',
      'GitHub rejected access. Make sure your fine-grained token has "Contents: Read and write" permission for this repository and has not expired.',
      403
    );
  }
  if (status === 409 || (status === 422 && context === 'ref_update')) {
    return new GitHubApiError(
      'CONFLICT',
      'Newer changes exist on GitHub (likely saved from another device). Reload the latest version before saving so nothing is overwritten.',
      status
    );
  }
  if (status === 404) {
    return new GitHubApiError(
      'NOT_FOUND',
      message || 'Requested repository resource was not found.',
      404
    );
  }
  return new GitHubApiError(
    'API_ERROR',
    message || `GitHub API request failed (${status}).`,
    status
  );
}

async function githubFetch(path, { token, method = 'GET', body, context = '', fetchImpl = globalThis.fetch } = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetchImpl(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let errMsg = '';
    try {
      const json = await res.json();
      errMsg = json?.message || '';
    } catch {
      errMsg = res.statusText;
    }
    throw classifyGitHubError(res.status, errMsg, context);
  }

  if (res.status === 204) return null;
  return res.json();
}

export async function verifyTokenAccess({ owner, repo, branch, token, fetchImpl }) {
  if (!String(token || '').trim()) {
    throw new GitHubApiError('NO_TOKEN', 'A GitHub personal access token is required.');
  }

  const repoInfo = await githubFetch(`/repos/${owner}/${repo}`, { token, fetchImpl });
  if (repoInfo?.permissions && repoInfo.permissions.push === false) {
    throw new GitHubApiError(
      'TOKEN_FORBIDDEN',
      'This token only has read access. Enable "Contents: Read and write" on this repository.',
      403
    );
  }

  const ref = await githubFetch(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`, {
    token,
    fetchImpl,
  });

  return {
    headSha: ref.object.sha,
    defaultBranch: repoInfo.default_branch || branch,
  };
}

export async function fetchRepoTextFile({ owner, repo, path, ref, token, fetchImpl }) {
  const safePath = path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const res = await githubFetch(
    `/repos/${owner}/${repo}/contents/${safePath}?ref=${encodeURIComponent(ref)}`,
    { token, fetchImpl }
  );
  if (!res || typeof res.content !== 'string') {
    throw new GitHubApiError('API_ERROR', `Could not read ${path} from GitHub.`);
  }
  return decodeBase64Utf8(res.content);
}

export async function loadRemoteState({ owner, repo, branch, token, fetchImpl }) {
  const ref = await githubFetch(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`, {
    token,
    fetchImpl,
  });
  const baseCommitSha = ref.object.sha;

  const siteRaw = await fetchRepoTextFile({
    owner,
    repo,
    path: 'public/content/site.json',
    ref: baseCommitSha,
    token,
    fetchImpl,
  });
  const site = JSON.parse(siteRaw);

  const slugs = new Set();
  for (const project of site.projects || []) {
    for (const article of project.articles || []) {
      if (article?.slug) slugs.add(article.slug);
    }
  }

  const articles = {};
  await Promise.all(
    Array.from(slugs).map(async (slug) => {
      try {
        articles[slug] = await fetchRepoTextFile({
          owner,
          repo,
          path: `public/content/articles/${slug}.md`,
          ref: baseCommitSha,
          token,
          fetchImpl,
        });
      } catch (err) {
        if (err instanceof GitHubApiError && err.code === 'NOT_FOUND') {
          articles[slug] = '';
        } else {
          throw err;
        }
      }
    })
  );

  return {
    baseCommitSha,
    site,
    articles,
  };
}

/**
 * Commit all modified/added/deleted files in ONE atomic commit via GitHub Git Data API.
 * Never overwrites if remote HEAD moved since baseCommitSha.
 *
 * filesToWrite: Array<{ path: string, content: string, encoding?: 'utf-8' | 'base64' }>
 * filesToDelete: Array<string>
 */
export async function commitAllChanges({
  owner,
  repo,
  branch,
  token,
  baseCommitSha,
  filesToWrite = [],
  filesToDelete = [],
  message = 'chore(content): update portfolio',
  fetchImpl,
}) {
  if (!String(token || '').trim()) {
    throw new GitHubApiError(
      'NO_TOKEN',
      'Cannot save without your GitHub personal access token. Unlock edit mode first.'
    );
  }
  if (!baseCommitSha) {
    throw new GitHubApiError(
      'NO_BASE_SHA',
      'Missing base commit reference. Reload the latest content from GitHub before saving.'
    );
  }

  // 1. Conflict check: abort if another device pushed newer commits
  const currentRef = await githubFetch(
    `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
    { token, fetchImpl }
  );
  const currentHeadSha = currentRef.object.sha;
  if (currentHeadSha !== baseCommitSha) {
    throw new GitHubApiError(
      'CONFLICT',
      'Newer changes were pushed to the repository from another device. Reload the latest version before saving so nothing is overwritten.',
      409
    );
  }

  // 2. Get base commit's tree SHA
  const baseCommit = await githubFetch(`/repos/${owner}/${repo}/git/commits/${baseCommitSha}`, {
    token,
    fetchImpl,
  });
  const baseTreeSha = baseCommit.tree.sha;

  // 3. Create blobs for all written files
  const writtenEntries = await Promise.all(
    filesToWrite.map(async (file) => {
      const blob = await githubFetch(`/repos/${owner}/${repo}/git/blobs`, {
        token,
        method: 'POST',
        body: {
          content: file.content,
          encoding: file.encoding || 'utf-8',
        },
        fetchImpl,
      });
      return {
        path: file.path,
        mode: '100644',
        type: 'blob',
        sha: blob.sha,
      };
    })
  );

  // 4. Mark deleted files with sha: null
  const deleteEntries = filesToDelete.map((filePath) => ({
    path: filePath,
    mode: '100644',
    type: 'blob',
    sha: null,
  }));

  // 5. Create new tree
  const newTree = await githubFetch(`/repos/${owner}/${repo}/git/trees`, {
    token,
    method: 'POST',
    body: {
      base_tree: baseTreeSha,
      tree: [...writtenEntries, ...deleteEntries],
    },
    fetchImpl,
  });

  // 6. Create single commit
  const newCommit = await githubFetch(`/repos/${owner}/${repo}/git/commits`, {
    token,
    method: 'POST',
    body: {
      message,
      tree: newTree.sha,
      parents: [baseCommitSha],
    },
    fetchImpl,
  });

  // 7. Fast-forward branch ref (force: false guarantees safety)
  await githubFetch(`/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
    token,
    method: 'PATCH',
    body: {
      sha: newCommit.sha,
      force: false,
    },
    context: 'ref_update',
    fetchImpl,
  });

  return {
    commitSha: newCommit.sha,
    commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
  };
}

export async function fetchDeployStatus({ owner, repo, commitSha, token, fetchImpl }) {
  const path = `/repos/${owner}/${repo}/actions/runs?head_sha=${encodeURIComponent(commitSha)}&per_page=5`;
  let data;
  try {
    data = await githubFetch(path, { token, fetchImpl });
  } catch (err) {
    // Public repos allow unauthenticated reads if fine-grained PAT lacks Actions: Read
    if (err instanceof GitHubApiError && err.code === 'TOKEN_FORBIDDEN' && token) {
      data = await githubFetch(path, { fetchImpl });
    } else {
      throw err;
    }
  }

  const runs = data?.workflow_runs || [];
  if (runs.length === 0) {
    return { state: 'waiting', label: 'Waiting for GitHub Actions to start…', url: '' };
  }

  const latest = runs[0];
  if (latest.status === 'completed') {
    if (latest.conclusion === 'success') {
      return { state: 'success', label: 'Live on GitHub Pages', url: latest.html_url || '' };
    }
    return {
      state: 'failure',
      label: `Deploy failed (${latest.conclusion || 'error'})`,
      url: latest.html_url || '',
    };
  }

  if (latest.status === 'in_progress') {
    return { state: 'in_progress', label: 'Building & deploying…', url: latest.html_url || '' };
  }

  return { state: 'queued', label: 'Queued in GitHub Actions…', url: latest.html_url || '' };
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  decryptToken,
  encryptToken,
  MIN_PASSPHRASE_LENGTH,
  validatePassphrase,
} from '../src/lib/crypto.js';
import {
  classifyGitHubError,
  commitAllChanges,
  GitHubApiError,
} from '../src/lib/github.js';
import { extractDriveFileId, getDriveCvLinks } from '../src/lib/drive.js';

test('crypto: rejects short PINs / passphrases', async () => {
  assert.ok(validatePassphrase('1234'));
  assert.ok(validatePassphrase('short123'));
  assert.equal(validatePassphrase('a'.repeat(MIN_PASSPHRASE_LENGTH)), null);
  await assert.rejects(
    () => encryptToken('github_pat_fake_123456', '1234'),
    /at least 12 characters/i
  );
});

test('crypto: encrypts and decrypts token with unique salt & IV', async () => {
  const token = 'github_pat_test_secret_token_value';
  const pass = 'correct-horse-battery-staple';

  const v1 = await encryptToken(token, pass);
  const v2 = await encryptToken(token, pass);

  assert.notEqual(v1.salt, v2.salt);
  assert.notEqual(v1.iv, v2.iv);
  assert.notEqual(v1.ciphertext, v2.ciphertext);
  assert.equal(v1.kdf, 'PBKDF2-SHA256');
  assert.ok(v1.iterations >= 600000);
  assert.ok(!JSON.stringify(v1).includes(token));

  const decrypted = await decryptToken(v1, pass);
  assert.equal(decrypted, token);

  await assert.rejects(
    () => decryptToken(v1, 'wrong-passphrase-value'),
    /incorrect passphrase/i
  );
});

test('github: refuses writes when token is missing', async () => {
  await assert.rejects(
    () =>
      commitAllChanges({
        owner: '0xmahmoudd',
        repo: '0xmahmoudd.github.io',
        branch: 'main',
        token: '',
        baseCommitSha: 'abc123',
        filesToWrite: [{ path: 'public/content/site.json', content: '{}' }],
      }),
    (err) => err instanceof GitHubApiError && err.code === 'NO_TOKEN'
  );
});

test('github: batches writes and deletes into ONE commit with force: false', async () => {
  const calls = [];
  const mockFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : undefined });

    if (url.endsWith('/git/ref/heads/main') && (!opts.method || opts.method === 'GET')) {
      return { ok: true, status: 200, json: async () => ({ object: { sha: 'base_sha' } }) };
    }
    if (url.endsWith('/git/commits/base_sha')) {
      return { ok: true, status: 200, json: async () => ({ tree: { sha: 'base_tree_sha' } }) };
    }
    if (url.endsWith('/git/blobs')) {
      return { ok: true, status: 201, json: async () => ({ sha: `blob_${calls.length}` }) };
    }
    if (url.endsWith('/git/trees')) {
      return { ok: true, status: 201, json: async () => ({ sha: 'new_tree_sha' }) };
    }
    if (url.endsWith('/git/commits') && opts.method === 'POST') {
      return { ok: true, status: 201, json: async () => ({ sha: 'new_commit_sha' }) };
    }
    if (url.endsWith('/git/refs/heads/main') && opts.method === 'PATCH') {
      return { ok: true, status: 200, json: async () => ({ object: { sha: 'new_commit_sha' } }) };
    }
    throw new Error(`Unexpected fetch: ${opts.method || 'GET'} ${url}`);
  };

  const result = await commitAllChanges({
    owner: '0xmahmoudd',
    repo: '0xmahmoudd.github.io',
    branch: 'main',
    token: 'fake_pat',
    baseCommitSha: 'base_sha',
    filesToWrite: [
      { path: 'public/content/site.json', content: '{}' },
      { path: 'public/content/articles/test.md', content: '# Hi' },
      { path: 'public/content/avatar.jpg', content: 'AAAA', encoding: 'base64' },
    ],
    filesToDelete: ['public/content/articles/old.md'],
    fetchImpl: mockFetch,
  });

  assert.equal(result.commitSha, 'new_commit_sha');

  const commitCalls = calls.filter((c) => c.url.endsWith('/git/commits') && c.method === 'POST');
  assert.equal(commitCalls.length, 1);

  const refPatches = calls.filter((c) => c.url.endsWith('/git/refs/heads/main') && c.method === 'PATCH');
  assert.equal(refPatches.length, 1);
  assert.equal(refPatches[0].body.force, false);

  const treeCall = calls.find((c) => c.url.endsWith('/git/trees'));
  assert.equal(treeCall.body.tree.length, 4);
  const deleteEntry = treeCall.body.tree.find((t) => t.path === 'public/content/articles/old.md');
  assert.equal(deleteEntry.sha, null);
});

test('github: detects remote HEAD conflict and aborts before writing blobs', async () => {
  const calls = [];
  const mockFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET' });
    if (url.endsWith('/git/ref/heads/main')) {
      return { ok: true, status: 200, json: async () => ({ object: { sha: 'newer_remote_sha' } }) };
    }
    throw new Error(`Should not call ${url}`);
  };

  await assert.rejects(
    () =>
      commitAllChanges({
        owner: '0xmahmoudd',
        repo: '0xmahmoudd.github.io',
        branch: 'main',
        token: 'fake_pat',
        baseCommitSha: 'older_local_sha',
        filesToWrite: [{ path: 'public/content/site.json', content: '{}' }],
        fetchImpl: mockFetch,
      }),
    (err) => err instanceof GitHubApiError && err.code === 'CONFLICT'
  );

  assert.equal(calls.length, 1);
});

test('github: classifies expired/revoked tokens clearly', () => {
  const err401 = classifyGitHubError(401);
  assert.equal(err401.code, 'TOKEN_INVALID');
  assert.match(err401.message, /expired|revoked/i);

  const err403 = classifyGitHubError(403);
  assert.equal(err403.code, 'TOKEN_FORBIDDEN');
  assert.match(err403.message, /contents: read and write/i);
});

test('drive: parses Google Drive share links correctly', () => {
  const id = '1VL8_lbFo1PpeAQ2pou9koNXolgelmM17';
  assert.equal(
    extractDriveFileId(`https://drive.google.com/file/d/${id}/view?usp=drive_link`),
    id
  );
  assert.equal(extractDriveFileId(`https://drive.google.com/open?id=${id}`), id);
  const links = getDriveCvLinks(`https://drive.google.com/file/d/${id}/view?usp=drive_link`);
  assert.equal(links.previewUrl, `https://drive.google.com/file/d/${id}/preview`);
  assert.equal(links.openUrl, `https://drive.google.com/file/d/${id}/view`);
  assert.equal(links.downloadUrl, `https://drive.google.com/uc?export=download&id=${id}`);
});

test('dist build artifacts: routes exist, zero secrets, zero PDFs, zero external scripts', () => {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ directory missing — run npm run build first');
  }

  assert.ok(fs.existsSync(path.join(distDir, '404.html')), 'dist/404.html must exist');
  assert.ok(
    fs.existsSync(path.join(distDir, 'projects/mockapis/mockapis-postgresql-pagination/index.html')),
    'mockapis article route HTML must exist'
  );
  assert.ok(
    fs.existsSync(path.join(distDir, 'projects/pgwatch-copilot/pgwatch-copilot-pipeline/index.html')),
    'pgwatch article route HTML must exist'
  );

  const walk = (dir) => {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files = files.concat(walk(full));
      else files.push(full);
    }
    return files;
  };

  const allFiles = walk(distDir);
  const pdfs = allFiles.filter((f) => f.toLowerCase().endsWith('.pdf'));
  assert.equal(pdfs.length, 0, `No PDF files should be in dist/: ${pdfs.join(', ')}`);

  for (const file of allFiles) {
    if (!/\.(html|js|css|json|md)$/i.test(file)) continue;
    const text = fs.readFileSync(file, 'utf-8');
    assert.ok(!/github_pat_[A-Za-z0-9_]{20,}/.test(text), `Found GitHub fine-grained PAT in ${file}`);
    assert.ok(!/ghp_[A-Za-z0-9]{20,}/.test(text), `Found classic GitHub PAT in ${file}`);
    if (file.endsWith('.html')) {
      assert.ok(
        !/<script[^>]+src=["']https?:\/\//i.test(text),
        `External third-party script tag found in ${file}`
      );
    }
  }
});

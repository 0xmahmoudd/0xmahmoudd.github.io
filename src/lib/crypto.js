export const VAULT_STORAGE_KEY = 'portfolio_pat_vault_v1';
export const MIN_PASSPHRASE_LENGTH = 12;
export const PBKDF2_ITERATIONS = 600000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function validatePassphrase(passphrase) {
  const value = String(passphrase || '');
  if (value.length < MIN_PASSPHRASE_LENGTH) {
    return `Use a passphrase of at least ${MIN_PASSPHRASE_LENGTH} characters. A short PIN can be brute-forced if the encrypted token is copied.`;
  }
  return null;
}

async function deriveKey(passphrase, saltBytes, iterations, usages) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context (HTTPS or localhost required).');
  }
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export async function encryptToken(token, passphrase) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    throw new Error('GitHub personal access token cannot be empty.');
  }

  const passphraseErr = validatePassphrase(passphrase);
  if (passphraseErr) {
    throw new Error(passphraseErr);
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS, ['encrypt']);

  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(cleanToken)
  );

  return {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptToken(vault, passphrase) {
  if (!vault || vault.v !== 1 || !vault.salt || !vault.iv || !vault.ciphertext) {
    throw new Error('Stored vault data is corrupted. Please forget this device and add your token again.');
  }

  const salt = base64ToBytes(vault.salt);
  const iv = base64ToBytes(vault.iv);
  const ciphertext = base64ToBytes(vault.ciphertext);
  const iterations = Number(vault.iterations) || PBKDF2_ITERATIONS;

  const key = await deriveKey(String(passphrase || ''), salt, iterations, ['decrypt']);

  try {
    const decrypted = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    return decoder.decode(decrypted);
  } catch {
    throw new Error('Incorrect passphrase. Could not decrypt the stored GitHub token.');
  }
}

export function loadVault() {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.v === 1 && parsed.ciphertext && parsed.salt && parsed.iv) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveVault(vault) {
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
}

export function clearVault() {
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

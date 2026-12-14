import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { linkSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const completionPath = '/chat/completions';

export function apiEndpoint(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const url = raw.length <= 1000 ? URL.parse(raw) : null;
  if (!url) throw new Error('Enter a valid API base URL.');
  const local = LOOPBACK_HOSTS.includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new Error('The compatible API base URL must use HTTPS or a loopback address.');
  }
  if (url.username || url.password || url.search || url.hash) throw new Error('Supply an API base URL without credentials or a query.');
  let path = url.pathname.replace(/\/+$/, '');
  if (path.endsWith(completionPath)) path = path.slice(0, -completionPath.length);
  url.pathname = path + completionPath;
  return { base: url.origin + path, url, local };
}

export function apiConnection({ base, model, key }) {
  const endpoint = apiEndpoint(base);
  const name = typeof model === 'string' ? model.trim() : '';
  const secret = typeof key === 'string' ? key.trim() : '';
  if (!name || name.length > 250 || /[\r\n\u0000]/.test(name)) throw new Error('Enter the model ID provided by your API service.');
  if (!secret && !endpoint.local) throw new Error('Enter the API key provided by your service.');
  if (secret.length > 2000 || /[^\x21-\x7e]/.test(secret)) throw new Error('Enter a valid API key without spaces.');
  return { ...endpoint, model: name, key: secret };
}

export function apiConnectionDetails(connection, source = 'settings') {
  if (!connection) return null;
  return {
    base: connection.base,
    host: new URL(connection.base).host,
    model: connection.model,
    hasKey: Boolean(connection.key || connection.sealedKey),
    source,
  };
}

export function createModelConnectionStore(db, databaseFile) {
  db.exec(`CREATE TABLE IF NOT EXISTS model_connections (
    owner TEXT PRIMARY KEY, base TEXT NOT NULL, model TEXT NOT NULL, sealed_key TEXT NOT NULL
  )`);
  const find = db.prepare('SELECT base, model, sealed_key AS sealedKey FROM model_connections WHERE owner = ?');
  const upsert = db.prepare(`INSERT INTO model_connections (owner, base, model, sealed_key) VALUES (?, ?, ?, ?)
    ON CONFLICT(owner) DO UPDATE SET base = excluded.base, model = excluded.model, sealed_key = excluded.sealed_key`);
  const remove = db.prepare('DELETE FROM model_connections WHERE owner = ?');
  const keyPath = databaseFile + '.model-key';
  let storeKey;

  function getKey(create) {
    if (storeKey) return storeKey;
    if (databaseFile === ':memory:') return storeKey = randomBytes(32);
    try {
      return storeKey = readFileSync(keyPath);
    } catch (error) {
      if (!create || error.code !== 'ENOENT') throw error;
    }
    const temporary = mkdtempSync(join(dirname(keyPath), '.learnloop-model-'));
    try {
      const candidate = join(temporary, 'key');
      writeFileSync(candidate, randomBytes(32), { mode: 0o600 });
      try {
        linkSync(candidate, keyPath);
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
      return storeKey = readFileSync(keyPath);
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  }

  function credentials(owner) {
    const saved = find.get(owner);
    if (!saved) return null;
    let key = '';
    if (saved.sealedKey) {
      try {
        const bytes = Buffer.from(saved.sealedKey, 'base64');
        const decoder = createDecipheriv('aes-256-gcm', getKey(false), bytes.subarray(0, 12));
        decoder.setAAD(Buffer.from(owner + '\0' + saved.base));
        decoder.setAuthTag(bytes.subarray(12, 28));
        key = Buffer.concat([decoder.update(bytes.subarray(28)), decoder.final()]).toString('utf8');
      } catch {
        throw new Error('The saved API key could not be opened. Enter the key again in Model settings.');
      }
    }
    return apiConnection({ ...saved, key });
  }

  function save(owner, connection) {
    let sealedKey = '';
    if (connection.key) {
      const nonce = randomBytes(12);
      const encoder = createCipheriv('aes-256-gcm', getKey(true), nonce);
      encoder.setAAD(Buffer.from(owner + '\0' + connection.base));
      const ciphertext = Buffer.concat([encoder.update(connection.key, 'utf8'), encoder.final()]);
      sealedKey = Buffer.concat([nonce, encoder.getAuthTag(), ciphertext]).toString('base64');
    }
    upsert.run(owner, connection.base, connection.model, sealedKey);
  }

  return { details: owner => apiConnectionDetails(find.get(owner)), credentials, save, remove: owner => remove.run(owner) };
}

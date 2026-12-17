// Blacklist storage — chrome.storage.local ONLY.
// Tanpa fallback, tanpa mirror ke storage lain.
// Konsekuensi: di luar konteks extension (dev tab biasa) tidak ada
// persistence; state hanya in-memory selama popup/tab terbuka.
export interface BlacklistEntry {
  phone: string;
  createdAt: number;
}

import { BLACKLIST_KEY } from './keys.ts';

function store() {
  try {
    return chrome?.storage?.local;
  } catch {
    return undefined;
  }
}

function sanitize(v: unknown): BlacklistEntry[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (e): e is BlacklistEntry =>
      !!e &&
      typeof (e as BlacklistEntry).phone === 'string' &&
      typeof (e as BlacklistEntry).createdAt === 'number'
  );
}

export function loadBlacklist(): Promise<BlacklistEntry[]> {
  const s = store();
  if (!s) return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      s.get({ [BLACKLIST_KEY]: [] }, (d: any) => {
        resolve(sanitize(d?.[BLACKLIST_KEY]));
      });
    } catch {
      resolve([]);
    }
  });
}

export function saveBlacklist(entries: BlacklistEntry[]): Promise<void> {
  const s = store();
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      s.set({ [BLACKLIST_KEY]: entries }, () => resolve());
    } catch {
      resolve();
    }
  });
}

/** Canonical form: buang spasi/strip/titik/kurung, pertahankan leading +. */
export function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s\-.()]/g, '');
}

/** Bulk input: satu nomor per baris, skip kosong + duplikat. */
export function parseBulk(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const p = normalizePhone(line);
    if (!p || seen.has(p)) continue;
    seen.add(p);
    out.push(p);
  }
  return out;
}

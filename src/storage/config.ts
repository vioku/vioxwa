// Satu config UI: toggle header + delay antar chat.
// Disimpan sebagai satu objek di chrome.storage.local.
import { CONFIG_KEY } from './keys.ts';

export interface AppConfig {
  enabled: boolean;
  /** detik, 1..10 */
  delaySec: number;
  /** persen kemiripan untuk mode 'similar', 0..100 (default 50) */
  similarityConfidence: number;
}

export const DEFAULT_CONFIG: AppConfig = {
  enabled: true,
  delaySec: 5,
  similarityConfidence: 50,
};

function store() {
  try {
    return chrome?.storage?.local;
  } catch {
    return undefined;
  }
}

function sanitize(v: unknown): AppConfig {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Partial<AppConfig>;
  const delay =
    typeof o.delaySec === 'number' && Number.isFinite(o.delaySec)
      ? Math.min(10, Math.max(1, Math.round(o.delaySec)))
      : DEFAULT_CONFIG.delaySec;
  const similarity =
    typeof o.similarityConfidence === 'number' && Number.isFinite(o.similarityConfidence)
      ? Math.min(100, Math.max(0, Math.round(o.similarityConfidence)))
      : DEFAULT_CONFIG.similarityConfidence;
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : DEFAULT_CONFIG.enabled,
    delaySec: delay,
    similarityConfidence: similarity,
  };
}

export async function loadConfig(): Promise<AppConfig> {
  const s = store();
  if (!s) return { ...DEFAULT_CONFIG };
  return new Promise((resolve) => {
    try {
      s.get({ [CONFIG_KEY]: null }, (d: any) => {
        resolve(sanitize(d?.[CONFIG_KEY]));
      });
    } catch {
      resolve({ ...DEFAULT_CONFIG });
    }
  });
}

export async function saveConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
  const s = store();
  const current = await loadConfig();
  const next = sanitize({ ...current, ...patch });
  if (!s) return next;
  return new Promise((resolve) => {
    try {
      s.set({ [CONFIG_KEY]: next }, () => resolve(next));
    } catch {
      resolve(next);
    }
  });
}

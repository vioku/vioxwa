// Rules storage — chrome.storage.local ONLY, tanpa fallback/mirror.
import { RULES_KEY } from './keys.ts';

export type MatchType = 'all' | 'specific';
export type MatchModeId = 'exact' | 'similar' | 'pattern' | 'regex';
export type ReplyTab = 'text' | 'api';
export type SendMode = 'first' | 'all' | 'random';
export type CooldownUnit = 'seconds' | 'minutes' | 'hours' | 'days';

export interface RuleSchedule {
  enabled: boolean;
  /** 0 = Sun, 1 = Mon, ..., 6 = Sat (Date.prototype.getDay()) */
  days: number[];
  /** 24-hour "HH:mm" */
  start: string;
  /** 24-hour "HH:mm" */
  end: string;
}

export const DEFAULT_SCHEDULE: RuleSchedule = {
  enabled: false,
  days: [1, 2, 3, 4, 5, 6, 0],
  start: '09:00',
  end: '17:00',
};

export interface StoredRule {
  id: string;
  createdAt: number;
  enabled: boolean;
  match: { type: 'all' } | { type: 'specific'; text: string; mode: MatchModeId };
  reply:
    | { type: 'text'; texts: string[]; sendMode: SendMode }
    | {
        type: 'api';
        url: string;
        headers: Array<{ key: string; value: string }>;
        sendMode: SendMode;
      };
  delay: { minMs: number; maxMs: number };
  schedule?: RuleSchedule;
  whitelist: string[];
  blacklist: string[];
  cooldown: { value: number; unit: CooldownUnit };
}

function store() {
  try {
    return chrome?.storage?.local;
  } catch {
    return undefined;
  }
}

function sanitize(v: unknown): StoredRule[] {
  if (!Array.isArray(v)) return []
  return v.filter((e): e is StoredRule => {
    const r = e as Partial<StoredRule>
    return (
      !!e &&
      typeof r === 'object' &&
      typeof r.id === 'string' &&
      typeof r.createdAt === 'number' &&
      typeof r.match === 'object' &&
      r.match !== null &&
      typeof r.reply === 'object' &&
      r.reply !== null
    )
  })
}

export function loadRules(): Promise<StoredRule[]> {
  const s = store();
  if (!s) return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      s.get({ [RULES_KEY]: [] }, (d: any) => {
        resolve(sanitize(d?.[RULES_KEY]));
      });
    } catch {
      resolve([]);
    }
  });
}

export function saveRules(rules: StoredRule[]): Promise<void> {
  const s = store();
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      s.set({ [RULES_KEY]: rules }, () => resolve());
    } catch {
      resolve();
    }
  });
}

export async function appendRule(rule: StoredRule): Promise<void> {
  const existing = await loadRules();
  await saveRules([...existing, rule]);
}

export async function deleteRule(id: string): Promise<void> {
  const existing = await loadRules();
  await saveRules(existing.filter((r) => r.id !== id));
}

export async function updateRule(
  id: string,
  patch: Partial<StoredRule>
): Promise<StoredRule[]> {
  const existing = await loadRules();
  const next = existing.map((r) => (r.id === id ? { ...r, ...patch } : r));
  await saveRules(next);
  return next;
}

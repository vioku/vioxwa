// Per-rule, per-sender cooldown tracker — chrome.storage.local ONLY.
import { COOLDOWN_KEY } from './keys.ts';
import type { CooldownUnit } from './rules.ts';

/** Map "${ruleId}::${senderKey}" -> Unix ms waktu terakhir bot membalas. */
export type CooldownMap = Record<string, number>;

const UNIT_MS: Record<CooldownUnit, number> = {
  seconds: 1000,
  minutes: 60 * 1000,
  hours: 60 * 60 * 1000,
  days: 24 * 60 * 60 * 1000,
};

function store() {
  try {
    return chrome?.storage?.local;
  } catch {
    return undefined;
  }
}

export function cooldownToMs(value: number, unit: CooldownUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value * (UNIT_MS[unit] ?? 1000);
}

export function cooldownKey(ruleId: string, senderKey: string): string {
  return `${ruleId}::${senderKey}`;
}

export function isOnCooldown(
  map: CooldownMap,
  ruleId: string,
  senderKey: string,
  cooldownMs: number,
  now: number = Date.now()
): boolean {
  if (cooldownMs <= 0) return false;
  const last = map[cooldownKey(ruleId, senderKey)];
  if (typeof last !== 'number') return false;
  return now - last < cooldownMs;
}

export function loadCooldowns(): Promise<CooldownMap> {
  const s = store();
  if (!s) return Promise.resolve({});
  return new Promise((resolve) => {
    try {
      s.get({ [COOLDOWN_KEY]: {} }, (d: any) => {
        const raw = d?.[COOLDOWN_KEY];
        resolve(raw && typeof raw === 'object' ? (raw as CooldownMap) : {});
      });
    } catch {
      resolve({});
    }
  });
}

export function saveCooldowns(map: CooldownMap): Promise<void> {
  const s = store();
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      s.set({ [COOLDOWN_KEY]: map }, () => resolve());
    } catch {
      resolve();
    }
  });
}

export async function recordCooldown(
  ruleId: string,
  senderKey: string,
  now: number = Date.now()
): Promise<void> {
  const map = await loadCooldowns();
  map[cooldownKey(ruleId, senderKey)] = now;
  await saveCooldowns(map);
}

export async function clearCooldowns(): Promise<void> {
  await saveCooldowns({});
}

// Backup (Export & Import) — mendukung seleksi per-section + mode replace/merge.
import type { ActivityChat } from '../types.ts';
import { loadActivity, saveActivity } from './activity.ts';
import { loadBlacklist, normalizePhone, saveBlacklist, type BlacklistEntry } from './blacklist.ts';
import { loadConfig, saveConfig, type AppConfig } from './config.ts';
import { loadCooldowns, saveCooldowns, type CooldownMap } from './cooldown.ts';
import { loadRules, saveRules, type StoredRule } from './rules.ts';
import {
  loadVariables,
  normalizeVariableName,
  saveVariables,
  type CustomVariable,
} from './variables.ts';

export const BACKUP_APP = 'vioxwa';
export const BACKUP_VERSION = 1;

export type BackupSection =
  | 'config'
  | 'rules'
  | 'blacklist'
  | 'variables'
  | 'activity'
  | 'cooldowns';

export const ALL_BACKUP_SECTIONS: BackupSection[] = [
  'config',
  'rules',
  'blacklist',
  'variables',
  'activity',
  'cooldowns',
];

export type ImportMode = 'replace' | 'merge';

export interface BackupData {
  config?: AppConfig;
  rules?: StoredRule[];
  blacklist?: BlacklistEntry[];
  variables?: CustomVariable[];
  activity?: ActivityChat[];
  cooldowns?: CooldownMap;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: BackupData;
}

export type ParseBackupResult =
  | {
      ok: true;
      backup: BackupFile;
      availableSections: BackupSection[];
    }
  | {
      ok: false;
      error: string;
    };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeConfig(v: unknown): AppConfig | null {
  if (!isObject(v)) return null;
  if (typeof v.enabled !== 'boolean') return null;
  if (typeof v.delaySec !== 'number' || !Number.isFinite(v.delaySec)) return null;
  const similarity =
    typeof v.similarityConfidence === 'number' && Number.isFinite(v.similarityConfidence)
      ? Math.min(100, Math.max(0, Math.round(v.similarityConfidence)))
      : 50;
  return {
    enabled: v.enabled,
    delaySec: Math.min(10, Math.max(1, Math.round(v.delaySec))),
    similarityConfidence: similarity,
  };
}

function sanitizeRules(v: unknown): StoredRule[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter((e): e is StoredRule => {
    if (!isObject(e)) return false;
    return (
      typeof e.id === 'string' &&
      typeof e.createdAt === 'number' &&
      typeof e.enabled === 'boolean' &&
      isObject(e.match) &&
      isObject(e.reply) &&
      isObject(e.delay) &&
      Array.isArray(e.whitelist) &&
      Array.isArray(e.blacklist) &&
      isObject(e.cooldown)
    );
  });
}

function sanitizeBlacklist(v: unknown): BlacklistEntry[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter(
    (e): e is BlacklistEntry =>
      isObject(e) && typeof e.phone === 'string' && typeof e.createdAt === 'number'
  );
}

function sanitizeVariables(v: unknown): CustomVariable[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter(
    (e): e is CustomVariable =>
      isObject(e) &&
      typeof e.id === 'string' &&
      typeof e.name === 'string' &&
      typeof e.value === 'string' &&
      typeof e.createdAt === 'number'
  );
}

function sanitizeActivity(v: unknown): ActivityChat[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter(
    (e): e is ActivityChat =>
      isObject(e) &&
      typeof e.phone === 'string' &&
      typeof e.name === 'string' &&
      (e.chatType === 'group' || e.chatType === 'individual') &&
      Array.isArray(e.messages)
  );
}

function sanitizeCooldowns(v: unknown): CooldownMap | null {
  if (!isObject(v)) return null;
  const out: CooldownMap = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[k] = val;
    }
  }
  return out;
}

/** Validasi dan parse isi JSON backup sebelum import. */
export function parseBackup(raw: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (!isObject(parsed)) {
    return { ok: false, error: 'Backup root must be a JSON object.' };
  }
  if (parsed.app !== BACKUP_APP) {
    return { ok: false, error: 'Unsupported backup file (app mismatch).' };
  }
  if (parsed.version !== BACKUP_VERSION) {
    return { ok: false, error: `Unsupported backup version: ${String(parsed.version)}.` };
  }
  if (!isObject(parsed.data)) {
    return { ok: false, error: 'Backup file is missing data object.' };
  }

  const rawData = parsed.data;
  const data: BackupData = {};
  const availableSections: BackupSection[] = [];

  if ('config' in rawData) {
    const c = sanitizeConfig(rawData.config);
    if (!c) return { ok: false, error: 'Invalid settings (config) format.' };
    data.config = c;
    availableSections.push('config');
  }
  if ('rules' in rawData) {
    const r = sanitizeRules(rawData.rules);
    if (!r) return { ok: false, error: 'Invalid rules format.' };
    data.rules = r;
    availableSections.push('rules');
  }
  if ('blacklist' in rawData) {
    const b = sanitizeBlacklist(rawData.blacklist);
    if (!b) return { ok: false, error: 'Invalid blacklist format.' };
    data.blacklist = b;
    availableSections.push('blacklist');
  }
  if ('variables' in rawData) {
    const vars = sanitizeVariables(rawData.variables);
    if (!vars) return { ok: false, error: 'Invalid variables format.' };
    data.variables = vars;
    availableSections.push('variables');
  }
  if ('activity' in rawData) {
    const act = sanitizeActivity(rawData.activity);
    if (!act) return { ok: false, error: 'Invalid activity format.' };
    data.activity = act;
    availableSections.push('activity');
  }
  if ('cooldowns' in rawData) {
    const cd = sanitizeCooldowns(rawData.cooldowns);
    if (!cd) return { ok: false, error: 'Invalid cooldowns format.' };
    data.cooldowns = cd;
    availableSections.push('cooldowns');
  }

  if (availableSections.length === 0) {
    return { ok: false, error: 'Backup file contains no importable data.' };
  }

  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
      data,
    },
    availableSections,
  };
}

/** Bangun objek backup dari storage sesuai section yang dipilih user. */
export async function buildBackup(sections: BackupSection[]): Promise<BackupFile> {
  const set = new Set(sections);
  const data: BackupData = {};

  await Promise.all([
    set.has('config') ? loadConfig().then((v) => { data.config = v; }) : Promise.resolve(),
    set.has('rules') ? loadRules().then((v) => { data.rules = v; }) : Promise.resolve(),
    set.has('blacklist') ? loadBlacklist().then((v) => { data.blacklist = v; }) : Promise.resolve(),
    set.has('variables') ? loadVariables().then((v) => { data.variables = v; }) : Promise.resolve(),
    set.has('activity') ? loadActivity().then((v) => { data.activity = v; }) : Promise.resolve(),
    set.has('cooldowns') ? loadCooldowns().then((v) => { data.cooldowns = v; }) : Promise.resolve(),
  ]);

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

// --- Pure merge helpers (mudah diuji di unit test) ---

export function mergeRules(existing: StoredRule[], incoming: StoredRule[]): StoredRule[] {
  const map = new Map(existing.map((r) => [r.id, r]));
  const result = existing.map((r) => {
    const upd = incoming.find((x) => x.id === r.id);
    return upd ?? r;
  });
  for (const r of incoming) {
    if (!map.has(r.id)) result.push(r);
  }
  return result;
}

export function mergeBlacklist(
  existing: BlacklistEntry[],
  incoming: BlacklistEntry[]
): BlacklistEntry[] {
  const seen = new Set(existing.map((e) => normalizePhone(e.phone).replace(/^\+/, '')));
  const out = [...existing];
  for (const entry of incoming) {
    const key = normalizePhone(entry.phone).replace(/^\+/, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
}

export function mergeVariables(
  existing: CustomVariable[],
  incoming: CustomVariable[]
): CustomVariable[] {
  const byName = new Map<string, number>();
  const out = [...existing];
  existing.forEach((v, i) => byName.set(normalizeVariableName(v.name), i));

  for (const v of incoming) {
    const key = normalizeVariableName(v.name);
    if (!key) continue;
    const idx = byName.get(key);
    if (idx !== undefined) {
      out[idx] = v;
    } else {
      byName.set(key, out.length);
      out.push(v);
    }
  }
  return out;
}

export function mergeActivity(
  existing: ActivityChat[],
  incoming: ActivityChat[]
): ActivityChat[] {
  const map = new Map<string, ActivityChat>();
  for (const chat of existing) {
    map.set(chat.phone, { ...chat, messages: [...chat.messages] });
  }
  for (const chat of incoming) {
    const cur = map.get(chat.phone);
    if (!cur) {
      map.set(chat.phone, { ...chat, messages: chat.messages.slice(-200) });
      continue;
    }
    const sigs = new Set(cur.messages.map((m) => `${m.timestamp}|${m.dir}|${m.text}`));
    for (const m of chat.messages) {
      const sig = `${m.timestamp}|${m.dir}|${m.text}`;
      if (!sigs.has(sig)) {
        sigs.add(sig);
        cur.messages.push(m);
      }
    }
    cur.messages.sort((a, b) => a.timestamp - b.timestamp);
    cur.messages = cur.messages.slice(-200);
    if (!cur.name && chat.name) cur.name = chat.name;
  }
  return Array.from(map.values()).slice(0, 100);
}

export function mergeCooldowns(existing: CooldownMap, incoming: CooldownMap): CooldownMap {
  const out: CooldownMap = { ...existing };
  for (const [k, ts] of Object.entries(incoming)) {
    const prev = out[k];
    out[k] = typeof prev === 'number' ? Math.max(prev, ts) : ts;
  }
  return out;
}

/** Terapkan backup yang sudah tervalidasi ke storage sesuai section & mode (replace/merge). */
export async function applyBackup(
  backup: BackupFile,
  sections: BackupSection[],
  mode: ImportMode
): Promise<void> {
  const set = new Set(sections);
  const { data } = backup;

  if (set.has('config') && data.config) {
    await saveConfig(data.config);
  }
  if (set.has('rules') && data.rules) {
    if (mode === 'replace') {
      await saveRules(data.rules);
    } else {
      const existing = await loadRules();
      await saveRules(mergeRules(existing, data.rules));
    }
  }
  if (set.has('blacklist') && data.blacklist) {
    if (mode === 'replace') {
      await saveBlacklist(data.blacklist);
    } else {
      const existing = await loadBlacklist();
      await saveBlacklist(mergeBlacklist(existing, data.blacklist));
    }
  }
  if (set.has('variables') && data.variables) {
    if (mode === 'replace') {
      await saveVariables(data.variables);
    } else {
      const existing = await loadVariables();
      await saveVariables(mergeVariables(existing, data.variables));
    }
  }
  if (set.has('activity') && data.activity) {
    if (mode === 'replace') {
      await saveActivity(data.activity);
    } else {
      const existing = await loadActivity();
      await saveActivity(mergeActivity(existing, data.activity));
    }
  }
  if (set.has('cooldowns') && data.cooldowns) {
    if (mode === 'replace') {
      await saveCooldowns(data.cooldowns);
    } else {
      const existing = await loadCooldowns();
      await saveCooldowns(mergeCooldowns(existing, data.cooldowns));
    }
  }
}

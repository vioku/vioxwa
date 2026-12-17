// Mesin evaluasi rule murni (tanpa I/O) — mudah diuji dan dijalankan di background.ts.

import { normalizePhone, type BlacklistEntry } from '../storage/blacklist.ts';
import type { AppConfig } from '../storage/config.ts';
import { cooldownToMs, isOnCooldown, type CooldownMap } from '../storage/cooldown.ts';
import type { RuleSchedule, SendMode, StoredRule } from '../storage/rules.ts';
import type { CustomVariable } from '../storage/variables.ts';
import type { NormalizedMessage } from '../types.ts';
import { matchRule } from './matcher.ts';
import { renderTemplate } from './template.ts';

export interface ProcessContext {
  config: AppConfig;
  rules: StoredRule[];
  globalBlacklist: BlacklistEntry[];
  customVariables: CustomVariable[];
  cooldowns: CooldownMap;
  now?: number;
  rng?: () => number;
}

export type ProcessResult =
  | {
      matched: false;
      reason: 'disabled' | 'empty_text' | 'global_blacklist' | 'no_rule' | 'cooldown';
    }
  | {
      matched: true;
      rule: StoredRule;
      senderKey: string;
      delayMs: number;
      action:
        | { type: 'text'; replies: string[] }
        | {
            type: 'api';
            url: string;
            headers: Array<{ key: string; value: string }>;
            sendMode: SendMode;
          };
    };

function canonicalPhone(raw: string): string {
  return normalizePhone(raw).replace(/^\+/, '');
}

function phoneMatches(list: string[], phone: string): boolean {
  const norm = canonicalPhone(phone);
  if (!norm) return false;
  return list.some((item) => canonicalPhone(item) === norm);
}

export function pickReplies(
  texts: string[],
  sendMode: SendMode,
  rng: () => number = Math.random
): string[] {
  const nonEmpty = texts.filter((t) => t.trim() !== '');
  if (nonEmpty.length === 0) return [];
  if (sendMode === 'all') return nonEmpty;
  if (sendMode === 'random') {
    const idx = Math.min(nonEmpty.length - 1, Math.floor(rng() * nonEmpty.length));
    return [nonEmpty[idx]];
  }
  return [nonEmpty[0]];
}

export function computeDelayMs(
  minMs: number,
  maxMs: number,
  rng: () => number = Math.random
): number {
  const lo = Math.max(0, Math.floor(Math.min(minMs, maxMs)));
  const hi = Math.max(lo, Math.floor(Math.max(minMs, maxMs)));
  if (lo === hi) return lo;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function parseTimeMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/** Cek apakah waktu `now` berada dalam jadwal aktif rule. */
export function isWithinSchedule(
  schedule: RuleSchedule | undefined,
  now: Date = new Date()
): boolean {
  if (!schedule || !schedule.enabled) return true;
  if (!Array.isArray(schedule.days) || schedule.days.length === 0) return false;

  const startMin = parseTimeMinutes(schedule.start);
  const endMin = parseTimeMinutes(schedule.end);
  if (startMin === null || endMin === null) return true;

  const today = now.getDay();
  const curMin = now.getHours() * 60 + now.getMinutes();

  if (startMin === endMin) {
    return schedule.days.includes(today);
  }
  if (startMin < endMin) {
    return schedule.days.includes(today) && curMin >= startMin && curMin < endMin;
  }
  // Lintas tengah malam (mis. 22:00 - 06:00):
  // malam ini >= start cek hari ini; dini hari < end cek hari kemarin.
  if (curMin >= startMin) {
    return schedule.days.includes(today);
  }
  if (curMin < endMin) {
    const yesterday = (today + 6) % 7;
    return schedule.days.includes(yesterday);
  }
  return false;
}

export function evaluateMessage(
  msg: NormalizedMessage,
  ctx: ProcessContext
): ProcessResult {
  if (!ctx.config.enabled) {
    return { matched: false, reason: 'disabled' };
  }

  if (!msg.text || msg.text.trim() === '') {
    return { matched: false, reason: 'empty_text' };
  }

  const senderPhone = normalizePhone(msg.phone);
  const globalPhones = ctx.globalBlacklist.map((e) => e.phone);
  if (phoneMatches(globalPhones, senderPhone)) {
    return { matched: false, reason: 'global_blacklist' };
  }

  const now = ctx.now ?? Date.now();
  const nowDate = new Date(now);
  const rng = ctx.rng ?? Math.random;
  const senderKey = senderPhone || msg.chatId || msg.phone;
  let blockedByCooldown = false;

  for (const rule of ctx.rules) {
    if (!rule.enabled) continue;
    if (!isWithinSchedule(rule.schedule, nowDate)) continue;

    if (rule.whitelist.length > 0 && !phoneMatches(rule.whitelist, senderPhone)) {
      continue;
    }

    if (rule.blacklist.length > 0 && phoneMatches(rule.blacklist, senderPhone)) {
      continue;
    }

    if (
      !matchRule(msg.text, rule.match, {
        similarityConfidence: ctx.config.similarityConfidence,
      })
    ) {
      continue;
    }

    const cdMs = cooldownToMs(rule.cooldown.value, rule.cooldown.unit);
    if (isOnCooldown(ctx.cooldowns, rule.id, senderKey, cdMs, now)) {
      blockedByCooldown = true;
      continue;
    }

    const delayMs = computeDelayMs(rule.delay.minMs, rule.delay.maxMs, rng);

    if (rule.reply.type === 'text') {
      const chosen = pickReplies(rule.reply.texts, rule.reply.sendMode, rng);
      const replies = chosen.map((t) =>
        renderTemplate(t, msg, ctx.customVariables, nowDate)
      );
      if (replies.length === 0) continue;
      return {
        matched: true,
        rule,
        senderKey,
        delayMs,
        action: { type: 'text', replies },
      };
    }

    const renderedHeaders = rule.reply.headers
      .filter((h) => h.key.trim() !== '')
      .map((h) => ({
        key: h.key.trim(),
        value: renderTemplate(h.value, msg, ctx.customVariables, nowDate),
      }));

    return {
      matched: true,
      rule,
      senderKey,
      delayMs,
      action: {
        type: 'api',
        url: rule.reply.url,
        headers: renderedHeaders,
        sendMode: rule.reply.sendMode,
      },
    };
  }

  return {
    matched: false,
    reason: blockedByCooldown ? 'cooldown' : 'no_rule',
  };
}

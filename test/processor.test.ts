import { describe, expect, test } from 'bun:test';
import { evaluateMessage, isWithinSchedule, pickReplies } from '../src/engine/processor.ts';
import { renderTemplate } from '../src/engine/template.ts';
import { cooldownKey } from '../src/storage/cooldown.ts';
import type { StoredRule } from '../src/storage/rules.ts';
import type { NormalizedMessage } from '../src/types.ts';

const baseMsg: NormalizedMessage = {
  chatId: '6281234567890@c.us',
  name: 'Budi',
  phone: '6281234567890',
  text: 'Halo kak, info harga?',
  messageType: 'chat',
  timestamp: 1700000000000,
  status: 'unread',
  chatType: 'individual',
};

const baseRule: StoredRule = {
  id: 'rule_1',
  createdAt: 1700000000000,
  enabled: true,
  match: { type: 'specific', text: '*harga*', mode: 'pattern' },
  reply: {
    type: 'text',
    texts: ['Halo {{name}}, harga {{produk}} hari ini {{date}}'],
    sendMode: 'first',
  },
  delay: { minMs: 1000, maxMs: 1000 },
  whitelist: [],
  blacklist: [],
  cooldown: { value: 30, unit: 'seconds' },
};

describe('renderTemplate', () => {
  test('substitusi variabel pesan, custom, dan system', () => {
    const out = renderTemplate(
      'Hi {{name}} ({{phone}}): {{produk}} - {{year}} - {{unknown}}',
      baseMsg,
      [{ id: '1', name: 'produk', value: 'Kopi', createdAt: 0 }],
      new Date(2026, 11, 17, 10, 0, 0)
    );
    expect(out).toBe('Hi Budi (6281234567890): Kopi - 2026 - {{unknown}}');
  });
});

describe('evaluateMessage', () => {
  test('mengabaikan saat extension nonaktif', () => {
    const res = evaluateMessage(baseMsg, {
      config: { enabled: false, delaySec: 5, similarityConfidence: 50 },
      rules: [baseRule],
      globalBlacklist: [],
      customVariables: [],
      cooldowns: {},
    });
    expect(res).toEqual({ matched: false, reason: 'disabled' });
  });

  test('mengabaikan pengirim di global blacklist (termasuk format +62)', () => {
    const res = evaluateMessage(baseMsg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 50 },
      rules: [baseRule],
      globalBlacklist: [{ phone: '+62 812-3456-7890', createdAt: 0 }],
      customVariables: [],
      cooldowns: {},
    });
    expect(res).toEqual({ matched: false, reason: 'global_blacklist' });
  });

  test('cocok rule pertama & render balasan', () => {
    const res = evaluateMessage(baseMsg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 50 },
      rules: [baseRule],
      globalBlacklist: [],
      customVariables: [{ id: '1', name: 'produk', value: 'Kopi', createdAt: 0 }],
      cooldowns: {},
      now: new Date(2026, 11, 17, 10, 0, 0).getTime(),
    });
    expect(res.matched).toBe(true);
    if (res.matched && res.action.type === 'text') {
      expect(res.delayMs).toBe(1000);
      expect(res.action.replies).toEqual(['Halo Budi, harga Kopi hari ini 2026-12-17']);
    }
  });

  test('menghormati whitelist, blacklist per-rule, dan cooldown', () => {
    const now = 1700000010000;
    const resCd = evaluateMessage(baseMsg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 50 },
      rules: [baseRule],
      globalBlacklist: [],
      customVariables: [],
      cooldowns: { [cooldownKey('rule_1', '6281234567890')]: now - 5000 },
      now,
    });
    expect(resCd).toEqual({ matched: false, reason: 'cooldown' });

    const wlRule: StoredRule = { ...baseRule, whitelist: ['6289999999999'] };
    const resWl = evaluateMessage(baseMsg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 50 },
      rules: [wlRule],
      globalBlacklist: [],
      customVariables: [],
      cooldowns: {},
      now,
    });
    expect(resWl).toEqual({ matched: false, reason: 'no_rule' });
  });

  test('pickReplies mendukung first, all, dan random', () => {
    expect(pickReplies(['a', 'b'], 'first')).toEqual(['a']);
    expect(pickReplies(['a', 'b'], 'all')).toEqual(['a', 'b']);
    expect(pickReplies(['a', 'b'], 'random', () => 0.9)).toEqual(['b']);
  });

  test('menghormati config.similarityConfidence untuk mode similar', () => {
    const simRule: StoredRule = {
      ...baseRule,
      match: { type: 'specific', text: 'halo', mode: 'similar' },
    };
    const msg = { ...baseMsg, text: 'hallo' };

    const loose = evaluateMessage(msg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 50 },
      rules: [simRule],
      globalBlacklist: [],
      customVariables: [],
      cooldowns: {},
    });
    expect(loose.matched).toBe(true);

    const strict = evaluateMessage(msg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 90 },
      rules: [simRule],
      globalBlacklist: [],
      customVariables: [],
      cooldowns: {},
    });
    expect(strict.matched).toBe(false);
  });

  test('isWithinSchedule mendukung off, normal, lintas tengah malam, dan fallback rule', () => {
    // 2026-12-17 adalah Kamis (getDay() === 4)
    const thu10 = new Date(2026, 11, 17, 10, 0, 0);
    const thu18 = new Date(2026, 11, 17, 18, 0, 0);
    const thu23 = new Date(2026, 11, 17, 23, 0, 0);
    const fri03 = new Date(2026, 11, 18, 3, 0, 0); // Jumat dini hari

    // Schedule off -> selalu aktif
    expect(
      isWithinSchedule({ enabled: false, days: [], start: '09:00', end: '17:00' }, thu18)
    ).toBe(true);

    // Normal 09:00-17:00 hanya Kamis (4)
    const workSched = { enabled: true, days: [4], start: '09:00', end: '17:00' };
    expect(isWithinSchedule(workSched, thu10)).toBe(true);
    expect(isWithinSchedule(workSched, thu18)).toBe(false);

    // Lintas tengah malam 22:00-06:00 dimulai Kamis (4) -> aktif Kamis 23:00 & Jumat 03:00
    const nightSched = { enabled: true, days: [4], start: '22:00', end: '06:00' };
    expect(isWithinSchedule(nightSched, thu23)).toBe(true);
    expect(isWithinSchedule(nightSched, fri03)).toBe(true);
    expect(isWithinSchedule(nightSched, thu10)).toBe(false);

    // Fallback ke Rule #2 bila Rule #1 sedang di luar jadwal
    const r1: StoredRule = { ...baseRule, id: 'r1', schedule: workSched };
    const r2: StoredRule = {
      ...baseRule,
      id: 'r2',
      reply: { type: 'text', texts: ['Di luar jam kerja'], sendMode: 'first' },
    };
    const res = evaluateMessage(baseMsg, {
      config: { enabled: true, delaySec: 5, similarityConfidence: 50 },
      rules: [r1, r2],
      globalBlacklist: [],
      customVariables: [],
      cooldowns: {},
      now: thu18.getTime(),
    });
    expect(res.matched).toBe(true);
    if (res.matched && res.action.type === 'text') {
      expect(res.rule.id).toBe('r2');
      expect(res.action.replies).toEqual(['Di luar jam kerja']);
    }
  });
});

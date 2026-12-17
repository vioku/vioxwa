import { describe, expect, test } from 'bun:test';
import { evaluateMessage, pickReplies } from '../src/engine/processor.ts';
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
});

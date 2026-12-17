import { describe, expect, test } from 'bun:test';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  mergeActivity,
  mergeBlacklist,
  mergeCooldowns,
  mergeRules,
  mergeVariables,
  parseBackup,
} from '../src/storage/backup.ts';
import type { StoredRule } from '../src/storage/rules.ts';

const sampleRule: StoredRule = {
  id: 'rule_1',
  createdAt: 1000,
  enabled: true,
  match: { type: 'all' },
  reply: { type: 'text', texts: ['Halo'], sendMode: 'first' },
  delay: { minMs: 1000, maxMs: 1000 },
  whitelist: [],
  blacklist: [],
  cooldown: { value: 30, unit: 'seconds' },
};

describe('parseBackup', () => {
  test('menolak JSON rusak, app salah, versi salah, dan data kosong', () => {
    expect(parseBackup('{bad').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'other', version: 1, data: {} })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: BACKUP_APP, version: 99, data: {} })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, data: {} })).ok).toBe(false);
  });

  test('menerima backup parsial dan mendeteksi section yang tersedia', () => {
    const raw = JSON.stringify({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: '2026-12-17T00:00:00.000Z',
      data: {
        config: { enabled: true, delaySec: 5 },
        rules: [sampleRule],
        cooldowns: { 'rule_1::62812': 2000 },
      },
    });
    const res = parseBackup(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.availableSections).toEqual(['config', 'rules', 'cooldowns']);
      expect(res.backup.data.rules).toHaveLength(1);
    }
  });
});

describe('merge helpers', () => {
  test('mergeRules update by id dan tambah rule baru', () => {
    const r2 = { ...sampleRule, id: 'rule_2' };
    const r1Updated = { ...sampleRule, enabled: false };
    const merged = mergeRules([sampleRule], [r1Updated, r2]);
    expect(merged.map((r) => [r.id, r.enabled])).toEqual([
      ['rule_1', false],
      ['rule_2', true],
    ]);
  });

  test('mergeBlacklist deduplikasi nomor termasuk leading +', () => {
    const merged = mergeBlacklist(
      [{ phone: '62812', createdAt: 1 }],
      [
        { phone: '+62812', createdAt: 2 },
        { phone: '62899', createdAt: 3 },
      ]
    );
    expect(merged.map((b) => b.phone)).toEqual(['62812', '62899']);
  });

  test('mergeVariables update by normalized name dan tambah baru', () => {
    const merged = mergeVariables(
      [{ id: '1', name: 'toko', value: 'Lama', createdAt: 1 }],
      [
        { id: '2', name: 'Toko', value: 'Baru', createdAt: 2 },
        { id: '3', name: 'admin', value: 'Budi', createdAt: 3 },
      ]
    );
    expect(merged.map((v) => [v.name, v.value])).toEqual([
      ['Toko', 'Baru'],
      ['admin', 'Budi'],
    ]);
  });

  test('mergeActivity menggabungkan chat & deduplikasi pesan', () => {
    const m1 = {
      name: 'Budi',
      phone: '62812',
      text: 'Halo',
      messageType: 'chat',
      timestamp: 100,
      status: 'read' as const,
      chatType: 'individual' as const,
      dir: 'in' as const,
    };
    const m2 = { ...m1, text: 'Bot reply', timestamp: 200, dir: 'out' as const };
    const merged = mergeActivity(
      [{ phone: '62812', name: 'Budi', chatType: 'individual', messages: [m1] }],
      [{ phone: '62812', name: 'Budi', chatType: 'individual', messages: [m1, m2] }]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].messages).toHaveLength(2);
  });

  test('mergeCooldowns mempertahankan timestamp terbaru', () => {
    expect(mergeCooldowns({ a: 100, b: 200 }, { a: 300, b: 150, c: 50 })).toEqual({
      a: 300,
      b: 200,
      c: 50,
    });
  });
});

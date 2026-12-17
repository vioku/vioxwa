import { describe, expect, test } from 'bun:test';
import {
  boundedLevenshtein,
  compileWildcard,
  matchMultiWildcard,
  matchRule,
  matchText,
  matchWildcard,
  normalizeText,
  similarityScore,
  similarityThreshold,
  splitMultiPattern,
  trimText,
  validateRegexPattern,
} from '../src/engine/matcher.ts';

describe('exact mode', () => {
  test('cocok case-insensitive, aksen, dan spasi ganda', () => {
    expect(matchText('Halo', 'halo', 'exact')).toBe(true);
    expect(matchText('Héllo   Wörld', 'hello world', 'exact')).toBe(true);
  });

  test('tidak cocok bila isi berbeda', () => {
    expect(matchText('Halo kak', 'halo', 'exact')).toBe(false);
  });
});

describe('pattern mode (wildcard *)', () => {
  test('"*" cocok semua pesan', () => {
    expect(matchText('apa saja boleh', '*', 'pattern')).toBe(true);
  });

  test('"halo*" full-match awalan', () => {
    expect(matchText('halo kak', 'halo*', 'pattern')).toBe(true);
    expect(matchText('eh halo', 'halo*', 'pattern')).toBe(false);
  });

  test('"*harga*" cocok di tengah', () => {
    expect(matchText('info harga dong', '*harga*', 'pattern')).toBe(true);
  });

  test('karakter regex diperlakukan literal', () => {
    expect(matchText('harga (promo)', 'harga (promo)', 'pattern')).toBe(true);
    expect(matchText('harga promo', 'harga (promo)', 'pattern')).toBe(false);
  });

  test('multi-pola dengan "//" dan tetap aman untuk URL', () => {
    expect(matchText('dadah bye', 'halo*//*bye', 'pattern')).toBe(true);
    expect(matchText('tidak cocok', 'halo*//*bye', 'pattern')).toBe(false);
    expect(splitMultiPattern('https://example.com//http://a.test')).toEqual([
      'https://example.com',
      'http://a.test',
    ]);
    expect(matchWildcard('halo*', 'halo kak')).toBe(true);
    expect(matchMultiWildcard('halo*//*bye', 'dadah bye')).toBe(true);
    expect(compileWildcard('a*b').test('a\nb')).toBe(true);
  });
});

describe('regex mode (expert)', () => {
  test('full-match (?s)(?i)', () => {
    expect(matchText('Order 12345', 'order \\d+', 'regex')).toBe(true);
    expect(matchText('xx order 12', 'order \\d+', 'regex')).toBe(false);
  });

  test('multiline cocok karena flag s', () => {
    expect(matchText('halo\nkak', 'halo.*kak', 'regex')).toBe(true);
  });

  test('pola regex invalid tidak melempar error', () => {
    expect(matchText('halo', '[invalid(', 'regex')).toBe(false);
    expect(validateRegexPattern('[invalid(')).not.toBeNull();
    expect(validateRegexPattern('order \\d+')).toBeNull();
  });
});

describe('similar mode (bounded Levenshtein)', () => {
  test('typo kecil lolos dengan default conf 50', () => {
    expect(matchText('hallo', 'halo', 'similar')).toBe(true);
  });

  test('beda jauh tidak lolos', () => {
    expect(matchText('selamat pagi dunia', 'halo', 'similar')).toBe(false);
  });

  test('multi-pola dengan "//"', () => {
    expect(matchText('hallo', 'selamat pagi//halo', 'similar')).toBe(true);
  });

  test('threshold & boundedLevenshtein mengikuti referensi', () => {
    expect(similarityThreshold(5, 50)).toBe(2);
    expect(similarityThreshold(10, 50)).toBe(5);
    expect(boundedLevenshtein('kitten', 'sitting', 2)).toBe(-1);
    expect(boundedLevenshtein('kitten', 'sitting', null)).toBe(3);
    expect(boundedLevenshtein('halo', 'hallo', 2)).toBe(1);
  });

  test('similarityScore 0..100', () => {
    expect(similarityScore('halo', 'halo')).toBe(100);
    expect(similarityScore('hallo', 'halo')).toBeGreaterThanOrEqual(50);
  });
});

describe('normalisasi & matchRule', () => {
  test('normalizeText & trimText', () => {
    expect(normalizeText('Héllo   Wörld')).toBe('Hello World');
    expect(normalizeText('Héllo', { ignoreAccents: false })).toBe('Héllo');
    expect(trimText('  halo  ')).toBe('halo');
  });

  test('matchRule mendukung all dan specific', () => {
    expect(matchRule('pesan apapun', { type: 'all' })).toBe(true);
    expect(
      matchRule('info harga dong', { type: 'specific', text: '*harga*', mode: 'pattern' })
    ).toBe(true);
  });
});

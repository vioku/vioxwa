// Mesin pencocokan pesan untuk 4 mode rule:
//   'exact'   -> sama persis (case-insensitive, setelah normalisasi)
//   'similar' -> kemiripan Levenshtein terbatas + threshold (mendukung pemisah //)
//   'pattern' -> wildcard '*' full-match (?s)(?i) (mendukung pemisah //)
//   'regex'   -> RegEx mentah full-match (?s)(?i)
//
// Di-port ke TypeScript dari !REFERENCE/matching-js.
// Murni + sinkron + tanpa dependency eksternal.

import type { MatchModeId, StoredRule } from '../storage/rules.ts';

export interface NormalizeOptions {
  /** NFKD + buang diakritik (default: true). */
  ignoreAccents?: boolean;
}

export interface MatchOptions extends NormalizeOptions {
  /** Threshold kemiripan 0..100 untuk mode 'similar' (default: 50). */
  similarityConfidence?: number;
  /** RegExp prekompilasi opsional untuk mode 'pattern' / 'regex'. */
  precompiled?: RegExp | null;
}

const DIACRITICS_RE = /[\u0300-\u036f]/g;
const MULTI_SPACE_RE = /\s{2,}/g;
const EMOJI_MOD_RE = /(?:[\u{1F3FB}-\u{1F3FF}]|\u200D|\uFE0F)/gu;
const MULTI_SPLIT_RE = /(?<!https:|http:)\/\//i;
const UNICODE_WS_RE = /[\p{Z}\s]/u;

function isLooseSpace(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code <= 0x20 || code === 133 || UNICODE_WS_RE.test(ch);
}

/** Trim spasi ASCII, control char <= 0x20, NEL (133), dan spasi Unicode. */
export function trimText(str: string): string {
  const s = String(str).trim();
  if (s === '') return s;
  let start = 0;
  let end = s.length;
  while (start < end && isLooseSpace(s[start])) start++;
  while (end > start && isLooseSpace(s[end - 1])) end--;
  return start === 0 && end === s.length ? s : s.slice(start, end);
}

/**
 * Normalisasi pesan sebelum pencocokan:
 * NFKD + buang diakritik (bila ignoreAccents), rapikan spasi ganda,
 * dan buang modifier emoji (skin-tone, ZWJ, VS16).
 */
export function normalizeText(str: string, opts: NormalizeOptions = {}): string {
  const { ignoreAccents = true } = opts;
  let s = String(str);
  if (ignoreAccents) {
    s = s.normalize('NFKD').replace(DIACRITICS_RE, '').trim();
  }
  return s.replace(MULTI_SPACE_RE, ' ').replace(EMOJI_MOD_RE, '');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Kompilasi pola wildcard '*': '*' -> '.*', sisanya literal, full-match (?s)(?i). */
export function compileWildcard(pattern: string): RegExp {
  const parts = String(pattern).split('*').map(escapeRegExp);
  return new RegExp(`^(?:${parts.join('.*')})$`, 'is');
}

/** Cocokkan satu pola wildcard '*' secara full-match (?s)(?i). */
export function matchWildcard(pattern: string, text: string): boolean {
  return compileWildcard(pattern).test(String(text));
}

/** Pisah pola multi-kondisi dengan '//' tanpa memotong 'http://' atau 'https://'. */
export function splitMultiPattern(pattern: string): string[] {
  return String(pattern)
    .split(MULTI_SPLIT_RE)
    .map((p) => p.trim())
    .filter((p) => p !== '');
}

/** Cocokkan multi-pola wildcard (dipisah '//'); true bila salah satu cocok full-match. */
export function matchMultiWildcard(ruleText: string, incomingText: string): boolean {
  const target = String(incomingText);
  for (const part of splitMultiPattern(ruleText)) {
    try {
      if (compileWildcard(part).test(target)) return true;
    } catch {
      continue;
    }
  }
  return false;
}

/**
 * Jarak Levenshtein berbatas (bounded).
 * - threshold = null: hitung jarak penuh
 * - threshold >= 0: kembalikan -1 jika jarak melebihi threshold
 */
export function boundedLevenshtein(
  a: string,
  b: string,
  threshold: number | null
): number {
  let s1 = String(a);
  let s2 = String(b);

  if (threshold == null) {
    let len1 = s1.length;
    let len2 = s2.length;
    if (len1 === 0) return len2;
    if (len2 === 0) return len1;
    if (len1 > len2) {
      [s1, s2] = [s2, s1];
      [len1, len2] = [len2, len1];
    }
    const prev = new Array<number>(len1 + 1);
    for (let i = 0; i <= len1; i++) prev[i] = i;
    for (let j = 1; j <= len2; j++) {
      const ch2 = s2[j - 1];
      let corner = prev[0];
      prev[0] = j;
      for (let i = 1; i <= len1; i++) {
        const upper = prev[i];
        const cost = s1[i - 1] === ch2 ? 0 : 1;
        prev[i] = Math.min(Math.min(prev[i - 1] + 1, prev[i] + 1), corner + cost);
        corner = upper;
      }
    }
    return prev[len1];
  }

  const t = Math.trunc(threshold);
  if (t < 0) throw new RangeError('Threshold must not be negative');

  let len1 = s1.length;
  let len2 = s2.length;
  if (len1 === 0) return len2 <= t ? len2 : -1;
  if (len2 === 0) return len1 <= t ? len1 : -1;
  if (len1 > len2) {
    [s1, s2] = [s2, s1];
    [len1, len2] = [len2, len1];
  }
  if (len2 - len1 > t) return -1;

  let prev = new Array<number>(len1 + 1).fill(Number.MAX_SAFE_INTEGER);
  let curr = new Array<number>(len1 + 1).fill(Number.MAX_SAFE_INTEGER);
  const stripe = Math.min(len1, t) + 1;
  for (let i = 0; i < stripe; i++) prev[i] = i;

  for (let j = 1; j <= len2; j++) {
    const ch2 = s2[j - 1];
    curr[0] = j;
    const lo = Math.max(1, j - t);
    const hi = Math.min(len1, j + t);
    if (lo > 1) curr[lo - 1] = Number.MAX_SAFE_INTEGER;
    let rowMin = Number.MAX_SAFE_INTEGER;
    for (let i = lo; i <= hi; i++) {
      if (s1[i - 1] === ch2) {
        curr[i] = prev[i - 1];
      } else {
        curr[i] = Math.min(Math.min(curr[i - 1], prev[i]), prev[i - 1]) + 1;
      }
      if (curr[i] < rowMin) rowMin = curr[i];
    }
    if (rowMin > t) return -1;
    [prev, curr] = [curr, prev];
  }
  const dist = prev[len1];
  return dist > t ? -1 : dist;
}

/** Hitung batas jarak edit maksimum dari confidence (0..100, default 50). */
export function similarityThreshold(maxLen: number, confidence = 50): number {
  const clamped = Math.min(100, Math.max(0, confidence));
  return Math.trunc(maxLen - (clamped / 100) * maxLen);
}

/**
 * Skor kemiripan 0..100 (ambil nilai tertinggi dari sub-pola dipisah '//').
 * Mengembalikan -1 bila rulePattern kosong.
 */
export function similarityScore(
  rulePattern: string,
  incomingText: string,
  opts: NormalizeOptions = {}
): number {
  const target = normalizeText(incomingText, opts).toLowerCase();
  let best = -1;
  for (const part of splitMultiPattern(rulePattern)) {
    const a = normalizeText(part, opts).toLowerCase();
    const maxLen = Math.max(a.length, target.length);
    if (maxLen === 0) {
      best = Math.max(best, 100);
      continue;
    }
    const dist = boundedLevenshtein(a, target, null);
    best = Math.max(best, Math.trunc(((maxLen - dist) * 100) / maxLen));
  }
  return best;
}

/** Validasi pola RegEx untuk mode 'regex'. Mengembalikan pesan error atau null bila valid. */
export function validateRegexPattern(pattern: string): string | null {
  try {
    new RegExp(`^(?:${pattern})$`, 'is');
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * Cocokkan teks pesan masuk terhadap pola sesuai mode rule.
 * - 'exact': sama persis (case-insensitive + normalisasi)
 * - 'similar': kemiripan Levenshtein berbatas (mendukung multi-pola '//')
 * - 'pattern': wildcard '*' full-match (?s)(?i) (mendukung multi-pola '//')
 * - 'regex': RegEx mentah full-match (?s)(?i) (pola invalid -> false)
 */
export function matchText(
  text: string,
  pattern: string,
  mode: MatchModeId,
  opts: MatchOptions = {}
): boolean {
  const { similarityConfidence = 50, ignoreAccents = true, precompiled = null } = opts;

  switch (mode) {
    case 'exact': {
      const t = normalizeText(text, { ignoreAccents }).toLowerCase();
      const p = normalizeText(pattern, { ignoreAccents }).toLowerCase();
      return t === p;
    }
    case 'similar': {
      const t = normalizeText(text, { ignoreAccents }).toLowerCase();
      const parts = splitMultiPattern(pattern);
      if (parts.length === 0) return t.length === 0;
      for (const rawPart of parts) {
        const p = normalizeText(rawPart, { ignoreAccents }).toLowerCase();
        const maxLen = Math.max(t.length, p.length);
        if (maxLen === 0) return true;
        const threshold = similarityThreshold(maxLen, similarityConfidence);
        if (boundedLevenshtein(t, p, threshold) !== -1) return true;
      }
      return false;
    }
    case 'pattern': {
      const t = normalizeText(text, { ignoreAccents });
      if (precompiled) return precompiled.test(t);
      const parts = splitMultiPattern(pattern);
      for (const rawPart of parts) {
        const p = normalizeText(rawPart, { ignoreAccents });
        try {
          if (compileWildcard(p).test(t)) return true;
        } catch {
          continue;
        }
      }
      return false;
    }
    case 'regex': {
      try {
        const re = precompiled ?? new RegExp(`^(?:${pattern})$`, 'is');
        return re.test(String(text));
      } catch {
        return false;
      }
    }
  }
}

/** Cocokkan teks pesan masuk terhadap `rule.match` (mendukung 'all' & 'specific'). */
export function matchRule(
  text: string,
  match: StoredRule['match'],
  opts: MatchOptions = {}
): boolean {
  if (match.type === 'all') return true;
  return matchText(text, match.text, match.mode, opts);
}

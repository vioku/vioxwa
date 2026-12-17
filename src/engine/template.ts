// Substitusi template {{variable}} untuk balasan teks & header API.
// Urutan resolusi:
//   1. Variabel pesan (name, phone, message)
//   2. Custom variable milik user
//   3. System variable generatif (tanggal, waktu, random)
//   4. Jika tidak dikenal, pertahankan {{...}} apa adanya.

import { normalizeVariableName, type CustomVariable } from '../storage/variables.ts';
import type { NormalizedMessage } from '../types.ts';
import { resolveSystemVariable } from './systemVars.ts';

const PLACEHOLDER_RE = /\{\{\s*([^{}\s]+)\s*\}\}/g;

export function renderTemplate(
  template: string,
  msg: Pick<NormalizedMessage, 'name' | 'phone' | 'text'>,
  customVars: CustomVariable[] = [],
  now: Date = new Date()
): string {
  const customMap = new Map<string, string>();
  for (const v of customVars) {
    const key = normalizeVariableName(v.name);
    if (key) customMap.set(key, v.value);
  }

  return template.replace(PLACEHOLDER_RE, (full, rawName: string) => {
    const key = rawName.trim();
    if (key === 'name') return msg.name;
    if (key === 'phone') return msg.phone;
    if (key === 'message') return msg.text;

    const customVal = customMap.get(normalizeVariableName(key));
    if (customVal !== undefined) return customVal;

    const sysVal = resolveSystemVariable(key, now);
    if (sysVal !== undefined) return sysVal;

    return full;
  });
}

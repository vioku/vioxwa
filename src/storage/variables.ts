// Variables storage — chrome.storage.local ONLY, tanpa fallback/mirror.
export interface CustomVariable {
  id: string;
  name: string;
  value: string;
  createdAt: number;
}

export interface SystemVariable {
  name: string;
  description: string;
  example: string;
  group: string;
  /** Contoh pemakaian konkret utk entry berpola (mis. 'rand_abc_lower_8'). */
  sample?: string;
}

export const SYSTEM_VARIABLES: SystemVariable[] = [
  { name: 'name', description: 'Sender name', example: 'Budi', group: 'General' },
  {
    name: 'phone',
    description: 'Sender phone number',
    example: '62812xxxxxxx',
    group: 'General',
  },
  {
    name: 'message',
    description: 'Incoming message text',
    example: 'Halo kak!',
    group: 'General',
  },
  // --- Date ---
  { name: 'month', description: 'Month with leading zeros', example: '01', group: 'Date' },
  { name: 'month_short', description: 'Month without leading zeros', example: '1', group: 'Date' },
  { name: 'month_name', description: 'Full month name', example: 'January', group: 'Date' },
  { name: 'month_name_short', description: 'Abbreviated month name', example: 'Jan', group: 'Date' },
  { name: 'day_of_month', description: 'Day of month with leading zeros', example: '05', group: 'Date' },
  { name: 'day_of_month_short', description: 'Day of month without leading zeros', example: '5', group: 'Date' },
  { name: 'day_of_week', description: 'Day of week, Monday is 1', example: '3', group: 'Date' },
  { name: 'day_of_week_short', description: 'Day of week without padding', example: '3', group: 'Date' },
  { name: 'day_name', description: 'Full day name', example: 'Wednesday', group: 'Date' },
  { name: 'day_name_short', description: 'Abbreviated day name', example: 'Wed', group: 'Date' },
  { name: 'day_of_year', description: 'Day of year with leading zeros', example: '005', group: 'Date' },
  { name: 'day_of_year_short', description: 'Day of year without leading zeros', example: '5', group: 'Date' },
  { name: 'week_of_year', description: 'ISO week number with leading zeros', example: '01', group: 'Date' },
  { name: 'week_of_year_short', description: 'ISO week number without leading zeros', example: '1', group: 'Date' },
  { name: 'year', description: 'Full year', example: '2026', group: 'Date' },
  { name: 'year_short', description: 'Two-digit year', example: '26', group: 'Date' },
  { name: 'date', description: 'Date in ISO format (YYYY-MM-DD)', example: '2026-12-17', group: 'Date' },
  { name: 'date_short', description: 'Short date (D/M/YYYY)', example: '17/12/2026', group: 'Date' },
  { name: 'date_long', description: 'Long date', example: '17 December 2026', group: 'Date' },
  { name: 'date_full', description: 'Full date with weekday', example: 'Thursday, 17 December 2026', group: 'Date' },
  { name: 'month_year', description: 'Month and year', example: 'December 2026', group: 'Date' },
  { name: 'month_year_short', description: 'Month and year as MM/YYYY', example: '12/2026', group: 'Date' },
  // --- Time ---
  { name: 'am_pm', description: 'AM or PM', example: 'PM', group: 'Time' },
  { name: 'hour', description: 'Hour in 12-hour format with leading zeros', example: '02', group: 'Time' },
  { name: 'hour_short', description: 'Hour in 12-hour format', example: '2', group: 'Time' },
  { name: 'hour_of_day', description: 'Hour in 24-hour format with leading zeros', example: '14', group: 'Time' },
  { name: 'hour_of_day_short', description: 'Hour in 24-hour format', example: '14', group: 'Time' },
  { name: 'minute', description: 'Minutes with leading zeros', example: '05', group: 'Time' },
  { name: 'minute_short', description: 'Minutes without leading zeros', example: '5', group: 'Time' },
  { name: 'second', description: 'Seconds with leading zeros', example: '09', group: 'Time' },
  { name: 'second_short', description: 'Seconds without leading zeros', example: '9', group: 'Time' },
  { name: 'millisecond', description: 'Milliseconds with leading zeros', example: '042', group: 'Time' },
  { name: 'millisecond_short', description: 'Milliseconds without leading zeros', example: '42', group: 'Time' },
  { name: 'time_HH_mm_ss', description: 'Time as HH:MM:SS (24-hour)', example: '14:05:09', group: 'Time' },
  { name: 'time_hh_mm_ss', description: 'Time as hh:MM:SS (12-hour)', example: '02:05:09', group: 'Time' },
  { name: 'time_HH_mm', description: 'Time as HH:MM (24-hour)', example: '14:05', group: 'Time' },
  { name: 'time_hh_mm', description: 'Time as hh:MM (12-hour)', example: '02:05', group: 'Time' },
  { name: 'time_H_mm_ss', description: 'Time as H:MM:SS, no leading zero (24-hour)', example: '9:05:09', group: 'Time' },
  { name: 'time_h_mm_ss', description: 'Time as h:MM:SS, no leading zero (12-hour)', example: '2:05:09', group: 'Time' },
  { name: 'time_H_mm', description: 'Time as H:MM, no leading zero (24-hour)', example: '9:05', group: 'Time' },
  { name: 'time_h_mm', description: 'Time as h:MM, no leading zero (12-hour)', example: '2:05', group: 'Time' },
  { name: 'time', description: 'Current time', example: '14:05:09', group: 'Time' },
  { name: 'time_short', description: 'Current time as HH:MM (24-hour)', example: '14:05', group: 'Time' },
  { name: 'time_12h', description: 'Time with seconds and AM/PM', example: '02:05:09 PM', group: 'Time' },
  // --- Date & Time ---
  { name: 'datetime', description: 'Date and time', example: '2026-12-17 14:05:09', group: 'Date & Time' },
  { name: 'datetime_iso', description: 'ISO 8601 datetime with timezone', example: '2026-12-17T14:05:09+07:00', group: 'Date & Time' },
  { name: 'datetime_full', description: 'Full date and time with weekday', example: 'Thursday, 17 December 2026 14:05:09', group: 'Date & Time' },
  { name: 'timestamp', description: 'Unix timestamp in seconds', example: '1797491109', group: 'Date & Time' },
  { name: 'timestamp_ms', description: 'Unix timestamp in milliseconds', example: '1797491109000', group: 'Date & Time' },
  // --- Relative Date ---
  { name: 'tomorrow_date', description: "Tomorrow's date (YYYY-MM-DD)", example: '2026-12-18', group: 'Relative Date' },
  { name: 'tomorrow_date_full', description: "Tomorrow's full date", example: 'Friday, 18 December 2026', group: 'Relative Date' },
  { name: 'tomorrow_day_of_month', description: "Tomorrow's day of month", example: '18', group: 'Relative Date' },
  { name: 'tomorrow_day_name', description: "Tomorrow's day name", example: 'Friday', group: 'Relative Date' },
  { name: 'tomorrow_month', description: "Tomorrow's month", example: '12', group: 'Relative Date' },
  { name: 'tomorrow_year', description: "Tomorrow's year", example: '2026', group: 'Relative Date' },
  { name: 'yesterday_date', description: "Yesterday's date (YYYY-MM-DD)", example: '2026-12-16', group: 'Relative Date' },
  { name: 'yesterday_date_full', description: "Yesterday's full date", example: 'Wednesday, 16 December 2026', group: 'Relative Date' },
  { name: 'yesterday_day_of_month', description: "Yesterday's day of month", example: '16', group: 'Relative Date' },
  { name: 'yesterday_day_name', description: "Yesterday's day name", example: 'Wednesday', group: 'Relative Date' },
  { name: 'yesterday_month', description: "Yesterday's month", example: '12', group: 'Relative Date' },
  { name: 'yesterday_year', description: "Yesterday's year", example: '2026', group: 'Relative Date' },
  // --- Random ---
  { name: 'rand_abc_lower_N', description: 'Random a-z (length). Generate random lowercase letters with a custom length.', example: 'xkqzmpva', sample: 'rand_abc_lower_8', group: 'Random' },
  { name: 'rand_abc_upper_N', description: 'Random A-Z (length). Generate random uppercase letters with a custom length.', example: 'XKQZMPVA', sample: 'rand_abc_upper_8', group: 'Random' },
  { name: 'rand_abcnum_lower_N', description: 'Random a-z, 0-9 (length). Generate random lowercase letters and digits with a custom length.', example: 'xk4q9m2a', sample: 'rand_abcnum_lower_8', group: 'Random' },
  { name: 'rand_abcnum_upper_N', description: 'Random A-Z, 0-9 (length). Generate random uppercase letters and digits with a custom length.', example: 'XK4Q9M2A', sample: 'rand_abcnum_upper_8', group: 'Random' },
  { name: 'rand_abc_N', description: 'Random A-Z, a-z (length). Generate random uppercase and lowercase letters with a custom length.', example: 'XkQzMpVa', sample: 'rand_abc_8', group: 'Random' },
  { name: 'rand_abcnum_N', description: 'Random A-Z, a-z, 0-9 (length). Generate random letters and digits with a custom length.', example: 'Xk4Q9m2A', sample: 'rand_abcnum_8', group: 'Random' },
  { name: 'rand_grawllx_N', description: 'Random Grawlix (length). Generate random punctuation and symbols with a custom length.', example: '@#%&*!?$', sample: 'rand_grawllx_8', group: 'Random' },
  { name: 'rand_ascii_N', description: 'Random ASCII (length). Generate printable ASCII characters (33-126) with a custom length.', example: 'aB3$x9!Q', sample: 'rand_ascii_32', group: 'Random' },
  { name: 'rand_num_MIN_MAX_length', description: 'Random Number (min, max, length). Each digit is selected from the inclusive min-max range.', example: '48291736', sample: 'rand_num_1_9_8', group: 'Random' },
  { name: 'rand_password_length', description: 'Random Password (length). Generate a secure password with uppercase, lowercase, digits, and symbols.', example: 'Kx7#mQ2$pL9!', sample: 'rand_password_16', group: 'Random' },
];

import { VARIABLES_KEY as KEY } from './keys.ts';

function store() {
  try {
    return chrome?.storage?.local;
  } catch {
    return undefined;
  }
}

function sanitize(v: unknown): CustomVariable[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (e): e is CustomVariable =>
      !!e &&
      typeof (e as CustomVariable).id === 'string' &&
      typeof (e as CustomVariable).name === 'string' &&
      typeof (e as CustomVariable).value === 'string' &&
      typeof (e as CustomVariable).createdAt === 'number'
  );
}

/** Nama variabel: huruf kecil, angka, underscore. */
export function normalizeVariableName(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_');
}

export function loadVariables(): Promise<CustomVariable[]> {
  const s = store();
  if (!s) return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      s.get({ [KEY]: [] }, (d: any) => {
        resolve(sanitize(d?.[KEY]));
      });
    } catch {
      resolve([]);
    }
  });
}

export function saveVariables(vars: CustomVariable[]): Promise<void> {
  const s = store();
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      s.set({ [KEY]: vars }, () => resolve());
    } catch {
      resolve();
    }
  });
}

// Engine system variable generatif: resolve nama variabel jadi nilai live.
// Murni + sinkron + tanpa state: dipakai untuk contoh live di UI dan
// (nanti) substitusi {{...}} saat bot reply. Tanpa library tanggal —
// cukup Date native + crypto.getRandomValues.

const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const pad2 = (n: number): string => String(n).padStart(2, '0');
const pad3 = (n: number): string => String(n).padStart(3, '0');
const hour12 = (h: number): number => (h % 12 === 0 ? 12 : h % 12);
const isPM = (d: Date): boolean => d.getHours() >= 12;

function shiftDays(d: Date, n: number): Date {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + n,
    d.getHours(),
    d.getMinutes(),
    d.getSeconds(),
    d.getMilliseconds()
  );
}

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 1).getTime();
  return Math.floor((d.getTime() - start) / 86400000) + 1;
}

function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3);
  const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const fday = (first.getUTCDay() + 6) % 7;
  first.setUTCDate(first.getUTCDate() - fday + 3);
  return 1 + Math.round((t.getTime() - first.getTime()) / 604800000);
}

function tzOffset(d: Date): string {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return `${sign}${pad2(Math.floor(a / 60))}:${pad2(a % 60)}`;
}

const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const dateShort = (d: Date): string => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
const dateLong = (d: Date): string => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const timeHMS = (d: Date): string =>
  `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

type Resolver = (d: Date) => string;

const STATIC: Record<string, Resolver> = {
  month: (d) => pad2(d.getMonth() + 1),
  month_short: (d) => String(d.getMonth() + 1),
  month_name: (d) => MONTHS[d.getMonth()],
  month_name_short: (d) => MONTHS_SHORT[d.getMonth()],
  day_of_month: (d) => pad2(d.getDate()),
  day_of_month_short: (d) => String(d.getDate()),
  day_of_week: (d) => pad2(((d.getDay() + 6) % 7) + 1),
  day_of_week_short: (d) => String(((d.getDay() + 6) % 7) + 1),
  day_name: (d) => DAYS[d.getDay()],
  day_name_short: (d) => DAYS_SHORT[d.getDay()],
  day_of_year: (d) => pad3(dayOfYear(d)),
  day_of_year_short: (d) => String(dayOfYear(d)),
  week_of_year: (d) => pad2(isoWeek(d)),
  week_of_year_short: (d) => String(isoWeek(d)),
  year: (d) => String(d.getFullYear()).padStart(4, '0'),
  year_short: (d) => pad2(d.getFullYear() % 100),
  am_pm: (d) => (isPM(d) ? 'PM' : 'AM'),
  hour: (d) => pad2(hour12(d.getHours())),
  hour_short: (d) => String(hour12(d.getHours())),
  hour_of_day: (d) => pad2(d.getHours()),
  hour_of_day_short: (d) => String(d.getHours()),
  minute: (d) => pad2(d.getMinutes()),
  minute_short: (d) => String(d.getMinutes()),
  second: (d) => pad2(d.getSeconds()),
  second_short: (d) => String(d.getSeconds()),
  millisecond: (d) => pad3(d.getMilliseconds()),
  millisecond_short: (d) => String(d.getMilliseconds()),
  time_HH_mm_ss: (d) => timeHMS(d),
  time_hh_mm_ss: (d) =>
    `${pad2(hour12(d.getHours()))}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`,
  time_HH_mm: (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  time_hh_mm: (d) => `${pad2(hour12(d.getHours()))}:${pad2(d.getMinutes())}`,
  time_H_mm_ss: (d) => `${d.getHours()}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`,
  time_h_mm_ss: (d) => `${hour12(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`,
  time_H_mm: (d) => `${d.getHours()}:${pad2(d.getMinutes())}`,
  time_h_mm: (d) => `${hour12(d.getHours())}:${pad2(d.getMinutes())}`,
  date: (d) => isoDate(d),
  date_short: (d) => dateShort(d),
  date_long: (d) => dateLong(d),
  date_full: (d) => `${DAYS[d.getDay()]}, ${dateLong(d)}`,
  time: (d) => timeHMS(d),
  time_short: (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  time_12h: (d) =>
    `${pad2(hour12(d.getHours()))}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} ${isPM(d) ? 'PM' : 'AM'}`,
  datetime: (d) => `${isoDate(d)} ${timeHMS(d)}`,
  datetime_iso: (d) => `${isoDate(d)}T${timeHMS(d)}${tzOffset(d)}`,
  datetime_full: (d) => `${DAYS[d.getDay()]}, ${dateLong(d)} ${timeHMS(d)}`,
  month_year: (d) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
  month_year_short: (d) => `${pad2(d.getMonth() + 1)}/${d.getFullYear()}`,
  timestamp: (d) => String(Math.floor(d.getTime() / 1000)),
  timestamp_ms: (d) => String(d.getTime()),
  tomorrow_date: (d) => isoDate(shiftDays(d, 1)),
  tomorrow_date_full: (d) => {
    const t = shiftDays(d, 1);
    return `${DAYS[t.getDay()]}, ${dateLong(t)}`;
  },
  tomorrow_day_of_month: (d) => pad2(shiftDays(d, 1).getDate()),
  tomorrow_day_name: (d) => DAYS[shiftDays(d, 1).getDay()],
  tomorrow_month: (d) => pad2(shiftDays(d, 1).getMonth() + 1),
  tomorrow_year: (d) => String(shiftDays(d, 1).getFullYear()),
  yesterday_date: (d) => isoDate(shiftDays(d, -1)),
  yesterday_date_full: (d) => {
    const t = shiftDays(d, -1);
    return `${DAYS[t.getDay()]}, ${dateLong(t)}`;
  },
  yesterday_day_of_month: (d) => pad2(shiftDays(d, -1).getDate()),
  yesterday_day_name: (d) => DAYS[shiftDays(d, -1).getDay()],
  yesterday_month: (d) => pad2(shiftDays(d, -1).getMonth() + 1),
  yesterday_year: (d) => String(shiftDays(d, -1).getFullYear()),
};

// --- Random generatif (crypto.getRandomValues, bukan Math.random) ---

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*';
const PRINTABLE_ASCII: string = (() => {
  let s = '';
  for (let i = 33; i <= 126; i++) s += String.fromCharCode(i);
  return s;
})();

function secureInt(bound: number): number {
  if (bound <= 0) return 0;
  const range = 4294967296;
  const limit = range - (range % bound);
  const a = new Uint32Array(1);
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= limit);
  return a[0] % bound;
}

function randFrom(chars: string, len: number): string {
  if (!chars.length || len <= 0) return '';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[secureInt(chars.length)];
  return out;
}

const MAX_LEN = 256;

function clampLen(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(0, Math.floor(n)), MAX_LEN);
}

interface PatternRule {
  re: RegExp;
  gen: (m: RegExpMatchArray) => string;
}

const PATTERNS: PatternRule[] = [
  {
    re: /^rand_num_(\d+)_(\d+)_(\d+)$/,
    gen: (m) => {
      const lo = Math.min(Math.max(parseInt(m[1], 10), 0), 9);
      const hi = Math.min(Math.max(parseInt(m[2], 10), 0), 9);
      const len = clampLen(parseInt(m[3], 10));
      const [a, b] = lo <= hi ? [lo, hi] : [hi, lo];
      let out = '';
      for (let i = 0; i < len; i++) out += String(a + secureInt(b - a + 1));
      return out;
    },
  },
  {
    re: /^rand_password_(\d+)$/,
    gen: (m) => randFrom(UPPER + LOWER + DIGITS + SYMBOLS, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_ascii_(\d+)$/,
    gen: (m) => randFrom(PRINTABLE_ASCII, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_grawllx_(\d+)$/,
    gen: (m) => randFrom(SYMBOLS, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_abcnum_lower_(\d+)$/,
    gen: (m) => randFrom(LOWER + DIGITS, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_abcnum_upper_(\d+)$/,
    gen: (m) => randFrom(UPPER + DIGITS, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_abc_lower_(\d+)$/,
    gen: (m) => randFrom(LOWER, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_abc_upper_(\d+)$/,
    gen: (m) => randFrom(UPPER, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_abcnum_(\d+)$/,
    gen: (m) => randFrom(UPPER + LOWER + DIGITS, clampLen(parseInt(m[1], 10))),
  },
  {
    re: /^rand_abc_(\d+)$/,
    gen: (m) => randFrom(UPPER + LOWER, clampLen(parseInt(m[1], 10))),
  },
];

/**
 * Resolve nama variabel jadi nilai live.
 * Mengembalikan undefined kalau nama tidak dikenal atau argumen tidak valid
 * (pemanggil pakai fallback, mis. contoh statis).
 */
export function resolveSystemVariable(name: string, now: Date = new Date()): string | undefined {
  const fn = STATIC[name];
  if (fn) {
    try {
      return fn(now);
    } catch {
      return undefined;
    }
  }
  for (const p of PATTERNS) {
    const m = name.match(p.re);
    if (m) {
      try {
        return p.gen(m);
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

import { Language, LOCALE_MAP } from '../i18n/types';
import { t, TranslationKey } from '../i18n/core';

export const SUPPORTED_TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'America/Mexico_City',
  'Europe/Madrid',
  'Europe/London',
  'UTC',
] as const;

export type SupportedTimezone = (typeof SUPPORTED_TIMEZONES)[number];

let activeTimezone: string = 'America/New_York';

export function normalizeTimezone(raw: string | null | undefined): string {
  if (!raw) return 'America/New_York';
  const candidate = raw.trim().split(/\s+/)[0] || '';
  if (!candidate) return 'America/New_York';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'America/New_York';
  }
}

export function setActiveTimezone(tz: string | null | undefined): string {
  activeTimezone = normalizeTimezone(tz);
  return activeTimezone;
}

export function getActiveTimezone(): string {
  return activeTimezone;
}

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday .. 6 = Saturday
}

const WEEKDAY_TOKEN_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getZonedDateParts(
  d: Date | string,
  tz: string = activeTimezone
): ZonedDateParts {
  const dt = typeof d === 'string' ? new Date(d) : d;
  const zone = normalizeTimezone(tz);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(dt);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  const rawHour = Number(map.hour || 0);
  return {
    year: Number(map.year || dt.getUTCFullYear()),
    month: Number(map.month || dt.getUTCMonth() + 1),
    day: Number(map.day || dt.getUTCDate()),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(map.minute || 0),
    second: Number(map.second || 0),
    weekday: WEEKDAY_TOKEN_TO_INDEX[map.weekday || 'Sun'] ?? dt.getDay(),
  };
}

export function dateKey(d: Date, tz: string = activeTimezone): string {
  const { year, month, day } = getZonedDateParts(d, tz);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function addDaysKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const next = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days, 12, 0, 0));
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(next.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function minutesBetween(aIso: string, bIso: string): number {
  return Math.round((new Date(bIso).getTime() - new Date(aIso).getTime()) / 60000);
}

export function formatClock(
  d: Date | string,
  lang: Language = 'en',
  tz: string = activeTimezone
): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleTimeString(LOCALE_MAP[lang], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: normalizeTimezone(tz),
  });
}

export function formatDateShort(
  d: Date | string,
  lang: Language = 'en',
  tz: string = activeTimezone
): string {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, (m || 1) - 1, day || 1, 12, 0, 0));
    return utcDate.toLocaleDateString(LOCALE_MAP[lang], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  }
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleDateString(LOCALE_MAP[lang], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: normalizeTimezone(tz),
  });
}

export function formatDateFull(
  d: Date | string,
  lang: Language = 'en',
  tz: string = activeTimezone
): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleDateString(LOCALE_MAP[lang], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: normalizeTimezone(tz),
  });
}

export function formatMonthDay(
  d: Date | string,
  lang: Language = 'en',
  tz: string = activeTimezone
): string {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, (m || 1) - 1, day || 1, 12, 0, 0));
    return utcDate.toLocaleDateString(LOCALE_MAP[lang], {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  }
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleDateString(LOCALE_MAP[lang], {
    month: 'short',
    day: 'numeric',
    timeZone: normalizeTimezone(tz),
  });
}

export function formatTimeZoneDateTime(
  d: Date | string,
  lang: Language = 'en',
  tz: string = activeTimezone
): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleString(LOCALE_MAP[lang], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: normalizeTimezone(tz),
  });
}

export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatHHMM(hhmm: string, lang: Language = 'en'): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(Date.UTC(2026, 0, 1, h || 0, m || 0, 0, 0));
  return d.toLocaleTimeString(LOCALE_MAP[lang], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

export function formatHourLabel(hour24: number, lang: Language = 'en'): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (lang === 'es' || lang === 'pt') {
    return `${h}h`;
  }
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

export function formatHourGridCompact(hour24: number, lang: Language = 'en'): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (lang === 'es' || lang === 'pt') {
    return `${h}h`;
  }
  if (h === 0) return '12a';
  if (h < 12) return `${h}a`;
  if (h === 12) return '12p';
  return `${h - 12}p`;
}

const WEEKDAY_SHORT_KEYS: TranslationKey[] = [
  'time.sun',
  'time.mon',
  'time.tue',
  'time.wed',
  'time.thu',
  'time.fri',
  'time.sat',
];

const WEEKDAY_FULL_KEYS: TranslationKey[] = [
  'time.sunday',
  'time.monday',
  'time.tuesday',
  'time.wednesday',
  'time.thursday',
  'time.friday',
  'time.saturday',
];

export function formatWeekdayShort(dayIdx: number, lang: Language = 'en'): string {
  const key = WEEKDAY_SHORT_KEYS[((dayIdx % 7) + 7) % 7];
  return t(lang, key);
}

export function formatWeekdayFull(dayIdx: number, lang: Language = 'en'): string {
  const key = WEEKDAY_FULL_KEYS[((dayIdx % 7) + 7) % 7];
  return t(lang, key);
}

export function daysSince2025(key: string): number {
  const base = Date.UTC(2025, 0, 1);
  const [y, m, d] = key.split('-').map(Number);
  const target = Date.UTC(y, (m || 1) - 1, d || 1);
  return Math.round((target - base) / 86400000);
}

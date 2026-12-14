import { Language, LOCALE_MAP } from '../i18n/types';
import { t, TranslationKey } from '../i18n/core';

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function addDaysKey(key: string, days: number): string {
  return dateKey(addDays(parseDateKey(key), days));
}

export function minutesBetween(aIso: string, bIso: string): number {
  return Math.round((new Date(bIso).getTime() - new Date(aIso).getTime()) / 60000);
}

export function formatClock(d: Date | string, lang: Language = 'en'): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toLocaleTimeString(LOCALE_MAP[lang], { hour: 'numeric', minute: '2-digit' });
}

export function formatDateShort(d: Date | string, lang: Language = 'en'): string {
  const dt = typeof d === 'string' ? parseDateKey(d) : d;
  return dt.toLocaleDateString(LOCALE_MAP[lang], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthDay(d: Date | string, lang: Language = 'en'): string {
  const dt = typeof d === 'string' ? parseDateKey(d) : d;
  return dt.toLocaleDateString(LOCALE_MAP[lang], { month: 'short', day: 'numeric' });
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
  const d = new Date(2026, 0, 1, h || 0, m || 0, 0, 0);
  return d.toLocaleTimeString(LOCALE_MAP[lang], { hour: 'numeric', minute: '2-digit' });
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

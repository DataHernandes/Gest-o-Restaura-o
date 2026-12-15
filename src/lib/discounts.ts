import { DiscountRule, MenuItem, Order } from '../types';
import { Language } from '../i18n/types';
import { t, translateDiscountRuleName } from '../i18n/core';
import {
  dateKey,
  formatHHMM,
  formatMonthDay,
  formatWeekdayFull,
  formatWeekdayShort,
  getZonedDateParts,
  parseHHMM,
} from './time';
import { formatCents, formatDollarsWhole } from './totals';

export function formatDaysShort(days: number[], lang: Language = 'en'): string {
  if (days.length === 0 || days.length === 7) return t(lang, 'time.everyDay');
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join(',') === '1,2,3,4,5') return t(lang, 'time.monFri');
  if (sorted.join(',') === '0,6') return t(lang, 'time.satSun');
  if (sorted.join(',') === '4,5,6') return t(lang, 'time.thuSat');
  return sorted.map((d) => formatWeekdayShort(d, lang)).join(', ');
}

function formatDaysFull(days: number[], lang: Language = 'en'): string {
  const sorted = [...days].sort((a, b) => a - b);
  // Put Saturday before Sunday if weekend
  const ordered = sorted.join(',') === '0,6' ? [6, 0] : sorted;
  const names = ordered.map((d) => formatWeekdayFull(d, lang));
  if (names.length === 1) return names[0];
  const andWord = t(lang, 'time.and');
  if (names.length === 2) return `${names[0]} ${andWord} ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} ${andWord} ${names[names.length - 1]}`;
}

export function activeScheduledRules(rules: DiscountRule[], now: Date): DiscountRule[] {
  const zoned = getZonedDateParts(now);
  const day = zoned.weekday;
  const nowMin = zoned.hour * 60 + zoned.minute;

  return rules.filter((r) => {
    if (!r.active || r.trigger !== 'scheduled') return false;
    if (r.days.length > 0 && !r.days.includes(day)) return false;
    if (!r.startTime || !r.endTime) return false;
    const startMin = parseHHMM(r.startTime);
    const endMin = parseHHMM(r.endTime);
    return nowMin >= startMin && nowMin < endMin;
  });
}

export function scheduledRuleMatchesItem(rule: DiscountRule, item: MenuItem): boolean {
  if (rule.scope === 'category') {
    return rule.categoryIds.includes(item.category);
  }
  if (rule.scope === 'item') {
    return rule.itemIds.includes(item.id);
  }
  return false;
}

export function scheduledRuleForItem(
  rules: DiscountRule[],
  item: MenuItem,
  now: Date
): DiscountRule | null {
  const active = activeScheduledRules(rules, now).filter((r) =>
    scheduledRuleMatchesItem(r, item)
  );
  if (active.length === 0) return null;

  const saving = (r: DiscountRule) =>
    r.kind === 'percent'
      ? Math.round((item.priceCents * r.value) / 100)
      : Math.min(item.priceCents, r.value);

  active.sort((a, b) => {
    const diff = saving(b) - saving(a);
    if (diff !== 0) return diff;
    return a.createdAt.localeCompare(b.createdAt);
  });
  return active[0];
}

export function scheduledRuleLabel(rule: DiscountRule, lang: Language = 'en'): string {
  const hh = t(lang, 'common.happyHour');
  if (rule.id === 'hh-drinks') return `${hh} ${rule.value}%`;
  if (rule.id === 'hh-bites') {
    if (rule.kind === 'amount') {
      const amtStr = rule.value % 100 === 0 ? formatDollarsWhole(rule.value) : formatCents(rule.value);
      return lang === 'en' ? `Happy hour ${amtStr} off` : `${hh} -${amtStr}`;
    }
    return `${hh} ${rule.value}%`;
  }
  const name = translateDiscountRuleName(lang, rule);
  return rule.kind === 'percent'
    ? `${name} ${rule.value}%`
    : `${name} −${formatCents(rule.value)}`;
}

export function scheduledRuleBadgeText(rule: DiscountRule): string {
  if (rule.kind === 'percent') return `−${rule.value}%`;
  return rule.value % 100 === 0
    ? `−${formatDollarsWhole(rule.value)}`
    : `−${formatCents(rule.value)}`;
}

export function nextHappyHour(
  rules: DiscountRule[],
  now: Date,
  lang: Language = 'en'
): { dayLabel: string; startTimeFormatted: string; ruleName: string } | null {
  const scheduled = rules.filter(
    (r) => r.active && r.trigger === 'scheduled' && r.startTime && r.endTime
  );
  if (scheduled.length === 0) return null;

  const zoned = getZonedDateParts(now);
  const nowMin = zoned.hour * 60 + zoned.minute;
  for (let offset = 0; offset < 7; offset++) {
    const day = (zoned.weekday + offset) % 7;
    const candidates = scheduled
      .filter((r) => r.days.length === 0 || r.days.includes(day))
      .filter((r) => offset > 0 || parseHHMM(r.startTime!) > nowMin)
      .sort((a, b) => parseHHMM(a.startTime!) - parseHHMM(b.startTime!));

    if (candidates.length > 0) {
      const first = candidates[0];
      return {
        dayLabel: offset === 0 ? t(lang, 'time.today') : formatWeekdayShort(day, lang),
        startTimeFormatted: formatHHMM(first.startTime!, lang),
        ruleName: translateDiscountRuleName(lang, first),
      };
    }
  }
  return null;
}

export function validateCoupon(
  rawCode: string,
  rules: DiscountRule[],
  order: Order,
  now: Date,
  lang: Language = 'en'
): { ok: true; rule: DiscountRule } | { ok: false; error: string } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, error: t(lang, 'couponErr.unrecognized') };
  }

  const rule = rules.find(
    (r) => r.trigger === 'coupon' && r.couponCode?.toUpperCase() === code && r.active
  );
  if (!rule) {
    return { ok: false, error: t(lang, 'couponErr.unrecognized') };
  }

  const todayKey = dateKey(now);
  if (rule.expiresOn && todayKey > rule.expiresOn) {
    return {
      ok: false,
      error: t(lang, 'couponErr.expired', {
        code,
        date: formatMonthDay(rule.expiresOn, lang),
      }),
    };
  }

  const zonedWeekday = getZonedDateParts(now).weekday;
  if (rule.days.length > 0 && !rule.days.includes(zonedWeekday)) {
    return {
      ok: false,
      error: t(lang, 'couponErr.wrongDays', {
        code,
        days: formatDaysFull(rule.days, lang),
      }),
    };
  }

  const existingCoupons = order.orderDiscounts.filter((d) => d.source === 'coupon');
  if (existingCoupons.some((d) => d.couponCode?.toUpperCase() === code)) {
    return { ok: false, error: t(lang, 'couponErr.alreadyApplied', { code }) };
  }
  if (existingCoupons.length > 0) {
    return { ok: false, error: t(lang, 'couponErr.onePerCheck') };
  }

  const afterLines = Math.max(
    0,
    order.subtotalCents - order.compCents - order.lineDiscountCents
  );
  if (rule.minSubtotalCents > 0 && afterLines < rule.minSubtotalCents) {
    return {
      ok: false,
      error: t(lang, 'couponErr.minSubtotal', {
        amount: formatCents(rule.minSubtotalCents),
        code,
      }),
    };
  }

  return { ok: true, rule };
}

export function needsManagerForOrderDiscount(
  kind: 'percent' | 'amount',
  value: number,
  ruleRequiresManager: boolean
): boolean {
  if (ruleRequiresManager) return true;
  return kind === 'percent' ? value > 20 : value > 2000;
}

export function needsManagerForItemDiscount(
  kind: 'percent' | 'amount',
  value: number
): boolean {
  return kind === 'percent' ? value > 20 : value > 1000;
}

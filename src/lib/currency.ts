import { Language, LOCALE_MAP } from '../i18n/types';

export const SUPPORTED_CURRENCIES = ['USD', 'BRL', 'EUR', 'GBP', 'MXN', 'CAD'] as const;
export type SupportedCurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export interface CurrencyMeta {
  code: SupportedCurrencyCode;
  symbol: string;
}

export const CURRENCY_META: Record<SupportedCurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$' },
  BRL: { code: 'BRL', symbol: 'R$' },
  EUR: { code: 'EUR', symbol: '€' },
  GBP: { code: 'GBP', symbol: '£' },
  MXN: { code: 'MXN', symbol: 'MX$' },
  CAD: { code: 'CAD', symbol: 'CA$' },
};

let activeCurrencyCode: SupportedCurrencyCode = 'USD';
let activeFormattingLanguage: Language = 'en';

export function normalizeCurrencyCode(raw: string | null | undefined): SupportedCurrencyCode {
  if (!raw) return 'USD';
  const trimmed = raw.trim().toUpperCase();
  if (trimmed === '$' || trimmed === 'US$' || trimmed === 'USD') return 'USD';
  if (trimmed === 'R$' || trimmed === 'BRL') return 'BRL';
  if (trimmed === '€' || trimmed === 'EUR') return 'EUR';
  if (trimmed === '£' || trimmed === 'GBP') return 'GBP';
  if (trimmed === 'MX$' || trimmed === 'MXN') return 'MXN';
  if (trimmed === 'CA$' || trimmed === 'C$' || trimmed === 'CAD') return 'CAD';
  return 'USD';
}

export function setActiveFormattingCurrency(
  currency: string | null | undefined,
  lang: Language = 'en'
): void {
  activeCurrencyCode = normalizeCurrencyCode(currency);
  activeFormattingLanguage = lang;
}

export function getActiveCurrencyCode(): SupportedCurrencyCode {
  return activeCurrencyCode;
}

export function getActiveFormattingLanguage(): Language {
  return activeFormattingLanguage;
}

export function getCurrencySymbol(currency?: string | null): string {
  const code = currency ? normalizeCurrencyCode(currency) : activeCurrencyCode;
  return CURRENCY_META[code].symbol;
}

export function formatCurrencyCents(
  cents: number,
  currency: string | null | undefined = activeCurrencyCode,
  lang: Language = activeFormattingLanguage
): string {
  const code = normalizeCurrencyCode(currency);
  const roundedCents = Math.round(cents);
  const absAmount = Math.abs(roundedCents) / 100;
  const formatted = new Intl.NumberFormat(LOCALE_MAP[lang], {
    style: 'currency',
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(absAmount)
    .replace(/\u00a0/g, ' ');

  return roundedCents < 0 ? `-${formatted}` : formatted;
}

export function formatCurrencyWhole(
  cents: number,
  currency: string | null | undefined = activeCurrencyCode,
  lang: Language = activeFormattingLanguage
): string {
  const code = normalizeCurrencyCode(currency);
  const roundedWhole = Math.round(cents / 100);
  const absWhole = Math.abs(roundedWhole);
  const formatted = new Intl.NumberFormat(LOCALE_MAP[lang], {
    style: 'currency',
    currency: code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(absWhole)
    .replace(/\u00a0/g, ' ');

  return roundedWhole < 0 ? `-${formatted}` : formatted;
}

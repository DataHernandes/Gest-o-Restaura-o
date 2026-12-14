export type Language = 'en' | 'es' | 'pt';

export const LANGUAGE_STORAGE_KEY = 'counter_pos_lang_v2';

export const LOCALE_MAP: Record<Language, string> = {
  en: 'en-US',
  es: 'es-ES',
  pt: 'pt-PT',
};

export interface LanguageOption {
  code: Language;
  label: string;
  shortLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', label: 'English', shortLabel: 'EN' },
  { code: 'es', label: 'Español', shortLabel: 'ES' },
  { code: 'pt', label: 'Português', shortLabel: 'PT' },
];

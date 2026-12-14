import { useId } from 'react';
import { Globe, ChevronDown } from 'lucide-react';
import { LANGUAGE_OPTIONS, Language } from '../i18n/types';
import { useI18n } from '../i18n/I18nContext';

interface LanguageSelectorProps {
  variant?: 'header' | 'app' | 'settings';
  className?: string;
}

export function LanguageSelector({
  variant = 'header',
  className = '',
}: LanguageSelectorProps) {
  const id = useId();
  const { language, setLanguage, t } = useI18n();

  if (variant === 'settings') {
    return (
      <div className={className}>
        <label htmlFor={id} className="font-medium text-[#282824] block mb-1 text-[13px]">
          {t('lang.label')}
        </label>
        <div className="relative">
          <Globe
            className="w-4 h-4 text-[#63635D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <select
            id={id}
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            aria-label={t('lang.selectorAria')}
            className="h-[40px] pl-9 pr-8 w-full rounded border border-[#DEDFD8] bg-white text-[14px] text-[#282824] font-medium appearance-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B]"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-4 h-4 text-[#63635D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        </div>
      </div>
    );
  }

  const isApp = variant === 'app';

  return (
    <div className={`relative inline-flex items-center shrink-0 ${className}`}>
      <label htmlFor={id} className="sr-only">
        {t('lang.selectorAria')}
      </label>
      <Globe
        className="w-4 h-4 text-[#63635D] absolute left-2.5 pointer-events-none"
        aria-hidden="true"
      />
      <select
        id={id}
        value={language}
        onChange={(e) => setLanguage(e.target.value as Language)}
        aria-label={t('lang.selectorAria')}
        className={`${
          isApp
            ? 'h-[40px] sm:h-[44px] bg-[#F7F6F3] max-w-[102px] sm:max-w-none pl-8 pr-6 sm:pr-7 rounded-md text-[12px] sm:text-[13px]'
            : 'h-11 bg-white pl-8 pr-7 rounded-lg text-[13px] hover:bg-[#F7F6F3]'
        } border border-[#DEDFD8] font-medium text-[#282824] appearance-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B]`}
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="w-3.5 h-3.5 text-[#63635D] absolute right-2 pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
}

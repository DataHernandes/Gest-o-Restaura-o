import {
  ActiveNav,
  DiscountRule,
  KdsChimeTone,
  PaymentStatus,
  ReservationStatus,
  ServiceStatus,
  Station,
  StockReason,
  TableShape,
  TableStatus,
  WaitlistStatus,
} from '../types';
import { Language, LOCALE_MAP } from './types';
import { en, TranslationKey } from './locales/en';
import { es } from './locales/es';
import { pt } from './locales/pt';

export type { Language, TranslationKey };
export { LOCALE_MAP };

export const TRANSLATIONS: Record<Language, Record<TranslationKey, string>> = {
  en,
  es,
  pt,
};

export function normalizeLanguage(raw: string | null | undefined): Language {
  if (!raw) return 'en';
  const norm = raw.trim().toLowerCase();
  if (norm === 'es' || norm.startsWith('es-')) return 'es';
  if (norm === 'pt' || norm.startsWith('pt-')) return 'pt';
  if (norm === 'en' || norm.startsWith('en-')) return 'en';
  return 'en';
}

export function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{([a-zA-Z0-9_]+)\}/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1, -1)))).sort();
}

export function t(
  lang: Language,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[lang] || en;
  const template = dict[key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token) => {
    if (Object.prototype.hasOwnProperty.call(params, token)) {
      return String(params[token]);
    }
    return match;
  });
}

export function translateNavTitle(lang: Language, nav: ActiveNav): string {
  const map: Record<ActiveNav, TranslationKey> = {
    register: 'nav.register',
    orders: 'nav.orders',
    kitchen: 'nav.kitchenFull',
    tables: 'nav.tables',
    reservations: 'nav.reservations',
    menu: 'nav.menu',
    inventory: 'nav.inventory',
    discounts: 'nav.discounts',
    customers: 'nav.customers',
    reports: 'nav.reports',
    shifts: 'nav.shifts',
    settings: 'nav.settings',
  };
  return t(lang, map[nav]);
}

export function translateStation(lang: Language, station: Station): string {
  const map: Record<Station, TranslationKey> = {
    grill: 'station.grill',
    fry: 'station.fry',
    cold: 'station.cold',
    bar: 'station.bar',
    pastry: 'station.pastry',
  };
  return t(lang, map[station]);
}

export function translateCategory(lang: Language, categoryIdOrName: string): string {
  const norm = categoryIdOrName.trim().toLowerCase();
  const map: Record<string, TranslationKey> = {
    all: 'category.all',
    starters: 'category.starters',
    mains: 'category.mains',
    sides: 'category.sides',
    drinks: 'category.drinks',
    desserts: 'category.desserts',
  };
  const key = map[norm];
  return key ? t(lang, key) : categoryIdOrName;
}

export function translateArea(lang: Language, area: string): string {
  const norm = area.trim().toLowerCase();
  if (norm === 'all') return t(lang, 'area.all');
  if (norm === 'dining room') return t(lang, 'area.diningRoom');
  if (norm === 'patio') return t(lang, 'area.patio');
  return area;
}

export function translateTableShape(lang: Language, shape: TableShape): string {
  const map: Record<TableShape, TranslationKey> = {
    round: 'tableShape.round',
    square: 'tableShape.square',
    booth: 'tableShape.booth',
  };
  return t(lang, map[shape]);
}

export function translateRole(lang: Language, role?: string | null): string {
  const norm = (role || 'staff').trim().toLowerCase();
  if (norm === 'manager') return t(lang, 'role.manager');
  if (norm === 'server') return t(lang, 'role.server');
  if (norm === 'cashier') return t(lang, 'role.cashier');
  return t(lang, 'role.staff');
}

export function translateServiceStatus(lang: Language, status: ServiceStatus): string {
  const map: Record<ServiceStatus, TranslationKey> = {
    draft: 'serviceStatus.draft',
    sent: 'serviceStatus.sent',
    preparing: 'serviceStatus.preparing',
    ready: 'serviceStatus.ready',
    served: 'serviceStatus.served',
    closed: 'serviceStatus.closed',
    canceled: 'serviceStatus.canceled',
  };
  return t(lang, map[status]);
}

export function translatePaymentStatus(lang: Language, status: PaymentStatus): string {
  const map: Record<PaymentStatus, TranslationKey> = {
    unpaid: 'paymentStatus.unpaid',
    partially_paid: 'paymentStatus.partially_paid',
    paid: 'paymentStatus.paid',
    partially_refunded: 'paymentStatus.partially_refunded',
    refunded: 'paymentStatus.refunded',
  };
  return t(lang, map[status]);
}

export function translateTableStatus(lang: Language, status: TableStatus | 'reserved'): string {
  const map: Record<TableStatus | 'reserved', TranslationKey> = {
    available: 'tableStatus.available',
    seated: 'tableStatus.seated',
    needs_cleaning: 'tableStatus.needs_cleaning',
    reserved: 'tableStatus.reserved',
  };
  return t(lang, map[status]);
}

export function translateChimeTone(lang: Language, tone: KdsChimeTone): string {
  const map: Record<KdsChimeTone, TranslationKey> = {
    double: 'kitchen.tone.double',
    bell: 'kitchen.tone.bell',
    ding: 'kitchen.tone.ding',
  };
  return t(lang, map[tone]);
}

export function translateReservationStatus(lang: Language, status: ReservationStatus): string {
  const map: Record<ReservationStatus, TranslationKey> = {
    booked: 'reservationStatus.booked',
    arrived: 'reservationStatus.arrived',
    seated: 'reservationStatus.seated',
    no_show: 'reservationStatus.no_show',
    cancelled: 'reservationStatus.cancelled',
  };
  return t(lang, map[status]);
}

export function translateWaitlistStatus(lang: Language, status: WaitlistStatus): string {
  const map: Record<WaitlistStatus, TranslationKey> = {
    waiting: 'waitlistStatus.waiting',
    notified: 'waitlistStatus.notified',
    seated: 'waitlistStatus.seated',
    left: 'waitlistStatus.left',
  };
  return t(lang, map[status]);
}

export function translateShiftStatus(lang: Language, status: 'open' | 'closed'): string {
  return status === 'open' ? t(lang, 'shiftStatus.open') : t(lang, 'shiftStatus.closed');
}

export function translateStockReason(lang: Language, reason: StockReason): string {
  const map: Record<StockReason, TranslationKey> = {
    sale: 'stockReason.sale',
    restock: 'stockReason.restock',
    count: 'stockReason.count',
    waste: 'stockReason.waste',
    opening: 'stockReason.opening',
    auto_86: 'stockReason.auto_86',
    back_in_stock: 'stockReason.back_in_stock',
  };
  return t(lang, map[reason]);
}

export function translateStockDialogReason(lang: Language, reason: string): string {
  const map: Record<string, TranslationKey> = {
    'Physical count': 'stockDialogReason.physicalCount',
    Correction: 'stockDialogReason.correction',
    Dropped: 'stockDialogReason.dropped',
    Spoiled: 'stockDialogReason.spoiled',
    Overcooked: 'stockDialogReason.overcooked',
    'Staff meal': 'stockDialogReason.staffMeal',
  };
  const key = map[reason];
  return key ? t(lang, key) : reason;
}

export function translateCompReason(lang: Language, reason: string): string {
  const map: Record<string, TranslationKey> = {
    'Kitchen error': 'compReason.kitchenError',
    'Long wait': 'compReason.longWait',
    'Guest not satisfied': 'compReason.guestNotSatisfied',
    'VIP / goodwill': 'compReason.vipGoodwill',
    Birthday: 'compReason.birthday',
    'Staff meal': 'compReason.staffMeal',
    'VIP / Guest recovery': 'compReason.vipGuestRecovery',
    'Spilled / dropped': 'compReason.spilledDropped',
    Other: 'compReason.other',
  };
  const key = map[reason];
  return key ? t(lang, key) : reason;
}

export function translateVoidReason(lang: Language, reason: string): string {
  const map: Record<string, TranslationKey> = {
    'Guest changed mind': 'voidReason.guestChangedMind',
    'Kitchen out of ingredients': 'voidReason.outOfIngredients',
    'Duplicate item entered': 'voidReason.duplicateItem',
    'Order modified before cooking': 'voidReason.modifiedBeforeCooking',
    'Wrong table entered': 'voidReason.wrongTable',
    Other: 'voidReason.other',
  };
  const key = map[reason];
  return key ? t(lang, key) : reason;
}

export function translatePaymentMethod(lang: Language, method: 'card_demo' | 'cash'): string {
  return method === 'card_demo' ? t(lang, 'common.cardDemo') : t(lang, 'common.cash');
}

export function translateToastType(
  lang: Language,
  type: 'success' | 'warning' | 'error' | 'info'
): string {
  const map: Record<'success' | 'warning' | 'error' | 'info', TranslationKey> = {
    success: 'toastType.success',
    warning: 'toastType.warning',
    error: 'toastType.error',
    info: 'toastType.info',
  };
  return t(lang, map[type]);
}

const SEED_RULE_NAMES: Record<string, Record<Language, string>> = {
  'hh-drinks': {
    en: 'Weekday happy hour: drinks',
    es: 'Happy hour entre semana: bebidas',
    pt: 'Happy hour semanal: bebidas',
  },
  'hh-bites': {
    en: 'Happy hour bites',
    es: 'Entradas de happy hour',
    pt: 'Petiscos de happy hour',
  },
  'late-desserts': {
    en: 'Late-night desserts',
    es: 'Postres de medianoche',
    pt: 'Sobremesas da madrugada',
  },
  'neighbor-10': {
    en: 'Neighbor 10%',
    es: 'Vecino 10%',
    pt: 'Vizinho 10%',
  },
  'industry-15': {
    en: 'Industry 15%',
    es: 'Gremio 15%',
    pt: 'Setor 15%',
  },
  'staff-50': {
    en: 'Staff meal 50%',
    es: 'Comida de personal 50%',
    pt: 'Refeição da equipe 50%',
  },
  'five-off': {
    en: '$5 off',
    es: '$5 de descuento',
    pt: '$5 de desconto',
  },
};

const SEED_RULE_DESCS: Record<string, Record<Language, string>> = {
  'hh-drinks': {
    en: '25% off every drink, Monday to Friday, 3 to 6 PM.',
    es: '25% en todas las bebidas, de lunes a viernes, de 15:00 a 18:00.',
    pt: '25% em todas as bebidas, de segunda a sexta, das 15h às 18h.',
  },
  'hh-bites': {
    en: '$3 off focaccia, calamari and fries during happy hour.',
    es: '$3 menos en focaccia, calamares y papas durante happy hour.',
    pt: '$3 de desconto em focaccia, lulas e fritas no happy hour.',
  },
  'late-desserts': {
    en: 'Half-price desserts after 9:30 PM, Thursday to Saturday.',
    es: 'Postres a mitad de precio desde las 21:30, de jueves a sábado.',
    pt: 'Sobremesas pela metade do preço após 21h30, de quinta a sábado.',
  },
  'neighbor-10': {
    en: 'For regulars from the Elm Street blocks.',
    es: 'Para clientes habituales del barrio.',
    pt: 'Para clientes frequentes da vizinhança.',
  },
  'industry-15': {
    en: 'Hospitality staff with a pay stub or badge.',
    es: 'Personal de hospitalidad con credencial o recibo.',
    pt: 'Profissionais de hospitalidade com crachá ou comprovante.',
  },
  'staff-50': {
    en: 'On-shift staff meal, one per shift.',
    es: 'Comida del equipo en turno, una por turno.',
    pt: 'Refeição da equipe em turno, uma por turno.',
  },
  'five-off': {
    en: 'Service recovery for small misses.',
    es: 'Compensación por pequeños detalles de servicio.',
    pt: 'Compensação por pequenos imprevistos no serviço.',
  },
  welcome10: {
    en: '10% off a first visit over $40.',
    es: '10% en la primera visita sobre $40.',
    pt: '10% na primeira visita acima de $40.',
  },
  brunch5: {
    en: '$5 off weekend checks over $25.',
    es: '$5 menos en cuentas de fin de semana sobre $25.',
    pt: '$5 de desconto em contas de fim de semana acima de $25.',
  },
  spring20: {
    en: 'Spring menu launch, expired.',
    es: 'Lanzamiento de primavera, vencido.',
    pt: 'Lançamento de primavera, expirado.',
  },
};

export function translateDiscountRuleName(lang: Language, rule: Pick<DiscountRule, 'id' | 'name'>): string {
  const entry = SEED_RULE_NAMES[rule.id];
  return entry ? entry[lang] : rule.name;
}

export function translateDiscountRuleDescription(
  lang: Language,
  rule: Pick<DiscountRule, 'id' | 'description'>
): string {
  const entry = SEED_RULE_DESCS[rule.id];
  return entry ? entry[lang] : rule.description;
}

export function translateDiscountLabel(lang: Language, label: string): string {
  if (!label) return label;
  if (lang === 'en') return label;

  const hhWord = t(lang, 'common.happyHour');
  if (label === 'Happy hour 25%') return `${hhWord} 25%`;
  const hhPct = /^Happy hour (\d+)%$/i.exec(label);
  if (hhPct) return `${hhWord} ${hhPct[1]}%`;

  const hhOff = /^Happy hour \$(\d+) off$/i.exec(label);
  if (hhOff) {
    return lang === 'es'
      ? `${hhWord} -$${hhOff[1]}`
      : `${hhWord} -$${hhOff[1]}`;
  }

  if (label.startsWith('Comp: ')) {
    const rawReason = label.slice('Comp: '.length);
    const compWord = t(lang, 'common.comp');
    return `${compWord}: ${translateCompReason(lang, rawReason)}`;
  }

  for (const [, names] of Object.entries(SEED_RULE_NAMES)) {
    if (names.en === label) return names[lang];
  }

  return label;
}

export function translateDiscountNote(lang: Language, note: string | null | undefined): string | null {
  if (!note) return null;
  if (lang === 'en') return note;
  const match = /^Needs (\S+) before discounts$/.exec(note);
  if (match) {
    return t(lang, 'totals.needsBeforeDiscounts', { amount: match[1] });
  }
  return note;
}

const DIETARY_KEY_MAP: Record<string, TranslationKey> = {
  gluten_free: 'dietary.gluten_free',
  dairy_free: 'dietary.dairy_free',
  vegan: 'dietary.vegan',
  vegetarian: 'dietary.vegetarian',
  nut_allergy: 'dietary.nut_allergy',
  extra_spicy: 'dietary.extra_spicy',
  mild: 'dietary.mild',
  on_the_side: 'dietary.on_the_side',
};

export function translateDietaryTag(lang: Language, tag: string): string {
  const key = DIETARY_KEY_MAP[tag];
  return key ? t(lang, key) : tag;
}

const TIMEZONE_KEY_MAP: Record<string, TranslationKey> = {
  'America/New_York': 'settings.tz.America/New_York',
  'America/Chicago': 'settings.tz.America/Chicago',
  'America/Denver': 'settings.tz.America/Denver',
  'America/Los_Angeles': 'settings.tz.America/Los_Angeles',
  'America/Sao_Paulo': 'settings.tz.America/Sao_Paulo',
  'America/Mexico_City': 'settings.tz.America/Mexico_City',
  'Europe/Madrid': 'settings.tz.Europe/Madrid',
  'Europe/London': 'settings.tz.Europe/London',
  UTC: 'settings.tz.UTC',
};

export function translateTimezoneLabel(lang: Language, tz: string): string {
  const normalized = tz.trim().split(/\s+/)[0] || tz;
  const key = TIMEZONE_KEY_MAP[normalized];
  return key ? t(lang, key) : tz;
}

const CURRENCY_KEY_MAP: Record<string, TranslationKey> = {
  USD: 'settings.currencyOptionUSD',
  BRL: 'settings.currencyOptionBRL',
  EUR: 'settings.currencyOptionEUR',
  GBP: 'settings.currencyOptionGBP',
  MXN: 'settings.currencyOptionMXN',
  CAD: 'settings.currencyOptionCAD',
};

export function translateCurrencyLabel(lang: Language, code: string): string {
  const key = CURRENCY_KEY_MAP[code.trim().toUpperCase()];
  return key ? t(lang, key) : code;
}

const MOD_GROUP_TRANSLATIONS: Record<string, Record<Language, string>> = {
  'Steak Temperature': {
    en: 'Steak Temperature',
    es: 'Término de la carne',
    pt: 'Ponto da carne',
  },
  'Salad Dressing': {
    en: 'Salad Dressing',
    es: 'Aderezo de ensalada',
    pt: 'Molho da salada',
  },
  'Bread Choice': {
    en: 'Bread Choice',
    es: 'Tipo de pan',
    pt: 'Escolha do pão',
  },
  'Milk Choice': {
    en: 'Milk Choice',
    es: 'Tipo de leche',
    pt: 'Escolha do leite',
  },
  'Extra Add-ons': {
    en: 'Extra Add-ons',
    es: 'Extras adicionales',
    pt: 'Adicionais extras',
  },
  'Spice Level': {
    en: 'Spice Level',
    es: 'Nivel de picante',
    pt: 'Nível de picância',
  },
};

const MOD_OPTION_TRANSLATIONS: Record<string, Record<Language, string>> = {
  Rare: { en: 'Rare', es: 'Rojo / Sellado', pt: 'Malpassado' },
  'Medium Rare': { en: 'Medium Rare', es: 'Término medio rojo', pt: 'Ao ponto para mal' },
  Medium: { en: 'Medium', es: 'Término medio', pt: 'Ao ponto' },
  'Medium Well': { en: 'Medium Well', es: 'Tres cuartos', pt: 'Ao ponto para bem' },
  'Well Done': { en: 'Well Done', es: 'Bien cocido', pt: 'Bem passado' },
  'House Vinaigrette': { en: 'House Vinaigrette', es: 'Vinagreta de la casa', pt: 'Vinagrete da casa' },
  'Creamy Caesar': { en: 'Creamy Caesar', es: 'César cremoso', pt: 'Caesar cremoso' },
  'Lemon Tahini': { en: 'Lemon Tahini', es: 'Tahini y limón', pt: 'Tahine com limão' },
  'Olive Oil & Vinegar': { en: 'Olive Oil & Vinegar', es: 'Aceite de oliva y vinagre', pt: 'Azeite e vinagre' },
  'Brioche Bun': { en: 'Brioche Bun', es: 'Pan brioche', pt: 'Pão brioche' },
  'Rustic Sourdough': { en: 'Rustic Sourdough', es: 'Masa madre rústica', pt: 'Fermentação natural' },
  'Gluten-Free Bun': { en: 'Gluten-Free Bun', es: 'Pan sin gluten', pt: 'Pão sem glúten' },
  'Whole Milk': { en: 'Whole Milk', es: 'Leche entera', pt: 'Leite integral' },
  'Oat Milk': { en: 'Oat Milk', es: 'Leche de avena', pt: 'Leite de aveia' },
  'Almond Milk': { en: 'Almond Milk', es: 'Leche de almendras', pt: 'Leite de amêndoas' },
  'Smoked Bacon': { en: 'Smoked Bacon', es: 'Tocino ahumado', pt: 'Bacon defumado' },
  'Fried Egg': { en: 'Fried Egg', es: 'Huevo frito', pt: 'Ovo frito' },
  'Fresh Avocado': { en: 'Fresh Avocado', es: 'Aguacate fresco', pt: 'Abacate fresco' },
  'Grilled Chicken Breast': { en: 'Grilled Chicken Breast', es: 'Pechuga a la parrilla', pt: 'Peito de frango grelhado' },
  Mild: { en: 'Mild', es: 'Suave', pt: 'Suave' },
  Hot: { en: 'Hot', es: 'Picante', pt: 'Forte' },
};

export function translateModifierGroupName(lang: Language, name: string): string {
  const entry = MOD_GROUP_TRANSLATIONS[name];
  return entry ? entry[lang] : name;
}

export function translateModifierOptionName(lang: Language, name: string): string {
  const entry = MOD_OPTION_TRANSLATIONS[name];
  return entry ? entry[lang] : name;
}


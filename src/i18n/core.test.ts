import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPlaceholders,
  normalizeLanguage,
  t,
  TRANSLATIONS,
  translateArea,
  translateCategory,
  translateCompReason,
  translateDiscountLabel,
  translateDiscountNote,
  translateNavTitle,
  translateRole,
  translateStation,
  translateStockDialogReason,
  translateVoidReason,
} from './core';
import { TranslationKey } from './locales/en';

test('all translation dictionaries share identical keys and non-empty values', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const esKeys = Object.keys(TRANSLATIONS.es).sort();
  const ptKeys = Object.keys(TRANSLATIONS.pt).sort();

  assert.deepEqual(esKeys, enKeys);
  assert.deepEqual(ptKeys, enKeys);

  for (const key of enKeys as TranslationKey[]) {
    for (const lang of ['en', 'es', 'pt'] as const) {
      const value = TRANSLATIONS[lang][key];
      assert.equal(typeof value, 'string', `${lang}.${key} must be string`);
      assert.ok(value.trim().length > 0, `${lang}.${key} must not be empty`);
    }
  }
});

test('all placeholder tokens match across en, es, and pt', () => {
  const enKeys = Object.keys(TRANSLATIONS.en) as TranslationKey[];
  for (const key of enKeys) {
    const enVars = extractPlaceholders(TRANSLATIONS.en[key]);
    const esVars = extractPlaceholders(TRANSLATIONS.es[key]);
    const ptVars = extractPlaceholders(TRANSLATIONS.pt[key]);
    assert.deepEqual(esVars, enVars, `es.${key} placeholder mismatch`);
    assert.deepEqual(ptVars, enVars, `pt.${key} placeholder mismatch`);
  }
});

test('normalizeLanguage maps language codes cleanly and defaults to en', () => {
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('en-US'), 'en');
  assert.equal(normalizeLanguage('es'), 'es');
  assert.equal(normalizeLanguage('es-MX'), 'es');
  assert.equal(normalizeLanguage('pt'), 'pt');
  assert.equal(normalizeLanguage('pt-BR'), 'pt');
  assert.equal(normalizeLanguage('fr-FR'), 'en');
  assert.equal(normalizeLanguage(null), 'en');
  assert.equal(normalizeLanguage(undefined), 'en');
});

test('t formats template placeholders accurately', () => {
  assert.equal(t('en', 'appToast.partySeated', { name: 'Ada', count: 4, num: 6 }), 'Seated Ada, party of 4, at Table 6.');
  assert.equal(t('es', 'appToast.partySeated', { name: 'Ada', count: 4, num: 6 }), 'Ada (4 pers.) sentado en Mesa 6.');
  assert.equal(t('pt', 'appToast.partySeated', { name: 'Ada', count: 4, num: 6 }), 'Ada (4 pessoas) acomodado na Mesa 6.');
});

test('domain translation helpers localize seeded enums and preserve custom strings', () => {
  assert.equal(translateNavTitle('es', 'register'), 'Caja');
  assert.equal(translateNavTitle('pt', 'kitchen'), 'Tela da cozinha');

  assert.equal(translateStation('es', 'grill'), 'Parrilla');
  assert.equal(translateStation('pt', 'pastry'), 'Confeitaria');

  assert.equal(translateCategory('es', 'starters'), 'Entradas');
  assert.equal(translateCategory('pt', 'desserts'), 'Sobremesas');
  assert.equal(translateCategory('pt', 'Seasonal Specials'), 'Seasonal Specials');

  assert.equal(translateArea('es', 'Dining room'), 'Salón');
  assert.equal(translateArea('pt', 'Patio'), 'Varanda');

  assert.equal(translateRole('es', 'manager'), 'Gerente');
  assert.equal(translateRole('pt', 'server'), 'Garçom');

  assert.equal(translateStockDialogReason('pt', 'Physical count'), 'Contagem física');
  assert.equal(translateCompReason('es', 'Kitchen error'), 'Error de cocina');
  assert.equal(translateCompReason('pt', 'Custom guest reason'), 'Custom guest reason');
  assert.equal(translateVoidReason('pt', 'Wrong table entered'), 'Mesa errada');

  assert.equal(translateDiscountLabel('es', 'Happy hour 25%'), 'Happy hour 25%');
  assert.equal(translateDiscountLabel('pt', 'Comp: Birthday'), 'Cortesia: Aniversário');
  assert.equal(translateDiscountLabel('pt', 'Neighbor 10%'), 'Vizinho 10%');

  assert.equal(
    translateDiscountNote('pt', 'Needs $40.00 before discounts'),
    'Requer $40.00 antes dos descontos'
  );
  assert.equal(
    translateDiscountNote('es', 'Needs $25.00 before discounts'),
    'Requiere $25.00 antes de descuentos'
  );
});

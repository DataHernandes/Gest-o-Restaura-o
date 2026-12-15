import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrencyCents,
  formatCurrencyWhole,
  getCurrencySymbol,
  normalizeCurrencyCode,
  setActiveFormattingCurrency,
} from './currency';
import {
  dateKey,
  formatClock,
  formatDateShort,
  getZonedDateParts,
  normalizeTimezone,
  setActiveTimezone,
} from './time';
import {
  dietaryTagsEqual,
  normalizeDietaryTags,
  toggleDietaryTag,
} from './dietaryTags';
import {
  canAccessNav,
  canPerformAction,
  getAllowedNavs,
  requiresPinToSwitchOperator,
} from './permissions';
import {
  computeShiftCashMetrics,
  getBlockingOpenOrdersForShiftClose,
} from './shifts';
import { Order, Shift } from '../types';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    orderNumber: 'ORD-1',
    type: 'dine_in',
    tableNumber: 1,
    guestCount: 2,
    customerId: null,
    customerName: null,
    operatorId: 'op-1',
    operatorName: 'Elena Rostova',
    shiftId: 'shift-1',
    serviceStatus: 'sent',
    paymentStatus: 'unpaid',
    openedAt: '2026-06-15T18:00:00.000Z',
    sentAt: '2026-06-15T18:01:00.000Z',
    closedAt: null,
    lines: [],
    prepNote: '',
    internalNote: '',
    orderDiscounts: [],
    subtotalCents: 0,
    lineDiscountCents: 0,
    compCents: 0,
    happyHourCents: 0,
    orderDiscountCents: 0,
    discountCents: 0,
    serviceChargeCents: 0,
    taxCents: 0,
    totalDueCents: 0,
    amountPaidCents: 0,
    refundedAmountCents: 0,
    payments: [],
    refunds: [],
    timeline: [],
    reservationId: null,
    ...overrides,
  };
}

test('currency normalization and multi-locale formatting work cleanly', () => {
  assert.equal(normalizeCurrencyCode('$'), 'USD');
  assert.equal(normalizeCurrencyCode('brl'), 'BRL');
  assert.equal(normalizeCurrencyCode('EUR'), 'EUR');
  assert.equal(normalizeCurrencyCode('unknown'), 'USD');

  assert.equal(getCurrencySymbol('BRL'), 'R$');
  assert.equal(getCurrencySymbol('EUR'), '€');
  assert.equal(formatCurrencyCents(1250, 'USD', 'en'), '$12.50');
  assert.equal(formatCurrencyCents(-500, 'USD', 'en'), '-$5.00');
  assert.equal(formatCurrencyWhole(1250, 'USD', 'en'), '$13');
  assert.equal(formatCurrencyCents(1250, 'BRL', 'pt'), 'R$ 12,50');
  assert.equal(formatCurrencyCents(1250, 'EUR', 'es'), '12,50 €');

  setActiveFormattingCurrency('USD', 'en');
});

test('timezone normalization and date/clock formatting adapt to configured zone', () => {
  assert.equal(normalizeTimezone('America/New_York (EST)'), 'America/New_York');
  assert.equal(normalizeTimezone('America/Sao_Paulo'), 'America/Sao_Paulo');
  assert.equal(normalizeTimezone('Invalid/Zone'), 'America/New_York');

  const utcMoment = new Date('2026-06-16T01:30:00.000Z');
  // In New York (UTC-4 in June), 01:30 UTC is June 15 at 21:30
  assert.equal(dateKey(utcMoment, 'America/New_York'), '2026-06-15');
  assert.equal(getZonedDateParts(utcMoment, 'America/New_York').hour, 21);
  // In Madrid (UTC+2 in June), 01:30 UTC is June 16 at 03:30
  assert.equal(dateKey(utcMoment, 'Europe/Madrid'), '2026-06-16');
  assert.equal(getZonedDateParts(utcMoment, 'Europe/Madrid').hour, 3);

  setActiveTimezone('America/Sao_Paulo');
  // Calendar date key stays stable and does not shift backward in negative timezones
  assert.ok(formatDateShort('2026-06-16', 'en').includes('16'));
  assert.ok(formatClock(utcMoment, 'pt', 'UTC').includes('1:30') || formatClock(utcMoment, 'pt', 'UTC').includes('01:30'));
  setActiveTimezone('America/New_York');
});

test('dietary tags normalize, toggle deterministically, and compare correctly', () => {
  const step1 = toggleDietaryTag([], 'extra_spicy');
  const step2 = toggleDietaryTag(step1, 'gluten_free');
  assert.deepEqual(step2, ['gluten_free', 'extra_spicy']);
  assert.equal(dietaryTagsEqual(['extra_spicy', 'gluten_free'], step2), true);
  assert.deepEqual(normalizeDietaryTags(['unknown_tag', 'vegan', 'vegan']), ['vegan']);
  assert.deepEqual(toggleDietaryTag(step2, 'gluten_free'), ['extra_spicy']);
});

test('employee RBAC permissions restrict nav tabs, actions, and manager elevation', () => {
  assert.equal(getAllowedNavs('manager').length, 12);
  assert.equal(canAccessNav('server', 'register'), true);
  assert.equal(canAccessNav('server', 'kitchen'), true);
  assert.equal(canAccessNav('server', 'shifts'), false);
  assert.equal(canAccessNav('server', 'settings'), false);

  assert.equal(canAccessNav('cashier', 'shifts'), true);
  assert.equal(canAccessNav('cashier', 'kitchen'), false);
  assert.equal(canAccessNav('cashier', 'reports'), false);

  assert.equal(canPerformAction('manager', 'refund_order'), true);
  assert.equal(canPerformAction('cashier', 'manage_shifts'), true);
  assert.equal(canPerformAction('cashier', 'refund_order'), false);
  assert.equal(canPerformAction('server', 'void_sent_item'), false);

  assert.equal(requiresPinToSwitchOperator({ role: 'server' }, { role: 'manager' }), true);
  assert.equal(requiresPinToSwitchOperator({ role: 'manager' }, { role: 'server' }), false);
});

test('close-shift blocker detects active and non-empty draft checks while ignoring empty drafts/closed/canceled', () => {
  const emptyDraft = makeOrder({ id: 'd-empty', serviceStatus: 'draft', lines: [] });
  const filledDraft = makeOrder({
    id: 'd-filled',
    serviceStatus: 'draft',
    lines: [
      {
        id: 'l1',
        menuItemId: 'm1',
        nameSnapshot: 'Focaccia',
        basePriceCentsSnapshot: 900,
        quantity: 1,
        selectedModifiers: [],
        unitPriceCentsSnapshot: 900,
        lineTotalCents: 900,
        station: 'pastry',
        addedAt: '2026-06-15T18:00:00.000Z',
        sent: false,
        sentAt: null,
        bumpedAt: null,
        voided: false,
        voidReason: null,
        voidedAt: null,
        lineNote: '',
        lineDiscountType: 'none',
        lineDiscountKind: null,
        lineDiscountValue: 0,
        lineDiscountLabel: null,
        lineDiscountRuleId: null,
        lineDiscountCents: 0,
        compReason: null,
        approvedBy: null,
      },
    ],
  });
  const sentOrder = makeOrder({ id: 'o-sent', serviceStatus: 'sent' });
  const closedOrder = makeOrder({ id: 'o-closed', serviceStatus: 'closed' });
  const canceledOrder = makeOrder({ id: 'o-canceled', serviceStatus: 'canceled' });

  const blockers = getBlockingOpenOrdersForShiftClose([
    emptyDraft,
    filledDraft,
    sentOrder,
    closedOrder,
    canceledOrder,
  ]);
  assert.deepEqual(
    blockers.map((o) => o.id).sort(),
    ['d-filled', 'o-sent']
  );
});

test('computeShiftCashMetrics accounts for opening float, cash sales, cash refunds, and paid in/out', () => {
  const shift: Shift = {
    id: 'shift-1',
    operatorId: 'op-1',
    operatorName: 'Elena Rostova',
    openedAt: '2026-06-15T10:00:00.000Z',
    closedAt: null,
    openingFloatCents: 20000,
    status: 'open',
    cashSalesCents: 0,
    cashRefundsCents: 0,
    paidInCents: 0,
    paidOutCents: 0,
    expectedCashCents: 20000,
    countedCashCents: null,
    varianceCents: null,
    varianceNote: null,
    movements: [
      {
        id: 'm1',
        timestamp: '2026-06-15T11:00:00.000Z',
        type: 'paid_in',
        amountCents: 5000,
        reason: 'Coins',
        operatorId: 'op-1',
        operatorName: 'Elena Rostova',
      },
      {
        id: 'm2',
        timestamp: '2026-06-15T12:00:00.000Z',
        type: 'paid_out',
        amountCents: 2000,
        reason: 'Ice',
        operatorId: 'op-1',
        operatorName: 'Elena Rostova',
      },
    ],
  };

  const ord = makeOrder({
    shiftId: 'shift-1',
    payments: [
      {
        id: 'p1',
        timestamp: '2026-06-15T13:00:00.000Z',
        shiftId: 'shift-1',
        method: 'cash',
        amountCents: 3500,
        operatorId: 'op-1',
        operatorName: 'Elena Rostova',
      },
    ],
    refunds: [
      {
        id: 'r1',
        timestamp: '2026-06-15T14:00:00.000Z',
        shiftId: 'shift-1',
        amountCents: 500,
        method: 'cash',
        reason: 'Overcharge',
        operatorId: 'op-1',
        operatorName: 'Elena Rostova',
      },
    ],
  });

  const metrics = computeShiftCashMetrics(shift, [ord]);
  assert.equal(metrics.cashSalesCents, 3500);
  assert.equal(metrics.cashRefundsCents, 500);
  assert.equal(metrics.expectedDrawerCashCents, 20000 + 3500 - 500 + 5000 - 2000);
});

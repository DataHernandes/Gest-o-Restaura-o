import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignSplitSlicesToRemaining,
  allocateCents,
  computeEqualSplit,
  computeItemSplit,
  expandOrderSplitUnits,
} from './billSplit';
import { MenuItem, Order, OrderLine, RestaurantSettings } from '../types';
import { recalculateOrderTotals } from './totals';

function makeSettings(overrides: Partial<RestaurantSettings> = {}): RestaurantSettings {
  return {
    name: 'Counter Bistro',
    address: '100 Main St',
    phone: '555-0100',
    receiptFooter: 'Thanks',
    timezone: 'America/New_York',
    currency: 'USD',
    taxRatePercent: 8.25,
    serviceChargeEnabled: false,
    serviceChargePercent: 18,
    receiptPrefix: 'CB-',
    nextReceiptNumber: 1,
    kdsWarnMinutes: 8,
    kdsLateMinutes: 15,
    registerTileStyle: 'photo',
    compReasons: ['Kitchen error'],
    ...overrides,
  };
}

function makeLine(partial: Partial<OrderLine> & { id: string; menuItemId: string; nameSnapshot: string; quantity: number; unitPriceCentsSnapshot: number }): OrderLine {
  return {
    basePriceCentsSnapshot: partial.unitPriceCentsSnapshot,
    selectedModifiers: [],
    lineTotalCents: partial.unitPriceCentsSnapshot * partial.quantity,
    station: 'grill',
    addedAt: '2026-01-01T12:00:00.000Z',
    sent: true,
    sentAt: '2026-01-01T12:01:00.000Z',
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
    ...partial,
  };
}

function makeOrder(lines: OrderLine[], settings: RestaurantSettings, menuItems: MenuItem[]): Order {
  const base: Order = {
    id: 'ord-test',
    orderNumber: 'ORD-9999',
    type: 'dine_in',
    tableNumber: 3,
    guestCount: 2,
    customerId: null,
    customerName: null,
    operatorId: 'op-1',
    operatorName: 'Sam',
    shiftId: 'sh-1',
    serviceStatus: 'sent',
    paymentStatus: 'unpaid',
    openedAt: '2026-01-01T12:00:00.000Z',
    sentAt: '2026-01-01T12:01:00.000Z',
    closedAt: null,
    lines,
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
  };
  return recalculateOrderTotals(base, settings, new Map(menuItems.map((m) => [m.id, m])));
}

const sampleMenu: MenuItem[] = [
  {
    id: 'm1',
    code: 'MAIN-01',
    name: 'King Salmon',
    category: 'mains',
    description: '',
    priceCents: 2400,
    taxCategory: 'standard',
    station: 'grill',
    available: true,
    archived: false,
    ingredientsAllergens: '',
    modifierGroupIds: [],
    image: null,
    imageAlt: '',
    trackStock: false,
    stockOnHand: 0,
    parLevel: 0,
    lowStockAt: 0,
    autoEightySixed: false,
  },
  {
    id: 'm2',
    code: 'DRK-01',
    name: 'Sparkling Water',
    category: 'drinks',
    description: '',
    priceCents: 500,
    taxCategory: 'exempt',
    station: 'bar',
    available: true,
    archived: false,
    ingredientsAllergens: '',
    modifierGroupIds: [],
    image: null,
    imageAlt: '',
    trackStock: false,
    stockOnHand: 0,
    parLevel: 0,
    lowStockAt: 0,
    autoEightySixed: false,
  },
  {
    id: 'm3',
    code: 'STR-01',
    name: 'Burrata',
    category: 'starters',
    description: '',
    priceCents: 1400,
    taxCategory: 'standard',
    station: 'cold',
    available: true,
    archived: false,
    ingredientsAllergens: '',
    modifierGroupIds: [],
    image: null,
    imageAlt: '',
    trackStock: false,
    stockOnHand: 0,
    parLevel: 0,
    lowStockAt: 0,
    autoEightySixed: false,
  },
];

test('allocateCents distributes odd remainders deterministically without losing cents', () => {
  assert.deepEqual(allocateCents(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(allocateCents(4039, [1, 1, 1]), [1347, 1346, 1346]);
  assert.deepEqual(allocateCents(10, [1, 3]), [3, 7]);
  assert.deepEqual(allocateCents(50, [0, 2, 0]), [0, 50, 0]);
});

test('computeEqualSplit divides odd cents fairly across guests and adds tips', () => {
  const res = computeEqualSplit(4039, 3, 20);
  assert.equal(res.baseCents, 1346);
  assert.equal(res.remainderCents, 1);
  assert.deepEqual(
    res.shares.map((s) => s.amountCents),
    [1347, 1346, 1346]
  );
  assert.equal(
    res.shares.reduce((sum, s) => sum + s.amountCents, 0),
    4039
  );
  assert.deepEqual(
    res.shares.map((s) => s.tipCents),
    [269, 269, 269]
  );
  assert.equal(res.grandTotalWithTipCents, 4039 + 269 * 3);
});

test('expandOrderSplitUnits skips voided lines and splits multi-quantity lines cleanly', () => {
  const settings = makeSettings();
  const order = makeOrder(
    [
      makeLine({
        id: 'l1',
        menuItemId: 'm1',
        nameSnapshot: 'King Salmon',
        quantity: 2,
        unitPriceCentsSnapshot: 2400,
        lineDiscountType: 'item',
        lineDiscountKind: 'amount',
        lineDiscountValue: 150,
      }),
      makeLine({
        id: 'l2',
        menuItemId: 'm2',
        nameSnapshot: 'Sparkling Water',
        quantity: 1,
        unitPriceCentsSnapshot: 500,
        voided: true,
      }),
    ],
    settings,
    sampleMenu
  );

  const units = expandOrderSplitUnits(order, new Map(sampleMenu.map((m) => [m.id, m])));
  assert.equal(units.length, 2);
  assert.equal(units[0].unitKey, 'l1#0');
  assert.equal(units[1].unitKey, 'l1#1');
  assert.equal(
    units.reduce((s, u) => s + u.netBeforeOrderDiscountCents, 0),
    2400 * 2 - 150 * 2
  );
});

test('computeItemSplit sums strictly to check total with tax-exempt items, service charge, and shared plates', () => {
  const settings = makeSettings({
    taxRatePercent: 8.25,
    serviceChargeEnabled: true,
    serviceChargePercent: 18,
  });

  const order = makeOrder(
    [
      makeLine({
        id: 'l1',
        menuItemId: 'm1',
        nameSnapshot: 'King Salmon',
        quantity: 2,
        unitPriceCentsSnapshot: 2400,
      }),
      makeLine({
        id: 'l2',
        menuItemId: 'm2',
        nameSnapshot: 'Sparkling Water',
        quantity: 1,
        unitPriceCentsSnapshot: 500,
      }),
      makeLine({
        id: 'l3',
        menuItemId: 'm3',
        nameSnapshot: 'Burrata',
        quantity: 1,
        unitPriceCentsSnapshot: 1400,
      }),
    ],
    settings,
    sampleMenu
  );

  const units = expandOrderSplitUnits(order, new Map(sampleMenu.map((m) => [m.id, m])));
  // Guest 1: 1 Salmon + Water + half Burrata
  // Guest 2: 1 Salmon + half Burrata
  const result = computeItemSplit(
    order,
    units,
    {
      'l1#0': ['g1'],
      'l1#1': ['g2'],
      'l2#0': ['g1'],
      'l3#0': ['g1', 'g2'],
    },
    ['g1', 'g2'],
    18
  );

  assert.equal(result.allUnitsAssigned, true);
  assert.equal(result.unassignedUnitsCount, 0);
  assert.equal(result.assignedTotalCents, order.totalDueCents);
  assert.equal(
    result.shares.reduce((s, g) => s + g.amountCents, 0),
    order.totalDueCents
  );
  // Guest 1 has higher subtotal and pays for Water, so share[0] > share[1]
  assert.ok(result.shares[0].amountCents > result.shares[1].amountCents);
  // Water is tax-exempt so Guest 1's net subtotal difference isn't taxed on the water
  assert.equal(result.shares[0].taxCents, result.shares[1].taxCents);
});

test('computeItemSplit reports unassigned units accurately when split is partial', () => {
  const settings = makeSettings();
  const order = makeOrder(
    [
      makeLine({
        id: 'l1',
        menuItemId: 'm1',
        nameSnapshot: 'King Salmon',
        quantity: 2,
        unitPriceCentsSnapshot: 2400,
      }),
    ],
    settings,
    sampleMenu
  );
  const units = expandOrderSplitUnits(order, new Map(sampleMenu.map((m) => [m.id, m])));
  const result = computeItemSplit(order, units, { 'l1#0': ['g1'] }, ['g1', 'g2'], 0);

  assert.equal(result.allUnitsAssigned, false);
  assert.equal(result.unassignedUnitsCount, 1);
  assert.equal(result.unassignedNetCents, 2400);
  assert.equal(result.assignedTotalCents + result.unassignedEstimatedTotalCents, order.totalDueCents);
});

test('alignSplitSlicesToRemaining preserves exact balance when prior payments exist', () => {
  const aligned = alignSplitSlicesToRemaining(
    [
      { guestNumber: 1, amountCents: 2000, tipCents: 300, method: 'card_demo' },
      { guestNumber: 2, amountCents: 2000, tipCents: 300, method: 'cash' },
    ],
    3001
  );
  assert.equal(aligned.reduce((s, x) => s + x.amountCents, 0), 3001);
  assert.deepEqual(
    aligned.map((x) => x.amountCents),
    [1501, 1500]
  );
});

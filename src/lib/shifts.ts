import { Order, Shift } from '../types';

export interface ShiftReconciliation {
  orderCount: number;
  cashSalesCents: number;
  cardSalesCents: number;
  totalSalesCents: number;
  totalDiscountCents: number;
  totalTaxCents: number;
  totalRefundsCents: number;
  cashRefundsCents: number;
  paidInCents: number;
  paidOutCents: number;
  expectedDrawerCashCents: number;
}

/**
 * Rebuilds shift totals from the payment, refund and cash-movement records.
 * This avoids relying on stale cached totals while a shift is still open.
 * Older records without a shiftId are attributed to their parent order's shift.
 */
export function calculateShiftReconciliation(
  shift: Shift,
  orders: Order[],
  historicalOrders: Order[] = []
): ShiftReconciliation {
  const uniqueOrders = new Map<string, Order>();
  for (const order of [...orders, ...historicalOrders]) {
    uniqueOrders.set(order.id, order);
  }
  const allOrders = Array.from(uniqueOrders.values());
  const shiftOrders = allOrders.filter(
    (order) =>
      order.shiftId === shift.id ||
      (order.payments ?? []).some((payment) => payment.shiftId === shift.id) ||
      (order.refunds ?? []).some((refund) => refund.shiftId === shift.id)
  );

  let cashSalesCents = 0;
  let cardSalesCents = 0;
  let totalRefundsCents = 0;
  let cashRefundsCents = 0;

  for (const order of allOrders) {
    for (const payment of order.payments ?? []) {
      const belongsToShift =
        payment.shiftId === shift.id ||
        (payment.shiftId == null && order.shiftId === shift.id);
      if (!belongsToShift) continue;

      if (payment.method === 'cash') cashSalesCents += payment.amountCents;
      else cardSalesCents += payment.amountCents;
    }

    const orderRefunds = order.refunds ?? [];
    for (const refund of orderRefunds) {
      const belongsToShift =
        refund.shiftId === shift.id ||
        (refund.shiftId == null && order.shiftId === shift.id);
      if (!belongsToShift) continue;

      totalRefundsCents += refund.amountCents;
      if (refund.method === 'cash') cashRefundsCents += refund.amountCents;
    }

    // Legacy orders may only contain the refunded aggregate, without refund rows.
    if (orderRefunds.length === 0 && order.shiftId === shift.id) {
      totalRefundsCents += order.refundedAmountCents;
    }
  }

  // Preserve the legacy cash-refund aggregate when older data has no refund details.
  if (cashRefundsCents === 0 && !allOrders.some((order) =>
    (order.refunds ?? []).some((refund) => refund.shiftId === shift.id || (refund.shiftId === null && order.shiftId === shift.id))
  )) {
    cashRefundsCents = shift.cashRefundsCents;
  }

  const movements =
    shift.cashMovements && shift.cashMovements.length > 0
      ? shift.cashMovements
      : shift.movements ?? [];
  const paidInCents = movements.length > 0
    ? movements.reduce((sum, movement) => sum + (movement.type === 'paid_in' ? movement.amountCents : 0), 0)
    : shift.paidInCents;
  const paidOutCents = movements.length > 0
    ? movements.reduce((sum, movement) => sum + (movement.type === 'paid_out' ? movement.amountCents : 0), 0)
    : shift.paidOutCents;

  const totalDiscountCents = shiftOrders.reduce((sum, order) => sum + order.discountCents, 0);
  const totalTaxCents = shiftOrders.reduce((sum, order) => sum + order.taxCents, 0);
  const expectedDrawerCashCents =
    shift.openingFloatCents + cashSalesCents - cashRefundsCents + paidInCents - paidOutCents;

  return {
    orderCount: shiftOrders.length,
    cashSalesCents,
    cardSalesCents,
    totalSalesCents: cashSalesCents + cardSalesCents,
    totalDiscountCents,
    totalTaxCents,
    totalRefundsCents,
    cashRefundsCents,
    paidInCents,
    paidOutCents,
    expectedDrawerCashCents,
  };
}

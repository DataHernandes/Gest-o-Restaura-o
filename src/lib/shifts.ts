import { Order, Shift } from '../types';

export function isOrderOpenForShiftClose(order: Order): boolean {
  if (order.serviceStatus === 'closed' || order.serviceStatus === 'canceled') {
    return false;
  }
  if (order.serviceStatus === 'draft') {
    return order.lines.some((line) => !line.voided);
  }
  return true;
}

export function getBlockingOpenOrdersForShiftClose(orders: Order[]): Order[] {
  return orders
    .filter(isOrderOpenForShiftClose)
    .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
}

export interface ShiftCashMetrics {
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

export function computeShiftCashMetrics(
  shift: Shift,
  orders: Order[]
): ShiftCashMetrics {
  const shiftOrders = orders.filter((o) => o.shiftId === shift.id);

  let cashSalesCents = 0;
  let cardSalesCents = 0;
  let totalDiscountCents = 0;
  let totalTaxCents = 0;
  let totalRefundsCents = 0;
  let cashRefundsCents = 0;

  for (const ord of shiftOrders) {
    totalDiscountCents += ord.discountCents;
    totalTaxCents += ord.taxCents;
    totalRefundsCents += ord.refundedAmountCents;

    for (const p of ord.payments) {
      if (p.method === 'cash') cashSalesCents += p.amountCents;
      else cardSalesCents += p.amountCents;
    }

    for (const r of ord.refunds) {
      if (r.method === 'cash') cashRefundsCents += r.amountCents;
    }
  }

  let paidInCents = 0;
  let paidOutCents = 0;
  const movementsList = shift.cashMovements || shift.movements || [];
  for (const m of movementsList) {
    if (m.type === 'paid_in') paidInCents += m.amountCents;
    else paidOutCents += m.amountCents;
  }

  const expectedDrawerCashCents =
    shift.openingFloatCents +
    cashSalesCents -
    cashRefundsCents +
    paidInCents -
    paidOutCents;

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

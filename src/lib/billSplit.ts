import { MenuItem, Order } from '../types';

export type SplitMode = 'equal' | 'items';

export interface SplitUnit {
  unitKey: string;
  lineId: string;
  unitIndex: number;
  unitCountInLine: number;
  menuItemId: string;
  name: string;
  modifiersSummary: string;
  grossCents: number;
  lineDiscountCents: number;
  netBeforeOrderDiscountCents: number;
  taxExempt: boolean;
}

export interface GuestEqualShare {
  guestIndex: number;
  amountCents: number;
  tipCents: number;
  totalWithTipCents: number;
}

export interface EqualSplitResult {
  targetCents: number;
  guestCount: number;
  tipPercent: number;
  baseCents: number;
  remainderCents: number;
  totalTipCents: number;
  grandTotalWithTipCents: number;
  shares: GuestEqualShare[];
}

export interface GuestItemShare {
  guestId: string;
  guestIndex: number;
  unitKeys: string[];
  itemCount: number;
  grossSubtotalCents: number;
  lineDiscountCents: number;
  orderDiscountCents: number;
  netSubtotalCents: number;
  serviceChargeCents: number;
  taxCents: number;
  amountCents: number;
  tipCents: number;
  totalWithTipCents: number;
}

export interface ItemSplitResult {
  orderTotalCents: number;
  assignedTotalCents: number;
  unassignedUnitsCount: number;
  unassignedNetCents: number;
  unassignedEstimatedTotalCents: number;
  allUnitsAssigned: boolean;
  totalTipCents: number;
  grandTotalWithTipCents: number;
  shares: GuestItemShare[];
}

export interface AppliedSplitSlice {
  guestNumber: number;
  amountCents: number;
  tipCents: number;
  method: 'card_demo' | 'cash';
}

/**
 * Largest-remainder integer allocation that always sums strictly to `totalCents`
 * when at least one weight is positive and `totalCents > 0`.
 */
export function allocateCents(totalCents: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const safeTotal = Math.round(totalCents);
  if (safeTotal <= 0) return weights.map(() => 0);

  const positiveWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const weightSum = positiveWeights.reduce((sum, w) => sum + w, 0);
  if (weightSum <= 0) return weights.map(() => 0);

  const exacts = positiveWeights.map((w) => (safeTotal * w) / weightSum);
  const floors = exacts.map((v) => Math.floor(v));
  const assigned = floors.reduce((sum, v) => sum + v, 0);
  let remainder = safeTotal - assigned;

  const rankedIndices = exacts
    .map((v, index) => ({
      index,
      frac: v - floors[index],
      weight: positiveWeights[index],
    }))
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => {
      if (Math.abs(b.frac - a.frac) > 1e-9) return b.frac - a.frac;
      return a.index - b.index;
    });

  let cursor = 0;
  while (remainder > 0 && rankedIndices.length > 0) {
    const target = rankedIndices[cursor % rankedIndices.length];
    floors[target.index] += 1;
    remainder -= 1;
    cursor += 1;
  }

  return floors;
}

export function computeEqualSplit(
  targetCents: number,
  guestCount: number,
  tipPercent = 0
): EqualSplitResult {
  const safeTarget = Math.max(0, Math.round(targetCents));
  const safeGuests = Math.min(20, Math.max(1, Math.round(guestCount || 1)));
  const safeTipPct = Math.max(0, Number.isFinite(tipPercent) ? tipPercent : 0);

  const baseCents = Math.floor(safeTarget / safeGuests);
  const remainderCents = safeTarget % safeGuests;

  const shares: GuestEqualShare[] = [];
  let totalTipCents = 0;

  for (let i = 0; i < safeGuests; i += 1) {
    const amountCents = baseCents + (i < remainderCents ? 1 : 0);
    const tipCents = Math.round((amountCents * safeTipPct) / 100);
    totalTipCents += tipCents;
    shares.push({
      guestIndex: i,
      amountCents,
      tipCents,
      totalWithTipCents: amountCents + tipCents,
    });
  }

  return {
    targetCents: safeTarget,
    guestCount: safeGuests,
    tipPercent: safeTipPct,
    baseCents,
    remainderCents,
    totalTipCents,
    grandTotalWithTipCents: safeTarget + totalTipCents,
    shares,
  };
}

export function expandOrderSplitUnits(
  order: Order,
  menuItemsMap?: Map<string, MenuItem>
): SplitUnit[] {
  const units: SplitUnit[] = [];

  for (const line of order.lines) {
    if (line.voided || line.quantity <= 0) continue;

    const lineGross =
      line.lineTotalCents > 0
        ? line.lineTotalCents
        : line.unitPriceCentsSnapshot * line.quantity;
    const lineDiscount = Math.min(lineGross, Math.max(0, line.lineDiscountCents || 0));
    const lineNet = Math.max(0, lineGross - lineDiscount);

    const equalWeights = Array.from({ length: line.quantity }, () => 1);
    const unitNets = allocateCents(lineNet, equalWeights);
    const unitDiscounts = allocateCents(lineDiscount, equalWeights);

    const modSummary = line.selectedModifiers.map((m) => m.optionName).join(', ');
    const menuItem = menuItemsMap?.get(line.menuItemId);
    const taxExempt = menuItem ? menuItem.taxCategory === 'exempt' : false;

    for (let u = 0; u < line.quantity; u += 1) {
      const netBeforeOrderDiscountCents = unitNets[u] ?? 0;
      const lineDiscountCents = unitDiscounts[u] ?? 0;
      units.push({
        unitKey: `${line.id}#${u}`,
        lineId: line.id,
        unitIndex: u,
        unitCountInLine: line.quantity,
        menuItemId: line.menuItemId,
        name: line.nameSnapshot,
        modifiersSummary: modSummary,
        grossCents: netBeforeOrderDiscountCents + lineDiscountCents,
        lineDiscountCents,
        netBeforeOrderDiscountCents,
        taxExempt,
      });
    }
  }

  return units;
}

export function computeItemSplit(
  order: Order,
  units: SplitUnit[],
  unitAssignments: Record<string, string[]>,
  guestIds: string[],
  tipPercent = 0
): ItemSplitResult {
  const safeGuestIds = guestIds.length > 0 ? guestIds : ['g1'];
  const guestIndexById = new Map(safeGuestIds.map((id, idx) => [id, idx]));
  const safeTipPct = Math.max(0, Number.isFinite(tipPercent) ? tipPercent : 0);

  const buckets = safeGuestIds.map((guestId, guestIndex) => ({
    guestId,
    guestIndex,
    unitKeys: [] as string[],
    itemCount: 0,
    grossSubtotalCents: 0,
    lineDiscountCents: 0,
    netBeforeOrderDiscountCents: 0,
    taxableNetBeforeOrderDiscountCents: 0,
  }));

  let unassignedUnitsCount = 0;
  let unassignedNetCents = 0;
  let totalOrderNetBeforeDiscount = 0;
  let totalOrderTaxableBeforeDiscount = 0;

  for (const unit of units) {
    totalOrderNetBeforeDiscount += unit.netBeforeOrderDiscountCents;
    if (!unit.taxExempt) {
      totalOrderTaxableBeforeDiscount += unit.netBeforeOrderDiscountCents;
    }

    const rawAssigned = unitAssignments[unit.unitKey] || [];
    const uniqueAssigned = Array.from(new Set(rawAssigned)).filter((gid) =>
      guestIndexById.has(gid)
    );

    if (uniqueAssigned.length === 0) {
      unassignedUnitsCount += 1;
      unassignedNetCents += unit.netBeforeOrderDiscountCents;
      continue;
    }

    const shareWeights = uniqueAssigned.map(() => 1);
    const netParts = allocateCents(unit.netBeforeOrderDiscountCents, shareWeights);
    const discParts = allocateCents(unit.lineDiscountCents, shareWeights);

    uniqueAssigned.forEach((gid, partIdx) => {
      const idx = guestIndexById.get(gid)!;
      const bucket = buckets[idx];
      const netPart = netParts[partIdx] ?? 0;
      const discPart = discParts[partIdx] ?? 0;
      bucket.unitKeys.push(unit.unitKey);
      bucket.itemCount += 1 / uniqueAssigned.length;
      bucket.netBeforeOrderDiscountCents += netPart;
      bucket.lineDiscountCents += discPart;
      bucket.grossSubtotalCents += netPart + discPart;
      if (!unit.taxExempt) {
        bucket.taxableNetBeforeOrderDiscountCents += netPart;
      }
    });
  }

  const allUnitsAssigned = unassignedUnitsCount === 0;
  const totalAssignedNet = buckets.reduce(
    (sum, b) => sum + b.netBeforeOrderDiscountCents,
    0
  );
  const totalAssignedTaxable = buckets.reduce(
    (sum, b) => sum + b.taxableNetBeforeOrderDiscountCents,
    0
  );

  const poolOrderDiscount = allUnitsAssigned
    ? order.orderDiscountCents
    : totalOrderNetBeforeDiscount > 0
    ? Math.round((order.orderDiscountCents * totalAssignedNet) / totalOrderNetBeforeDiscount)
    : 0;

  const orderDiscPerGuest = allocateCents(
    poolOrderDiscount,
    buckets.map((b) => b.netBeforeOrderDiscountCents)
  );

  const guestNetSubtotals = buckets.map((b, i) =>
    Math.max(0, b.netBeforeOrderDiscountCents - (orderDiscPerGuest[i] ?? 0))
  );

  const poolServiceCharge = allUnitsAssigned
    ? order.serviceChargeCents
    : totalOrderNetBeforeDiscount > 0
    ? Math.round((order.serviceChargeCents * totalAssignedNet) / totalOrderNetBeforeDiscount)
    : 0;

  const serviceChargePerGuest = allocateCents(poolServiceCharge, guestNetSubtotals);

  const poolTax = allUnitsAssigned
    ? order.taxCents
    : totalOrderTaxableBeforeDiscount > 0
    ? Math.round((order.taxCents * totalAssignedTaxable) / totalOrderTaxableBeforeDiscount)
    : 0;

  const taxableWeights = buckets.map((b, i) =>
    b.netBeforeOrderDiscountCents > 0
      ? Math.round(
          (b.taxableNetBeforeOrderDiscountCents * guestNetSubtotals[i]) /
            b.netBeforeOrderDiscountCents
        )
      : 0
  );

  const hasTaxableWeights = taxableWeights.some((w) => w > 0);
  const taxPerGuest = allocateCents(
    poolTax,
    hasTaxableWeights ? taxableWeights : guestNetSubtotals
  );

  let shares: GuestItemShare[] = buckets.map((b, i) => {
    const netSubtotalCents = guestNetSubtotals[i] ?? 0;
    const serviceChargeCents = serviceChargePerGuest[i] ?? 0;
    const taxCents = taxPerGuest[i] ?? 0;
    const amountCents = netSubtotalCents + serviceChargeCents + taxCents;
    return {
      guestId: b.guestId,
      guestIndex: b.guestIndex,
      unitKeys: b.unitKeys,
      itemCount: Number(b.itemCount.toFixed(2)),
      grossSubtotalCents: b.grossSubtotalCents,
      lineDiscountCents: b.lineDiscountCents,
      orderDiscountCents: orderDiscPerGuest[i] ?? 0,
      netSubtotalCents,
      serviceChargeCents,
      taxCents,
      amountCents,
      tipCents: 0,
      totalWithTipCents: amountCents,
    };
  });

  // Guarantee exact cent parity when every item unit on the check is assigned
  if (allUnitsAssigned && units.length > 0) {
    const currentSum = shares.reduce((sum, s) => sum + s.amountCents, 0);
    const diff = order.totalDueCents - currentSum;
    if (diff !== 0) {
      const targetIdx = shares.findIndex((s) => s.amountCents > 0);
      const fixIdx = targetIdx >= 0 ? targetIdx : 0;
      if (shares[fixIdx]) {
        shares[fixIdx] = {
          ...shares[fixIdx],
          taxCents: Math.max(0, shares[fixIdx].taxCents + diff),
          amountCents: Math.max(0, shares[fixIdx].amountCents + diff),
        };
      }
    }
  }

  let totalTipCents = 0;
  shares = shares.map((share) => {
    const tipCents = Math.round((share.amountCents * safeTipPct) / 100);
    totalTipCents += tipCents;
    return {
      ...share,
      tipCents,
      totalWithTipCents: share.amountCents + tipCents,
    };
  });

  const assignedTotalCents = shares.reduce((sum, s) => sum + s.amountCents, 0);
  const unassignedEstimatedTotalCents = allUnitsAssigned
    ? 0
    : Math.max(0, order.totalDueCents - assignedTotalCents);

  return {
    orderTotalCents: order.totalDueCents,
    assignedTotalCents,
    unassignedUnitsCount,
    unassignedNetCents,
    unassignedEstimatedTotalCents,
    allUnitsAssigned,
    totalTipCents,
    grandTotalWithTipCents: assignedTotalCents + totalTipCents,
    shares,
  };
}

/**
 * Aligns non-zero guest payment slices to a remaining check balance (e.g. when
 * prior partial payments were already recorded on the order).
 */
export function alignSplitSlicesToRemaining(
  slices: AppliedSplitSlice[],
  remainingBalanceCents: number
): AppliedSplitSlice[] {
  const nonZero = slices.filter((s) => s.amountCents > 0);
  if (nonZero.length === 0) return [];
  const safeRemaining = Math.max(0, Math.round(remainingBalanceCents));
  const currentSum = nonZero.reduce((sum, s) => sum + s.amountCents, 0);
  if (currentSum === safeRemaining) return nonZero;

  const adjustedAmounts = allocateCents(
    safeRemaining,
    nonZero.map((s) => s.amountCents)
  );

  return nonZero
    .map((slice, idx) => ({
      ...slice,
      amountCents: adjustedAmounts[idx] ?? 0,
    }))
    .filter((s) => s.amountCents > 0);
}

import { useEffect, useMemo, useState } from 'react';
import { MenuItem, Order } from '../types';
import { formatCents } from '../storage';
import { useI18n } from '../i18n/I18nContext';
import {
  AppliedSplitSlice,
  SplitMode,
  alignSplitSlicesToRemaining,
  computeEqualSplit,
  computeItemSplit,
  expandOrderSplitUnits,
} from '../lib/billSplit';
import { Modal } from './Modal';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Minus,
  Plus,
  ReceiptText,
  Split,
  Users,
  X,
} from 'lucide-react';

interface BillSplitModalProps {
  open: boolean;
  order: Order | null;
  menuItemsMap?: Map<string, MenuItem>;
  submitLabel?: string;
  onClose: () => void;
  onApplySplit: (slices: AppliedSplitSlice[]) => void;
}

type TipPreset = '0' | '15' | '18' | '20' | '22' | 'custom';

export function BillSplitModal({
  open,
  order,
  menuItemsMap,
  submitLabel,
  onClose,
  onApplySplit,
}: BillSplitModalProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<SplitMode>('equal');
  const [equalGuestCount, setEqualGuestCount] = useState<number>(2);
  const [tipPreset, setTipPreset] = useState<TipPreset>('0');
  const [customTipPct, setCustomTipPct] = useState<string>('15');
  const [itemGuestIds, setItemGuestIds] = useState<string[]>(['g1', 'g2']);
  const [unitAssignments, setUnitAssignments] = useState<Record<string, string[]>>({});
  const [guestMethods, setGuestMethods] = useState<Record<number, 'card_demo' | 'cash'>>({});

  useEffect(() => {
    if (open && order) {
      const initialGuests = Math.min(20, Math.max(2, order.guestCount || 2));
      const initialItemCount = Math.min(6, initialGuests);
      setMode('equal');
      setEqualGuestCount(initialGuests);
      setTipPreset('0');
      setCustomTipPct('15');
      setItemGuestIds(
        Array.from({ length: initialItemCount }, (_, i) => `g${i + 1}`)
      );
      setUnitAssignments({});
      setGuestMethods({});
    }
  }, [open, order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeTipPercent = useMemo(() => {
    if (tipPreset === 'custom') {
      const parsed = parseFloat(customTipPct);
      return Number.isFinite(parsed) && parsed > 0 ? Math.min(100, parsed) : 0;
    }
    return Number(tipPreset) || 0;
  }, [tipPreset, customTipPct]);

  const splitUnits = useMemo(() => {
    if (!order) return [];
    return expandOrderSplitUnits(order, menuItemsMap);
  }, [order, menuItemsMap]);

  const remainingBalanceCents = order
    ? Math.max(0, order.totalDueCents - order.amountPaidCents)
    : 0;

  const equalResult = useMemo(
    () => computeEqualSplit(remainingBalanceCents, equalGuestCount, activeTipPercent),
    [remainingBalanceCents, equalGuestCount, activeTipPercent]
  );

  const itemResult = useMemo(() => {
    if (!order) {
      return null;
    }
    return computeItemSplit(
      order,
      splitUnits,
      unitAssignments,
      itemGuestIds,
      activeTipPercent
    );
  }, [order, splitUnits, unitAssignments, itemGuestIds, activeTipPercent]);

  if (!open || !order) return null;

  const orderMeta =
    order.type === 'dine_in'
      ? t('billSplit.orderMetaDineIn', {
          orderNum: order.orderNumber,
          table: order.tableNumber ?? t('common.na'),
        })
      : t('billSplit.orderMetaTakeaway', { orderNum: order.orderNumber });

  const hasPayableBalance = remainingBalanceCents > 0 && splitUnits.length > 0;

  const setMethodForGuest = (guestIdx: number, method: 'card_demo' | 'cash') => {
    setGuestMethods((prev) => ({ ...prev, [guestIdx]: method }));
  };

  const getMethodForGuest = (guestIdx: number): 'card_demo' | 'cash' =>
    guestMethods[guestIdx] || 'card_demo';

  const handleAssignUnitToGuest = (unitKey: string, guestId: string) => {
    setUnitAssignments((prev) => {
      const current = prev[unitKey] || [];
      if (current.length === 1 && current[0] === guestId) {
        const next = { ...prev };
        delete next[unitKey];
        return next;
      }
      return { ...prev, [unitKey]: [guestId] };
    });
  };

  const handleToggleShareUnitAll = (unitKey: string) => {
    setUnitAssignments((prev) => {
      const current = prev[unitKey] || [];
      const isSharedAll =
        itemGuestIds.length > 0 &&
        itemGuestIds.every((gid) => current.includes(gid));
      if (isSharedAll) {
        const next = { ...prev };
        delete next[unitKey];
        return next;
      }
      return { ...prev, [unitKey]: [...itemGuestIds] };
    });
  };

  const handleSplitAllEvenly = () => {
    const next: Record<string, string[]> = {};
    splitUnits.forEach((u) => {
      next[u.unitKey] = [...itemGuestIds];
    });
    setUnitAssignments(next);
  };

  const handleClearAssignments = () => {
    setUnitAssignments({});
  };

  const handleAddItemGuest = () => {
    if (itemGuestIds.length >= 12) return;
    let nextNum = itemGuestIds.length + 1;
    while (itemGuestIds.includes(`g${nextNum}`)) {
      nextNum += 1;
    }
    setItemGuestIds((prev) => [...prev, `g${nextNum}`]);
  };

  const handleRemoveItemGuest = (guestId: string) => {
    if (itemGuestIds.length <= 2) return;
    setItemGuestIds((prev) => prev.filter((id) => id !== guestId));
    setUnitAssignments((prev) => {
      const next: Record<string, string[]> = {};
      for (const [k, assigned] of Object.entries(prev) as Array<[string, string[]]>) {
        const filtered = assigned.filter((id) => id !== guestId);
        if (filtered.length > 0) {
          next[k] = filtered;
        }
      }
      return next;
    });
  };

  const canApply =
    hasPayableBalance &&
    (mode === 'equal' || Boolean(itemResult && itemResult.allUnitsAssigned));

  const handleConfirmApply = () => {
    if (!canApply) return;
    const rawSlices: AppliedSplitSlice[] =
      mode === 'equal'
        ? equalResult.shares.map((share, idx) => ({
            guestNumber: idx + 1,
            amountCents: share.amountCents,
            tipCents: share.tipCents,
            method: getMethodForGuest(idx),
          }))
        : (itemResult?.shares || []).map((share, idx) => ({
            guestNumber: idx + 1,
            amountCents: share.amountCents,
            tipCents: share.tipCents,
            method: getMethodForGuest(idx),
          }));

    const aligned = alignSplitSlicesToRemaining(rawSlices, remainingBalanceCents);
    if (aligned.length > 0) {
      onApplySplit(aligned);
    }
  };

  const activeGrandTotalWithTip =
    mode === 'equal'
      ? equalResult.grandTotalWithTipCents
      : itemResult?.grandTotalWithTipCents ?? 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      titleId="bill-split-title"
      maxWidthClass="max-w-[780px]"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#DEDFD8] bg-[#F7F6F3] flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Split className="w-4 h-4 text-[#3D580B] shrink-0" />
            <h2
              id="bill-split-title"
              className="font-serif font-semibold text-[18px] text-[#282824] truncate"
            >
              {t('billSplit.title')}
            </h2>
          </div>
          <p className="text-[13px] text-[#63635D] mt-0.5 flex flex-wrap items-center gap-x-2">
            <span>{orderMeta}</span>
            <span>·</span>
            <span className="font-semibold text-[#282824] tabular-nums">
              {order.amountPaidCents > 0
                ? `${t('billSplit.remainingToSplit')}: ${formatCents(remainingBalanceCents)}`
                : `${t('billSplit.checkTotalLabel')}: ${formatCents(order.totalDueCents)}`}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('billSplit.closeAria')}
          className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-[#63635D] hover:bg-[#DEDFD8]/50 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {splitUnits.length === 0 ? (
          <div className="p-8 text-center rounded-lg border border-dashed border-[#DEDFD8] bg-[#F7F6F3] text-[#63635D] text-[14px]">
            {t('billSplit.noItemsToSplit')}
          </div>
        ) : (
          <>
            {order.amountPaidCents > 0 && (
              <div className="p-3 rounded-lg bg-[#FFF2D1] border border-[#825400]/30 text-[#825400] text-[12px] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {t('billSplit.priorPaidNotice', {
                    amount: formatCents(order.amountPaidCents),
                    remaining: formatCents(remainingBalanceCents),
                  })}
                </span>
              </div>
            )}

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label={t('billSplit.title')}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'equal'}
                onClick={() => setMode('equal')}
                className={`h-11 rounded-lg border px-3 text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                  mode === 'equal'
                    ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                    : 'bg-white border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>{t('billSplit.modeEqual')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'items'}
                onClick={() => setMode('items')}
                className={`h-11 rounded-lg border px-3 text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                  mode === 'items'
                    ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                    : 'bg-white border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                }`}
              >
                <ReceiptText className="w-4 h-4" />
                <span>{t('billSplit.modeItems')}</span>
              </button>
            </div>

            {/* Optional Tip Strip */}
            <div className="p-3 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
                {t('billSplit.tipLabel')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['0', '15', '18', '20', '22', 'custom'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={tipPreset === preset}
                    onClick={() => setTipPreset(preset)}
                    className={`h-9 px-2.5 rounded-md border text-[12px] font-semibold transition-colors ${
                      tipPreset === preset
                        ? 'bg-[#282824] border-[#282824] text-white'
                        : 'bg-white border-[#DEDFD8] text-[#282824] hover:bg-[#ecebe6]'
                    }`}
                  >
                    {preset === '0'
                      ? t('billSplit.noTip')
                      : preset === 'custom'
                      ? t('billSplit.customTipPct')
                      : `${preset}%`}
                  </button>
                ))}
                {tipPreset === 'custom' && (
                  <div className="relative w-20">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="1"
                      aria-label={t('billSplit.customTipAria')}
                      value={customTipPct}
                      onChange={(e) => setCustomTipPct(e.target.value)}
                      className="w-full h-9 px-2 pr-5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-semibold tabular-nums text-right"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[12px] text-[#63635D]">
                      %
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* EQUAL SPLIT MODE */}
            {mode === 'equal' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Guest Count Selector */}
                  <div className="p-4 rounded-lg border border-[#DEDFD8] bg-white flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
                        {t('billSplit.guestsLabel')}
                      </span>
                      <div className="flex items-center gap-1">
                        {[2, 3, 4, 5, 6].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setEqualGuestCount(n)}
                            aria-pressed={equalGuestCount === n}
                            className={`w-8 h-8 rounded border text-[12px] font-bold tabular-nums ${
                              equalGuestCount === n
                                ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                                : 'bg-[#F7F6F3] border-[#DEDFD8] text-[#282824] hover:bg-[#ecebe6]'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        aria-label={t('billSplit.decreaseGuestsAria')}
                        disabled={equalGuestCount <= 2}
                        onClick={() => setEqualGuestCount((c) => Math.max(2, c - 1))}
                        className="w-11 h-11 rounded-lg border border-[#DEDFD8] bg-[#F7F6F3] flex items-center justify-center text-[#282824] hover:bg-[#ecebe6] disabled:opacity-40"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-[28px] font-bold text-[#282824] tabular-nums">
                        {equalGuestCount}
                      </span>
                      <button
                        type="button"
                        aria-label={t('billSplit.increaseGuestsAria')}
                        disabled={equalGuestCount >= 20}
                        onClick={() => setEqualGuestCount((c) => Math.min(20, c + 1))}
                        className="w-11 h-11 rounded-lg border border-[#DEDFD8] bg-[#F7F6F3] flex items-center justify-center text-[#282824] hover:bg-[#ecebe6] disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Per Guest Hero Summary */}
                  <div className="p-4 rounded-lg border border-[#3D580B]/30 bg-[#EDF3E4] flex flex-col justify-between">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#3D580B]">
                      {t('billSplit.perGuestHero')}
                    </span>
                    <div className="my-1 flex items-baseline gap-2">
                      <span className="text-[28px] font-bold text-[#282824] tabular-nums leading-tight">
                        {equalResult.remainderCents > 0
                          ? `${formatCents(equalResult.baseCents)}–${formatCents(
                              equalResult.baseCents + 1
                            )}`
                          : formatCents(equalResult.baseCents)}
                      </span>
                      {activeTipPercent > 0 && equalResult.shares[0] && (
                        <span className="text-[13px] font-semibold text-[#3D580B] tabular-nums">
                          ({t('billSplit.tipAmountLine', { pct: activeTipPercent })}:{' '}
                          {formatCents(equalResult.shares[0].tipCents)})
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#3D580B]/90">
                      {equalResult.remainderCents === 1
                        ? t('billSplit.remainderNoteOne', {
                            total: formatCents(remainingBalanceCents),
                          })
                        : equalResult.remainderCents > 1
                        ? t('billSplit.remainderNote', {
                            count: equalResult.remainderCents,
                            total: formatCents(remainingBalanceCents),
                          })
                        : t('billSplit.allAssignedReady', {
                            total: formatCents(remainingBalanceCents),
                          })}
                    </p>
                  </div>
                </div>

                {/* Guest Share Breakdown Rows */}
                <div className="divide-y divide-[#DEDFD8] border border-[#DEDFD8] rounded-lg bg-white">
                  {equalResult.shares.map((share, idx) => {
                    const method = getMethodForGuest(idx);
                    return (
                      <div
                        key={share.guestIndex}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-[#F7F6F3] border border-[#DEDFD8] text-[12px] font-bold text-[#282824] flex items-center justify-center tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="text-[14px] font-semibold text-[#282824]">
                              {t('billSplit.guestNumber', { num: idx + 1 })}
                            </div>
                            {share.tipCents > 0 && (
                              <div className="text-[12px] text-[#63635D] tabular-nums">
                                {formatCents(share.amountCents)} +{' '}
                                {formatCents(share.tipCents)} {t('common.tip').toLowerCase()}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="inline-flex rounded-md border border-[#DEDFD8] bg-[#F7F6F3] p-0.5">
                            <button
                              type="button"
                              aria-pressed={method === 'card_demo'}
                              onClick={() => setMethodForGuest(idx, 'card_demo')}
                              className={`h-8 px-2.5 rounded text-[12px] font-semibold flex items-center gap-1 ${
                                method === 'card_demo'
                                  ? 'bg-white text-[#282824] shadow-xs'
                                  : 'text-[#63635D] hover:text-[#282824]'
                              }`}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              {t('billSplit.methodToggleCard')}
                            </button>
                            <button
                              type="button"
                              aria-pressed={method === 'cash'}
                              onClick={() => setMethodForGuest(idx, 'cash')}
                              className={`h-8 px-2.5 rounded text-[12px] font-semibold flex items-center gap-1 ${
                                method === 'cash'
                                  ? 'bg-white text-[#282824] shadow-xs'
                                  : 'text-[#63635D] hover:text-[#282824]'
                              }`}
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              {t('billSplit.methodToggleCash')}
                            </button>
                          </div>

                          <div className="text-right min-w-[78px]">
                            <div className="text-[16px] font-bold text-[#282824] tabular-nums">
                              {formatCents(share.totalWithTipCents)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* BY-ITEMS SPLIT MODE */}
            {mode === 'items' && itemResult && (
              <div className="space-y-3.5">
                {/* Guest Strip + Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {itemGuestIds.map((gid, idx) => (
                      <span
                        key={gid}
                        className="inline-flex items-center gap-1 pl-2.5 pr-1.5 h-9 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-semibold text-[#282824]"
                      >
                        <span>{t('billSplit.guestNumber', { num: idx + 1 })}</span>
                        {itemGuestIds.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemGuest(gid)}
                            aria-label={t('billSplit.removeGuestAria', { num: idx + 1 })}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#63635D] hover:text-[#AD3030] hover:bg-[#FDECEC]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </span>
                    ))}
                    {itemGuestIds.length < 12 && (
                      <button
                        type="button"
                        onClick={handleAddItemGuest}
                        className="h-9 px-3 rounded-md border border-dashed border-[#3D580B] text-[#3D580B] text-[13px] font-semibold hover:bg-[#EDF3E4]"
                      >
                        {t('billSplit.addGuest')}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSplitAllEvenly}
                      className="h-9 px-3 rounded-md border border-[#DEDFD8] bg-white text-[12px] font-semibold text-[#282824] hover:bg-[#F7F6F3]"
                    >
                      {t('billSplit.splitEvenlyAction')}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAssignments}
                      className="h-9 px-3 rounded-md border border-[#DEDFD8] bg-white text-[12px] font-semibold text-[#63635D] hover:bg-[#F7F6F3]"
                    >
                      {t('billSplit.clearAssignments')}
                    </button>
                  </div>
                </div>

                {/* Items List + Guest Summary Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-3.5 items-start">
                  {/* Units Column */}
                  <div className="divide-y divide-[#DEDFD8] border border-[#DEDFD8] rounded-lg bg-white">
                    {splitUnits.map((unit) => {
                      const assigned = unitAssignments[unit.unitKey] || [];
                      const isSharedAll =
                        itemGuestIds.length > 0 &&
                        itemGuestIds.every((gid) => assigned.includes(gid));

                      return (
                        <div key={unit.unitKey} className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-1.5">
                                <span className="text-[14px] font-semibold text-[#282824]">
                                  {unit.name}
                                </span>
                                {unit.unitCountInLine > 1 && (
                                  <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#F7F6F3] text-[#63635D]">
                                    {t('billSplit.unitNumberOf', {
                                      index: unit.unitIndex + 1,
                                      total: unit.unitCountInLine,
                                    })}
                                  </span>
                                )}
                              </div>
                              {unit.modifiersSummary && (
                                <p className="text-[12px] text-[#63635D] truncate">
                                  {unit.modifiersSummary}
                                </p>
                              )}
                            </div>

                            <span className="text-[14px] font-bold text-[#282824] tabular-nums shrink-0">
                              {formatCents(unit.netBeforeOrderDiscountCents)}
                            </span>
                          </div>

                          {/* Assignment buttons */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {itemGuestIds.map((gid, gIdx) => {
                              const isSelected =
                                assigned.includes(gid) && !isSharedAll;
                              const isIncludedInShared =
                                assigned.includes(gid) && isSharedAll;
                              return (
                                <button
                                  key={gid}
                                  type="button"
                                  aria-pressed={assigned.includes(gid)}
                                  aria-label={`${unit.name} · ${t('billSplit.guestNumber', {
                                    num: gIdx + 1,
                                  })}`}
                                  onClick={() => handleAssignUnitToGuest(unit.unitKey, gid)}
                                  className={`h-8 min-w-[38px] px-2 rounded border text-[12px] font-semibold transition-colors ${
                                    isSelected
                                      ? 'bg-[#3D580B] border-[#3D580B] text-white'
                                      : isIncludedInShared
                                      ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                                      : 'bg-[#F7F6F3] border-[#DEDFD8] text-[#282824] hover:bg-[#ecebe6]'
                                  }`}
                                >
                                  {t('billSplit.guestShort', { num: gIdx + 1 })}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              aria-pressed={isSharedAll}
                              onClick={() => handleToggleShareUnitAll(unit.unitKey)}
                              className={`h-8 px-2.5 rounded border text-[12px] font-semibold transition-colors ${
                                isSharedAll
                                  ? 'bg-[#282824] border-[#282824] text-white'
                                  : 'bg-white border-[#DEDFD8] text-[#63635D] hover:text-[#282824] hover:bg-[#F7F6F3]'
                              }`}
                            >
                              {isSharedAll
                                ? t('billSplit.sharedAcross', {
                                    count: itemGuestIds.length,
                                  })
                                : t('billSplit.shareUnitBtn')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Guest Summary Column */}
                  <div className="space-y-2.5">
                    {itemResult.shares.map((share, idx) => {
                      const method = getMethodForGuest(idx);
                      const taxAndService =
                        share.taxCents + share.serviceChargeCents;
                      return (
                        <div
                          key={share.guestId}
                          className="p-3.5 rounded-lg border border-[#DEDFD8] bg-white space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[14px] font-bold text-[#282824]">
                                {t('billSplit.guestNumber', { num: idx + 1 })}
                              </div>
                              <div className="text-[11px] text-[#63635D] tabular-nums">
                                {share.itemCount === 1
                                  ? t('billSplit.itemsCountOne')
                                  : t('billSplit.itemsCountShort', {
                                      count: share.itemCount,
                                    })}
                              </div>
                            </div>

                            <div className="inline-flex rounded-md border border-[#DEDFD8] bg-[#F7F6F3] p-0.5">
                              <button
                                type="button"
                                aria-pressed={method === 'card_demo'}
                                onClick={() => setMethodForGuest(idx, 'card_demo')}
                                className={`h-7 px-2 rounded text-[11px] font-semibold ${
                                  method === 'card_demo'
                                    ? 'bg-white text-[#282824] shadow-xs'
                                    : 'text-[#63635D]'
                                }`}
                              >
                                {t('billSplit.methodToggleCard')}
                              </button>
                              <button
                                type="button"
                                aria-pressed={method === 'cash'}
                                onClick={() => setMethodForGuest(idx, 'cash')}
                                className={`h-7 px-2 rounded text-[11px] font-semibold ${
                                  method === 'cash'
                                    ? 'bg-white text-[#282824] shadow-xs'
                                    : 'text-[#63635D]'
                                }`}
                              >
                                {t('billSplit.methodToggleCash')}
                              </button>
                            </div>
                          </div>

                          <div className="text-[12px] space-y-1 border-t border-[#DEDFD8]/70 pt-2">
                            <div className="flex justify-between text-[#63635D]">
                              <span>{t('billSplit.subtotalLabel')}</span>
                              <span className="tabular-nums">
                                {formatCents(share.netSubtotalCents)}
                              </span>
                            </div>
                            <div className="flex justify-between text-[#63635D]">
                              <span>{t('billSplit.taxAndService')}</span>
                              <span className="tabular-nums">
                                {formatCents(taxAndService)}
                              </span>
                            </div>
                            {share.tipCents > 0 && (
                              <div className="flex justify-between text-[#63635D]">
                                <span>
                                  {t('billSplit.tipAmountLine', {
                                    pct: activeTipPercent,
                                  })}
                                </span>
                                <span className="tabular-nums">
                                  {formatCents(share.tipCents)}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between text-[14px] font-bold text-[#282824] pt-1 border-t border-[#DEDFD8]/70">
                              <span>{t('billSplit.totalShareDue')}</span>
                              <span className="tabular-nums">
                                {formatCents(share.totalWithTipCents)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Unassigned / Ready Banner */}
                {itemResult.allUnitsAssigned ? (
                  <div className="p-3 rounded-lg bg-[#EAF5EE] border border-[#256044]/20 text-[#256044] text-[13px] font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {t('billSplit.allAssignedReady', {
                        total: formatCents(order.totalDueCents),
                      })}
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-[#FFF2D1] border border-[#825400]/30 text-[#825400] text-[13px] font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {t('billSplit.unassignedWarning', {
                        count: itemResult.unassignedUnitsCount,
                        amount: formatCents(itemResult.unassignedNetCents),
                      })}
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 border-t border-[#DEDFD8] bg-[#F7F6F3] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="text-[13px] text-[#63635D]">
          {mode === 'items' && itemResult && !itemResult.allUnitsAssigned ? (
            <span>{t('billSplit.assignAllHint')}</span>
          ) : (
            <span className="font-semibold text-[#282824] tabular-nums">
              {activeTipPercent > 0
                ? t('billSplit.summaryTotalWithTip', {
                    amount: formatCents(activeGrandTotalWithTip),
                  })
                : `${t('billSplit.checkTotalLabel')}: ${formatCents(
                    remainingBalanceCents
                  )}`}
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-lg border border-[#DEDFD8] bg-white text-[14px] font-semibold text-[#282824] hover:bg-[#ecebe6]"
          >
            {t('common.close')}
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={handleConfirmApply}
            className="h-11 px-5 rounded-lg bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609] disabled:opacity-45 flex items-center gap-2"
          >
            <Split className="w-4 h-4" />
            <span>{submitLabel || t('billSplit.proceedToPayment')}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

import { useState, useEffect } from 'react';
import { Order, Shift, Operator, RestaurantSettings, PaymentRecord, MenuItem } from '../types';
import { formatCents } from '../storage';
import { Calculator, CreditCard, DollarSign, Split, CheckCircle2, AlertTriangle, Printer, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { translateServiceStatus } from '../i18n/core';
import { AppliedSplitSlice } from '../lib/billSplit';
import { BillSplitModal } from './BillSplitModal';

interface PaymentDialogProps {
  isOpen: boolean;
  order: Order | null;
  currentShift: Shift | undefined;
  activeOperator: Operator;
  settings: RestaurantSettings;
  menuItemsMap?: Map<string, MenuItem>;
  initialSplitSlices?: AppliedSplitSlice[] | null;
  onClose: () => void;
  onRecordPayment: (payments: PaymentRecord[]) => void;
  onOpenReceipt: (order: Order) => void;
}

type PaymentTab = 'cash' | 'card_demo' | 'split';

export function PaymentDialog({
  isOpen,
  order,
  currentShift,
  activeOperator,
  menuItemsMap,
  initialSplitSlices,
  onClose,
  onRecordPayment,
  onOpenReceipt,
}: PaymentDialogProps) {
  const { language, t } = useI18n();
  const [activeTab, setActiveTab] = useState<PaymentTab>(() =>
    initialSplitSlices && initialSplitSlices.length > 0 ? 'split' : 'card_demo'
  );
  const [tenderedCents, setTenderedCents] = useState<number>(0);
  const [splitMethod, setSplitMethod] = useState<'cash' | 'card_demo'>('card_demo');
  const [splitAmountInput, setSplitAmountInput] = useState<string>('');
  const [pendingPayments, setPendingPayments] = useState<PaymentRecord[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedPaidCents, setCompletedPaidCents] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tipMode, setTipMode] = useState<'none' | '18' | '20' | '22' | 'custom'>('none');
  const [customTipDollars, setCustomTipDollars] = useState('');
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

  const remainingBalanceCents = order
    ? Math.max(0, order.totalDueCents - order.amountPaidCents)
    : 0;

  // Track balance considering pending split payments
  const pendingPaidCents = pendingPayments.reduce((acc, p) => acc + p.amountCents, 0);
  const currentRemainingCents = Math.max(0, remainingBalanceCents - pendingPaidCents);

  const buildRecordsFromSlices = (slices: AppliedSplitSlice[]): PaymentRecord[] => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    return slices.map((slice, idx) => ({
      id: `pay-${nowMs}-${idx}`,
      timestamp: nowIso,
      shiftId: currentShift?.id || null,
      method: slice.method,
      amountCents: slice.amountCents,
      tipCents: slice.tipCents > 0 ? slice.tipCents : undefined,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    }));
  };

  useEffect(() => {
    if (isOpen && order) {
      setIsCompleted(false);
      setCompletedPaidCents(0);
      setErrorMessage(null);
      setTipMode('none');
      setCustomTipDollars('');
      setIsCalculatorOpen(false);
      setTenderedCents(remainingBalanceCents);

      if (initialSplitSlices && initialSplitSlices.length > 0) {
        const records = buildRecordsFromSlices(initialSplitSlices);
        const allocated = records.reduce((s, r) => s + r.amountCents, 0);
        setActiveTab('split');
        setPendingPayments(records);
        setSplitAmountInput((Math.max(0, remainingBalanceCents - allocated) / 100).toFixed(2));
      } else {
        setActiveTab('card_demo');
        setPendingPayments([]);
        setSplitAmountInput((remainingBalanceCents / 100).toFixed(2));
      }
    }
  }, [isOpen, order?.id, initialSplitSlices]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen || !order) return null;

  const isShiftOpen = currentShift && currentShift.status === 'open';

  // Quick tender buttons for Cash
  const quickAmounts = [
    { label: t('payDialog.exactBtn'), value: currentRemainingCents },
    { label: '$20', value: 2000 },
    { label: '$50', value: 5000 },
    { label: '$100', value: 10000 },
    {
      label: t('payDialog.nextStepBtn', {
        step: '$5',
        amount: formatCents(Math.ceil(currentRemainingCents / 500) * 500),
      }),
      value: Math.ceil(currentRemainingCents / 500) * 500,
    },
    {
      label: t('payDialog.nextStepBtn', {
        step: '$10',
        amount: formatCents(Math.ceil(currentRemainingCents / 1000) * 1000),
      }),
      value: Math.ceil(currentRemainingCents / 1000) * 1000,
    },
  ].filter((a) => a.value >= currentRemainingCents);

  // Single Cash Payment
  const handleProcessCash = () => {
    setErrorMessage(null);
    if (!isShiftOpen) {
      setErrorMessage(t('payDialog.noShiftWarn'));
      return;
    }
    if (tenderedCents < currentRemainingCents) {
      setErrorMessage(t('payDialog.cashInsufficient', { amount: formatCents(currentRemainingCents) }));
      return;
    }

    const changeDue = tenderedCents - currentRemainingCents;
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift.id,
      method: 'cash',
      amountCents: currentRemainingCents,
      tenderedCents: tenderedCents,
      changeDueCents: changeDue,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    setCompletedPaidCents(currentRemainingCents);
    onRecordPayment([payment]);
    setIsCompleted(true);
  };

  const cardTipCents =
    tipMode === '18'
      ? Math.round(currentRemainingCents * 0.18)
      : tipMode === '20'
      ? Math.round(currentRemainingCents * 0.2)
      : tipMode === '22'
      ? Math.round(currentRemainingCents * 0.22)
      : tipMode === 'custom'
      ? Math.max(0, Math.round((parseFloat(customTipDollars) || 0) * 100))
      : 0;

  // Single Card Demo Payment
  const handleProcessCardDemo = () => {
    setErrorMessage(null);
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift?.id || null,
      method: 'card_demo',
      amountCents: currentRemainingCents,
      tipCents: cardTipCents > 0 ? cardTipCents : undefined,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    setCompletedPaidCents(currentRemainingCents);
    onRecordPayment([payment]);
    setIsCompleted(true);
  };

  // Add Split Payment slice
  const handleAddSplitPayment = () => {
    setErrorMessage(null);
    const parsedAmount = Math.round(parseFloat(splitAmountInput || '0') * 100);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage(t('payDialog.errInvalidAmount'));
      return;
    }

    if (parsedAmount > currentRemainingCents) {
      setErrorMessage(t('payDialog.errSplitExceeds', { amount: formatCents(currentRemainingCents) }));
      return;
    }

    if (splitMethod === 'cash' && !isShiftOpen) {
      setErrorMessage(t('payDialog.errSplitCashBlocked'));
      return;
    }

    const newPayment: PaymentRecord = {
      id: `pay-${Date.now()}-${pendingPayments.length}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift?.id || null,
      method: splitMethod,
      amountCents: parsedAmount,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    const updated = [...pendingPayments, newPayment];
    setPendingPayments(updated);

    const nextRemaining = currentRemainingCents - parsedAmount;
    setSplitAmountInput((nextRemaining / 100).toFixed(2));
  };

  // Commit split payments once balance is zero
  const handleCommitSplitPayments = () => {
    setErrorMessage(null);
    if (currentRemainingCents > 0) {
      setErrorMessage(t('payDialog.errSplitRemaining', { amount: formatCents(currentRemainingCents) }));
      return;
    }
    if (pendingPayments.some((p) => p.method === 'cash') && !isShiftOpen) {
      setErrorMessage(t('payDialog.errSplitCashBlocked'));
      return;
    }
    setCompletedPaidCents(pendingPaidCents);
    onRecordPayment(pendingPayments);
    setIsCompleted(true);
  };

  const handleApplyCalculatorSlices = (slices: AppliedSplitSlice[]) => {
    setErrorMessage(null);
    const records = buildRecordsFromSlices(slices);
    const allocated = records.reduce((s, r) => s + r.amountCents, 0);
    setPendingPayments(records);
    setSplitAmountInput((Math.max(0, remainingBalanceCents - allocated) / 100).toFixed(2));
    setActiveTab('split');
    setIsCalculatorOpen(false);
  };

  const orderMeta =
    order.type === 'dine_in'
      ? t('payDialog.orderMetaDineIn', {
          orderNum: order.orderNumber,
          table: order.tableNumber ?? t('common.na'),
        })
      : t('payDialog.orderMetaTakeaway', { orderNum: order.orderNumber });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div
        className="bg-[#FFFFFF] rounded-lg border border-[#DEDFD8] w-full max-w-[600px] flex flex-col overflow-hidden"
        style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DEDFD8] flex items-center justify-between bg-[#F7F6F3]">
          <div>
            <h3 className="font-semibold text-[17px] text-[#282824]">
              {isCompleted ? t('payDialog.completedTitle') : t('payDialog.takePaymentTitle')}
            </h3>
            <p className="text-[13px] text-[#63635D]">
              {orderMeta}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-[#63635D] hover:bg-[#DEDFD8]/50"
            aria-label={t('payDialog.closeAria')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isCompleted ? (
          /* Completion Screen */
          <div className="p-8 flex flex-col items-center text-center gap-5">
            <div className="w-14 h-14 rounded-full bg-[#EAF5EE] text-[#256044] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-[20px] font-bold text-[#282824]">{t('payDialog.paymentRecorded')}</h4>
              <p className="text-[14px] text-[#63635D] mt-1">
                {t('payDialog.totalPaid', { amount: formatCents(completedPaidCents || remainingBalanceCents) })}
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8] w-full max-w-sm text-left text-[13px] flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('payDialog.orderLabel')}</span>
                <span className="font-semibold">{order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('payDialog.operatorLabel')}</span>
                <span>{activeOperator.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('payDialog.serviceStatusLabel')}</span>
                <span>{translateServiceStatus(language, order.serviceStatus)}</span>
              </div>
              <div className="text-[11px] text-[#825400] mt-2 border-t border-[#DEDFD8] pt-2">
                {t('payDialog.independentNote')}
              </div>
            </div>

            <div className="flex items-center gap-3 w-full max-w-sm">
              <button
                onClick={() => onOpenReceipt(order)}
                className="flex-1 h-[44px] rounded-md border border-[#DEDFD8] bg-[#FFFFFF] text-[14px] font-medium text-[#282824] flex items-center justify-center gap-2 hover:bg-[#F7F6F3] transition-colors"
              >
                <Printer className="w-4 h-4" />
                {t('receipt.printBtn')}
              </button>
              <button
                onClick={onClose}
                className="flex-1 h-[44px] rounded-md bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609] transition-colors"
              >
                {t('common.done')}
              </button>
            </div>
          </div>
        ) : (
          /* Payment Selection Body */
          <div className="p-6 flex flex-col gap-5">
            {/* Balance Card */}
            <div className="p-4 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8] flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[12px] text-[#63635D] block uppercase tracking-wider font-semibold">
                  {t('payDialog.amountDueLabel')}
                </span>
                <span className="text-[24px] font-bold text-[#282824] tabular-nums">
                  {formatCents(currentRemainingCents)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                {order.amountPaidCents > 0 && (
                  <div className="text-right text-[12px] text-[#63635D] tabular-nums">
                    <span>{t('payDialog.priorPayments', { amount: formatCents(order.amountPaidCents) })}</span>
                  </div>
                )}
                {remainingBalanceCents > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsCalculatorOpen(true)}
                    className="h-9 px-3 rounded-md border border-[#DEDFD8] bg-white text-[12px] font-semibold text-[#282824] hover:border-[#3D580B] hover:text-[#3D580B] flex items-center gap-1.5 transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5 text-[#3D580B]" />
                    <span>{t('payDialog.splitCalculatorBtn')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-3 rounded-md bg-[#FDECEC] border border-[#AD3030]/30 text-[#AD3030] text-[13px] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Payment Method Tabs */}
            <div className="grid grid-cols-3 gap-2 border-b border-[#DEDFD8] pb-3" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'card_demo'}
                onClick={() => setActiveTab('card_demo')}
                className={`h-[44px] rounded-md border flex items-center justify-center gap-2 text-[14px] font-semibold ${
                  activeTab === 'card_demo'
                    ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                    : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                {t('payDialog.cardDemoTab')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'cash'}
                onClick={() => setActiveTab('cash')}
                className={`h-[44px] rounded-md border flex items-center justify-center gap-2 text-[14px] font-semibold ${
                  activeTab === 'cash'
                    ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                    : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                }`}
              >
                <DollarSign className="w-4 h-4" />
                {t('payDialog.cashTab')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'split'}
                onClick={() => setActiveTab('split')}
                className={`h-[44px] rounded-md border flex items-center justify-center gap-2 text-[14px] font-semibold ${
                  activeTab === 'split'
                    ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                    : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                }`}
              >
                <Split className="w-4 h-4" />
                {t('payDialog.splitTab')}
              </button>
            </div>

            {/* Tab 1: Card Demo */}
            {activeTab === 'card_demo' && (
              <div className="flex flex-col gap-4 py-2">
                <div className="p-4 rounded-lg bg-[#EAF5EE] border border-[#256044]/20 text-[#256044] text-[13px] flex flex-col gap-1">
                  <span className="font-bold">{t('payDialog.cardSimTitle')}</span>
                  <span>
                    {t('payDialog.cardSimBody')}
                  </span>
                </div>

                <div>
                  <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-[#63635D] mb-2">
                    {t('payDialog.tipLabel')}
                  </span>
                  <div className="grid grid-cols-5 gap-2">
                    {(
                      [
                        { id: '18', label: '18%', sub: formatCents(Math.round(currentRemainingCents * 0.18)) },
                        { id: '20', label: '20%', sub: formatCents(Math.round(currentRemainingCents * 0.2)) },
                        { id: '22', label: '22%', sub: formatCents(Math.round(currentRemainingCents * 0.22)) },
                        { id: 'custom', label: t('payDialog.customTip'), sub: t('common.amount') },
                        { id: 'none', label: t('payDialog.noTip'), sub: '$0.00' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={tipMode === opt.id}
                        onClick={() => setTipMode(opt.id)}
                        className={`h-16 rounded-lg border px-1 flex flex-col items-center justify-center text-center transition-colors ${
                          tipMode === opt.id
                            ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                            : 'bg-white border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                        }`}
                      >
                        <span className="text-[13px] font-semibold">{opt.label}</span>
                        <span className="text-[11px] opacity-80 tabular-nums">{opt.sub}</span>
                      </button>
                    ))}
                  </div>
                  {tipMode === 'custom' && (
                    <div className="mt-2 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#63635D]">$</span>
                      <input
                        type="number"
                        min={0}
                        step="0.50"
                        aria-label={t('payDialog.customTipAria')}
                        value={customTipDollars}
                        onChange={(e) => setCustomTipDollars(e.target.value)}
                        placeholder="0.00"
                        className="w-full h-11 pl-7 pr-3 rounded-[6px] border border-[#DEDFD8] text-[14px] tabular-nums"
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center py-2 text-[15px]">
                  <span className="text-[#63635D]">
                    {t('payDialog.chargeAmount')}
                    {cardTipCents > 0 ? t('payDialog.inclTip') : ''}:
                  </span>
                  <span className="font-bold text-[#282824] tabular-nums text-[18px]">
                    {formatCents(currentRemainingCents + cardTipCents)}
                  </span>
                </div>

                <button
                  onClick={handleProcessCardDemo}
                  className="h-[48px] rounded-md bg-[#3D580B] text-white text-[15px] font-semibold hover:bg-[#314609] transition-colors flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-5 h-5" />
                  {t('payDialog.processCardBtn', {
                    amount: formatCents(currentRemainingCents + cardTipCents),
                  })}
                </button>
              </div>
            )}

            {/* Tab 2: Cash */}
            {activeTab === 'cash' && (
              <div className="flex flex-col gap-4">
                {!isShiftOpen && (
                  <div className="p-3 rounded-md bg-[#FFF2D1] border border-[#825400]/30 text-[#825400] text-[13px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{t('payDialog.cashBlockedWarn')}</span>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-[#282824]">
                    {t('payDialog.cashTenderedLabel')}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-[#63635D] text-[16px]">$</span>
                    <input
                      type="number"
                      step="0.01"
                      disabled={!isShiftOpen}
                      value={(tenderedCents / 100).toFixed(2)}
                      onChange={(e) => {
                        const val = Math.round(parseFloat(e.target.value || '0') * 100);
                        setTenderedCents(isNaN(val) ? 0 : val);
                      }}
                      className="h-[44px] pl-7 pr-3 w-full rounded-md border border-[#DEDFD8] text-[16px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3D580B]"
                    />
                  </div>
                </div>

                {/* Quick Cash Buttons */}
                <div className="flex flex-wrap gap-2">
                  {quickAmounts.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={!isShiftOpen}
                      onClick={() => setTenderedCents(q.value)}
                      className="h-[36px] px-3 rounded border border-[#DEDFD8] bg-[#F7F6F3] text-[13px] font-medium hover:bg-[#e8e7e1] transition-colors"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>

                {/* Change Due Display */}
                <div className="p-3 rounded-lg border border-[#DEDFD8] bg-[#F7F6F3] flex justify-between items-center">
                  <span className="text-[14px] font-medium text-[#282824]">{t('payDialog.cashChangeDue')}</span>
                  <span className="text-[18px] font-bold text-[#256044] tabular-nums">
                    {formatCents(Math.max(0, tenderedCents - currentRemainingCents))}
                  </span>
                </div>

                <button
                  onClick={handleProcessCash}
                  disabled={!isShiftOpen || tenderedCents < currentRemainingCents}
                  className="h-[48px] rounded-md bg-[#3D580B] disabled:opacity-50 text-white text-[15px] font-semibold hover:bg-[#314609] transition-colors flex items-center justify-center gap-2"
                >
                  <DollarSign className="w-5 h-5" />
                  {t('payDialog.processCashBtn')}
                </button>
              </div>
            )}

            {/* Tab 3: Split Payment */}
            {activeTab === 'split' && (
              <div className="flex flex-col gap-4">
                <div className="text-[13px] text-[#63635D]">
                  {t('payDialog.splitHint')}
                </div>

                {/* Allocated payments list */}
                {pendingPayments.length > 0 && (
                  <div className="flex flex-col gap-2 p-3 rounded-md border border-[#DEDFD8] bg-[#F7F6F3]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#63635D]">
                      {t('payDialog.allocatedPayments')}
                    </span>
                    {pendingPayments.map((p, i) => (
                      <div key={p.id} className="flex flex-wrap justify-between items-center gap-2 text-[13px]">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#282824]">
                            {t('payDialog.guestSliceLabel', { num: i + 1 })}
                          </span>
                          <select
                            aria-label={`${t('payDialog.guestSliceLabel', { num: i + 1 })} ${t('payDialog.methodLabel')}`}
                            value={p.method}
                            onChange={(e) => {
                              const nextMethod = e.target.value as 'cash' | 'card_demo';
                              setPendingPayments((prev) =>
                                prev.map((item, idx) =>
                                  idx === i ? { ...item, method: nextMethod } : item
                                )
                              );
                            }}
                            className="h-7 px-2 rounded border border-[#DEDFD8] bg-white text-[12px] font-medium text-[#282824]"
                          >
                            <option value="card_demo">{t('payDialog.cardDemoTab')}</option>
                            <option value="cash">{t('common.cash')}</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <div className="text-right tabular-nums">
                            <span className="font-semibold text-[#282824]">
                              {formatCents(p.amountCents)}
                            </span>
                            {p.tipCents && p.tipCents > 0 && (
                              <span className="ml-1.5 text-[11px] text-[#3D580B] font-medium">
                                {t('payDialog.tipIncludedTag', { amount: formatCents(p.tipCents) })}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const filtered = pendingPayments.filter((_, idx) => idx !== i);
                              setPendingPayments(filtered);
                            }}
                            className="text-[#AD3030] hover:underline text-[12px]"
                          >
                            {t('common.remove')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {currentRemainingCents > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[12px] text-[#63635D] block mb-1">{t('payDialog.methodLabel')}</label>
                      <select
                        value={splitMethod}
                        onChange={(e) => setSplitMethod(e.target.value as 'cash' | 'card_demo')}
                        className="h-[44px] px-3 w-full rounded-md border border-[#DEDFD8] text-[13px] bg-white focus:outline-none focus:ring-2 focus:ring-[#3D580B]"
                      >
                        <option value="card_demo">{t('payDialog.cardDemoTab')}</option>
                        <option value="cash">{t('common.cash')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[12px] text-[#63635D] block mb-1">{t('payDialog.amountUsdLabel')}</label>
                      <input
                        type="number"
                        step="0.01"
                        value={splitAmountInput}
                        onChange={(e) => setSplitAmountInput(e.target.value)}
                        className="h-[44px] px-3 w-full rounded-md border border-[#DEDFD8] text-[14px] font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3D580B]"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        onClick={handleAddSplitPayment}
                        className="h-[44px] w-full rounded-md border border-[#3D580B] text-[#3D580B] font-semibold text-[13px] hover:bg-[#EDF3E4]"
                      >
                        {t('payDialog.addSliceBtn')}
                      </button>
                    </div>
                  </div>
                )}

                {currentRemainingCents === 0 && (
                  <div className="p-3 rounded-md bg-[#EAF5EE] text-[#256044] text-[13px] font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t('payDialog.splitAllocated')}</span>
                  </div>
                )}

                <button
                  onClick={handleCommitSplitPayments}
                  disabled={currentRemainingCents > 0 || pendingPayments.length === 0}
                  className="h-[48px] rounded-md bg-[#3D580B] disabled:opacity-50 text-white text-[15px] font-semibold hover:bg-[#314609] transition-colors"
                >
                  {t('payDialog.completeSplitBtn')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <BillSplitModal
        open={isCalculatorOpen}
        order={order}
        menuItemsMap={menuItemsMap}
        submitLabel={t('billSplit.applyToSplitPayment')}
        onClose={() => setIsCalculatorOpen(false)}
        onApplySplit={handleApplyCalculatorSlices}
      />
    </div>
  );
}

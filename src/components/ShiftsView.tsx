import { useState, useMemo } from 'react';
import { Shift, Operator, Order } from '../types';
import { formatCents, formatDateTime, formatTime } from '../storage';
import { useI18n } from '../i18n/I18nContext';
import {
  translateRole,
  translateServiceStatus,
  translateShiftStatus,
} from '../i18n/core';
import { getCurrencySymbol } from '../lib/currency';
import {
  computeShiftCashMetrics,
  getBlockingOpenOrdersForShiftClose,
} from '../lib/shifts';
import {
  Clock,
  DollarSign,
  AlertTriangle,
  PlusCircle,
  Printer,
  User,
  ExternalLink,
} from 'lucide-react';

interface ShiftsViewProps {
  shifts: Shift[];
  currentShift: Shift | undefined;
  activeOperator: Operator;
  orders: Order[];
  onOpenShift: (openingFloatCents: number, notes: string) => void;
  onCloseShift: (countedCashCents: number, closingNotes: string) => void;
  onAddCashMovement: (type: 'paid_in' | 'paid_out', amountCents: number, reason: string) => void;
  onOpenOrderInRegister?: (order: Order) => void;
  onViewOrders?: () => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error') => void;
}

export function ShiftsView({
  shifts,
  currentShift,
  activeOperator,
  orders,
  onOpenShift,
  onCloseShift,
  onAddCashMovement,
  onOpenOrderInRegister,
  onViewOrders,
  onShowToast,
}: ShiftsViewProps) {
  const { language, t } = useI18n();
  const currencySymbol = getCurrencySymbol();

  // Modal states
  const [isOpenShiftModalOpen, setIsOpenShiftModalOpen] = useState(false);
  const [openingFloatDollars, setOpeningFloatDollars] = useState('200.00');
  const [openingNotes, setOpeningNotes] = useState('');

  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);
  const [countedCashDollars, setCountedCashDollars] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [movementType, setMovementType] = useState<'paid_in' | 'paid_out'>('paid_out');
  const [movementAmountDollars, setMovementAmountDollars] = useState('20.00');
  const [movementReason, setMovementReason] = useState('');

  // Selected archived shift for detail view
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);

  // Real-time calculations for active shift
  const shiftMetrics = useMemo(() => {
    if (!currentShift || currentShift.status !== 'open') return null;
    return computeShiftCashMetrics(currentShift, orders);
  }, [currentShift, orders]);

  // Open orders blocking shift close
  const blockingOpenOrders = useMemo(
    () => getBlockingOpenOrdersForShiftClose(orders),
    [orders]
  );

  // Handle Open Shift
  const handleConfirmOpenShift = () => {
    const parsed = Math.round(parseFloat(openingFloatDollars || '0') * 100);
    if (isNaN(parsed) || parsed < 0) {
      onShowToast(t('shifts.errInvalidFloat'), 'error');
      return;
    }
    onOpenShift(parsed, openingNotes.trim());
    setIsOpenShiftModalOpen(false);
    onShowToast(t('shifts.toastOpened'), 'success');
  };

  // Request to open Close Shift Modal
  const handleRequestCloseShift = () => {
    if (blockingOpenOrders.length > 0) {
      onShowToast(
        t('shifts.closeBlockedToast', { count: blockingOpenOrders.length }),
        'warning'
      );
      return;
    }
    setCountedCashDollars(
      shiftMetrics
        ? (shiftMetrics.expectedDrawerCashCents / 100).toFixed(2)
        : '0.00'
    );
    setClosingNotes('');
    setIsCloseShiftModalOpen(true);
  };

  // Handle Close Shift
  const handleConfirmCloseShift = () => {
    if (!currentShift || !shiftMetrics) return;
    if (blockingOpenOrders.length > 0) {
      onShowToast(
        t('shifts.closeBlockedToast', { count: blockingOpenOrders.length }),
        'warning'
      );
      setIsCloseShiftModalOpen(false);
      return;
    }

    const parsedCounted = Math.round(parseFloat(countedCashDollars || '0') * 100);
    if (isNaN(parsedCounted) || parsedCounted < 0) {
      onShowToast(t('shifts.errInvalidCounted'), 'error');
      return;
    }

    const variance = parsedCounted - shiftMetrics.expectedDrawerCashCents;
    if (variance !== 0 && !closingNotes.trim()) {
      onShowToast(t('shifts.errVarianceNote'), 'error');
      return;
    }

    onCloseShift(parsedCounted, closingNotes.trim());
    setIsCloseShiftModalOpen(false);
    onShowToast(t('shifts.toastClosed'), 'success');
  };

  // Handle Cash Movement
  const handleConfirmCashMovement = () => {
    const parsed = Math.round(parseFloat(movementAmountDollars || '0') * 100);
    if (isNaN(parsed) || parsed <= 0) {
      onShowToast(t('shifts.errInvalidMovement'), 'error');
      return;
    }
    if (!movementReason.trim()) {
      onShowToast(t('shifts.errInvalidMovement'), 'error');
      return;
    }

    onAddCashMovement(movementType, parsed, movementReason.trim());
    setIsMovementModalOpen(false);
    onShowToast(
      t('shifts.toastMovement', {
        type: movementType === 'paid_in' ? t('shifts.paidIn') : t('shifts.paidOut'),
        amount: formatCents(parsed),
      }),
      'success'
    );
  };

  const handlePrintReport = () => {
    window.print();
  };

  const selectedCountedCash = selectedShift
    ? selectedShift.closingCountedCashCents ?? selectedShift.countedCashCents
    : null;
  const selectedClosingNote = selectedShift
    ? selectedShift.closingNotes ?? selectedShift.varianceNote
    : null;

  return (
    <div className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-[#DEDFD8]">
        <div>
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-[24px] font-semibold text-[#282824] leading-tight focus:outline-none"
          >
            {t('shifts.title')}
          </h1>
          <p className="text-[13px] text-[#63635D] mt-0.5">
            {t('shifts.subtitleFull')}
          </p>
        </div>

        {currentShift && currentShift.status === 'open' ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMovementType('paid_out');
                setMovementAmountDollars('20.00');
                setMovementReason('');
                setIsMovementModalOpen(true);
              }}
              className="h-[44px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium text-[#282824] hover:bg-[#F7F6F3] flex items-center gap-1.5"
            >
              <DollarSign className="w-4 h-4 text-[#63635D]" />
              {t('shifts.cashMovementBtn')}
            </button>
            <button
              type="button"
              aria-disabled={blockingOpenOrders.length > 0}
              onClick={handleRequestCloseShift}
              className={`h-[44px] px-4 rounded-md text-[13px] font-semibold transition-colors ${
                blockingOpenOrders.length > 0
                  ? 'bg-[#AD3030]/60 text-white cursor-not-allowed'
                  : 'bg-[#AD3030] text-white hover:bg-[#902424]'
              }`}
            >
              {t('shifts.closeShiftBtn')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOpeningFloatDollars('200.00');
              setOpeningNotes('');
              setIsOpenShiftModalOpen(true);
            }}
            className="h-[44px] px-5 rounded-md bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609] transition-colors flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            {t('shifts.openNewShiftBtn')}
          </button>
        )}
      </div>

      {/* Active Shift Card or Banner */}
      {currentShift && currentShift.status === 'open' && shiftMetrics ? (
        <div className="my-5 p-5 rounded-xl border-2 border-[#256044]/40 bg-white flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-[#DEDFD8]">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="w-3 h-3 rounded-full bg-[#256044] animate-pulse" />
              <h2 className="text-[18px] font-bold text-[#282824]">
                {t('shifts.currentActive')}
              </h2>
              <span className="px-2 py-0.5 rounded text-[12px] font-semibold bg-[#EAF5EE] text-[#256044]">
                {t('shifts.openedAtTag', { time: formatTime(currentShift.openedAt, language) })}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[13px] text-[#63635D]">
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                {t('shifts.operatorLabel')}{' '}
                <strong className="text-[#282824]">
                  {currentShift.openedByOperatorName || currentShift.operatorName}
                </strong>
              </span>
            </div>
          </div>

          {/* Blocking Open Orders Warning */}
          {blockingOpenOrders.length > 0 && (
            <div
              role="alert"
              className="p-4 rounded-lg border border-[#825400]/40 bg-[#FFF2D1] flex flex-col gap-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#825400] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-[14px] font-bold text-[#825400]">
                      {t('shifts.closeBlockedTitle')}
                    </h3>
                    <p className="text-[13px] text-[#63635D] mt-0.5">
                      {t('shifts.closeBlockedBody', { count: blockingOpenOrders.length })}
                    </p>
                  </div>
                </div>
                {onViewOrders && (
                  <button
                    type="button"
                    onClick={onViewOrders}
                    className="h-10 px-3 rounded-md border border-[#825400]/40 bg-white text-[12px] font-semibold text-[#825400] hover:bg-[#FFF9E8] shrink-0 self-start sm:self-center"
                  >
                    {t('shifts.viewOrdersBtn')}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {blockingOpenOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-2.5 rounded-md border border-[#DEDFD8] bg-white flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#282824] truncate">
                        {ord.orderNumber} ·{' '}
                        {ord.type === 'dine_in' && ord.tableNumber !== null
                          ? t('common.tableShort', { num: ord.tableNumber })
                          : t('common.takeaway')}
                      </div>
                      <div className="text-[#63635D] flex items-center gap-1.5 mt-0.5">
                        <span>{translateServiceStatus(language, ord.serviceStatus)}</span>
                        <span>·</span>
                        <span className="font-semibold tabular-nums text-[#282824]">
                          {formatCents(ord.totalDueCents)}
                        </span>
                      </div>
                    </div>
                    {onOpenOrderInRegister && (
                      <button
                        type="button"
                        onClick={() => onOpenOrderInRegister(ord)}
                        className="h-9 px-2.5 rounded border border-[#3D580B]/40 bg-[#EDF3E4] text-[#3D580B] text-[12px] font-semibold hover:bg-[#dfebd0] inline-flex items-center gap-1 shrink-0"
                      >
                        <span>{t('shifts.openInRegisterBtn')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            <div className="p-3 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#63635D] block">
                {t('shifts.openingFloat')}
              </span>
              <span className="text-[18px] font-bold text-[#282824] tabular-nums">
                {formatCents(currentShift.openingFloatCents)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#63635D] block">
                {t('shifts.cashSales')}
              </span>
              <span className="text-[18px] font-bold text-[#282824] tabular-nums">
                {formatCents(shiftMetrics.cashSalesCents)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#63635D] block">
                {t('shifts.cardCardSales')}
              </span>
              <span className="text-[18px] font-bold text-[#282824] tabular-nums">
                {formatCents(shiftMetrics.cardSalesCents)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#63635D] block">
                {t('shifts.netMovements')}
              </span>
              <span className="text-[18px] font-bold text-[#282824] tabular-nums">
                +{formatCents(shiftMetrics.paidInCents)} / -{formatCents(shiftMetrics.paidOutCents)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-[#EDF3E4] border border-[#3D580B]/40 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#3D580B] block">
                {t('shifts.expectedDrawer')}
              </span>
              <span className="text-[20px] font-bold text-[#3D580B] tabular-nums">
                {formatCents(shiftMetrics.expectedDrawerCashCents)}
              </span>
            </div>
          </div>

          {/* Cash movements recorded in this shift */}
          {(currentShift.cashMovements || currentShift.movements || []).length > 0 && (
            <div className="flex flex-col gap-2 pt-2 border-t border-[#DEDFD8]">
              <span className="text-[12px] font-bold text-[#63635D] uppercase tracking-wider">
                {t('shifts.drawerMovementsCount', {
                  count: (currentShift.cashMovements || currentShift.movements || []).length,
                })}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {(currentShift.cashMovements || currentShift.movements || []).map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded border border-[#DEDFD8] bg-[#F7F6F3] text-[12px] flex justify-between items-center"
                  >
                    <div>
                      <span className="font-semibold text-[#282824] block">
                        {m.type === 'paid_in' ? `+ ${t('shifts.paidIn')}` : `- ${t('shifts.paidOut')}`}:{' '}
                        {formatCents(m.amountCents)}
                      </span>
                      <span className="text-[11px] text-[#63635D]">{m.reason}</span>
                    </div>
                    <span className="text-[11px] text-[#63635D] tabular-nums">
                      {formatTime(m.timestamp, language)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="my-5 p-6 rounded-xl border border-[#DEDFD8] bg-white flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#FFF2D1] text-[#825400] flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-[#282824]">
              {t('shifts.noActiveTitle')}
            </h2>
            <p className="text-[13px] text-[#63635D] max-w-md mt-1">
              {t('shifts.noActiveBody')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpeningFloatDollars('200.00');
              setOpeningNotes('');
              setIsOpenShiftModalOpen(true);
            }}
            className="mt-2 h-[44px] px-6 rounded-md bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609] transition-colors"
          >
            {t('shifts.openShiftNowBtn')}
          </button>
        </div>
      )}

      {/* Shifts History Table */}
      <div className="mt-4 flex flex-col gap-3">
        <h2 className="text-[18px] font-bold text-[#282824]">
          {t('shifts.historyTitle')}
        </h2>

        <div className="bg-white rounded-lg border border-[#DEDFD8] overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-[#DEDFD8] bg-[#F7F6F3] text-[11px] font-semibold text-[#63635D] uppercase tracking-wider">
                <th className="p-3.5">{t('shifts.colOpened')}</th>
                <th className="p-3.5">{t('shifts.colClosed')}</th>
                <th className="p-3.5">{t('orders.colOperator')}</th>
                <th className="p-3.5 text-right">{t('shifts.openingFloat')}</th>
                <th className="p-3.5 text-right">{t('shifts.colCounted')}</th>
                <th className="p-3.5 text-right">{t('shifts.colVariance')}</th>
                <th className="p-3.5 text-right">{t('shifts.colTotalSales')}</th>
                <th className="p-3.5 text-center">{t('shifts.colStatus')}</th>
                <th className="p-3.5 text-right">{t('shifts.colReport')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEDFD8]">
              {shifts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#63635D]">
                    {t('shifts.noPastShifts')}
                  </td>
                </tr>
              ) : (
                shifts.map((s) => {
                  const isOpen = s.status === 'open';
                  const variance = s.varianceCents || 0;
                  const counted = s.closingCountedCashCents ?? s.countedCashCents;

                  return (
                    <tr key={s.id} className="hover:bg-[#F7F6F3] h-[52px]">
                      <td className="p-3.5 tabular-nums text-[#282824]">
                        {formatDateTime(s.openedAt, language)}
                      </td>
                      <td className="p-3.5 tabular-nums text-[#63635D]">
                        {s.closedAt ? formatDateTime(s.closedAt, language) : t('shifts.currentlyOpen')}
                      </td>
                      <td className="p-3.5 font-medium text-[#282824]">
                        {s.openedByOperatorName || s.operatorName}
                      </td>
                      <td className="p-3.5 text-right tabular-nums">
                        {formatCents(s.openingFloatCents)}
                      </td>
                      <td className="p-3.5 text-right tabular-nums font-semibold">
                        {counted !== null && counted !== undefined ? formatCents(counted) : '-'}
                      </td>
                      <td className="p-3.5 text-right tabular-nums">
                        {s.varianceCents !== null ? (
                          <span
                            className={`font-semibold ${
                              variance >= 0 ? 'text-[#256044]' : 'text-[#AD3030]'
                            }`}
                          >
                            {variance > 0 ? `+${formatCents(variance)}` : formatCents(variance)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-3.5 text-right tabular-nums font-bold text-[#282824]">
                        {formatCents(s.totalSalesCents ?? s.cashSalesCents)}
                      </td>
                      <td className="p-3.5 text-center">
                        {isOpen ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#EAF5EE] text-[#256044]">
                            {translateShiftStatus(language, 'open')}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#F7F6F3] text-[#63635D] border border-[#DEDFD8]">
                            {translateShiftStatus(language, 'closed')}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedShift(s)}
                          className="h-[34px] px-2.5 rounded border border-[#DEDFD8] bg-white text-[12px] font-medium hover:bg-[#F7F6F3]"
                        >
                          {t('shifts.viewReportBtn')}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Open Shift Modal */}
      {isOpenShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div
            className="bg-white rounded-lg border border-[#DEDFD8] w-full max-w-md p-6 flex flex-col gap-4"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#DEDFD8]">
              <h3 className="font-semibold text-[17px] text-[#282824]">
                {t('shifts.openModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setIsOpenShiftModalOpen(false)}
                aria-label={t('common.close')}
                className="text-[#63635D] hover:text-[#282824]"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3 text-[13px]">
              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('shifts.operatorLabel')}
                </label>
                <div className="p-2.5 rounded bg-[#F7F6F3] border border-[#DEDFD8] font-semibold text-[#282824]">
                  {activeOperator.name} ({translateRole(language, activeOperator.role)})
                </div>
              </div>

              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('shifts.openingFloatCurrency', { symbol: currencySymbol })}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={openingFloatDollars}
                  onChange={(e) => setOpeningFloatDollars(e.target.value)}
                  className="h-[44px] px-3 w-full rounded border border-[#DEDFD8] text-[16px] font-bold tabular-nums"
                />
                <span className="text-[11px] text-[#63635D] mt-1 block">
                  {t('shifts.startingFloatHint')}
                </span>
              </div>

              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('shifts.openNotesLabel')}
                </label>
                <input
                  type="text"
                  value={openingNotes}
                  onChange={(e) => setOpeningNotes(e.target.value)}
                  placeholder={t('shifts.openNotesPlaceholder')}
                  className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[13px]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#DEDFD8] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsOpenShiftModalOpen(false)}
                className="h-[40px] px-4 rounded border border-[#DEDFD8] text-[14px]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmOpenShift}
                className="h-[40px] px-5 rounded bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609]"
              >
                {t('shifts.confirmOpenBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Shift Modal */}
      {isCloseShiftModalOpen && currentShift && shiftMetrics && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div
            className="bg-white rounded-lg border border-[#DEDFD8] w-full max-w-lg p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#DEDFD8]">
              <h3 className="font-semibold text-[17px] text-[#282824]">
                {t('shifts.closeModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setIsCloseShiftModalOpen(false)}
                aria-label={t('common.close')}
                className="text-[#63635D] hover:text-[#282824]"
              >
                ✕
              </button>
            </div>

            {/* Shift Summary Breakdown */}
            <div className="p-4 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8] flex flex-col gap-1.5 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.openingFloat')}:</span>
                <span className="tabular-nums font-semibold">
                  {formatCents(currentShift.openingFloatCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.cashSales')}:</span>
                <span className="tabular-nums font-semibold">
                  +{formatCents(shiftMetrics.cashSalesCents)}
                </span>
              </div>
              {shiftMetrics.cashRefundsCents > 0 && (
                <div className="flex justify-between text-[#AD3030]">
                  <span>{t('shifts.cardCashRefunds')}:</span>
                  <span className="tabular-nums font-semibold">
                    -{formatCents(shiftMetrics.cashRefundsCents)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.cardCardSales')}:</span>
                <span className="tabular-nums font-semibold">
                  {formatCents(shiftMetrics.cardSalesCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.netCashInOut')}</span>
                <span className="tabular-nums">
                  {formatCents(shiftMetrics.paidInCents - shiftMetrics.paidOutCents)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DEDFD8] font-bold text-[15px] text-[#282824]">
                <span>{t('shifts.expectedDrawer')}:</span>
                <span className="tabular-nums text-[#3D580B]">
                  {formatCents(shiftMetrics.expectedDrawerCashCents)}
                </span>
              </div>
            </div>

            {/* Counted Cash Input */}
            <div className="flex flex-col gap-1.5 text-[13px]">
              <label className="font-medium text-[#282824]">
                {t('shifts.countedCashCurrency', { symbol: currencySymbol })}
              </label>
              <input
                type="number"
                step="0.01"
                value={countedCashDollars}
                onChange={(e) => setCountedCashDollars(e.target.value)}
                className="h-[44px] px-3 w-full rounded border border-[#DEDFD8] text-[16px] font-bold tabular-nums"
              />

              {/* Dynamic Variance calculation */}
              {countedCashDollars && (
                <div className="p-3 rounded-lg border flex justify-between items-center text-[14px]">
                  <span>{t('shifts.varianceCountedLabel')}</span>
                  {(() => {
                    const parsed = Math.round(parseFloat(countedCashDollars || '0') * 100);
                    const diff = parsed - shiftMetrics.expectedDrawerCashCents;
                    return (
                      <span
                        className={`font-bold tabular-nums ${
                          diff >= 0 ? 'text-[#256044]' : 'text-[#AD3030]'
                        }`}
                      >
                        {diff === 0
                          ? t('shifts.exactMatch', { amount: formatCents(0) })
                          : diff > 0
                          ? t('shifts.varianceOver', { amount: formatCents(diff) })
                          : t('shifts.varianceShort', { amount: formatCents(Math.abs(diff)) })}
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>

            <div>
              <label className="text-[13px] font-medium text-[#282824] block mb-1">
                {t('shifts.closingVarianceNoteLabel')}
              </label>
              <textarea
                rows={2}
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder={t('shifts.closingNotesPlaceholder')}
                className="p-2.5 w-full rounded border border-[#DEDFD8] text-[13px]"
              />
            </div>

            <div className="pt-3 border-t border-[#DEDFD8] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="h-[40px] px-4 rounded border border-[#DEDFD8] text-[14px]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmCloseShift}
                className="h-[40px] px-5 rounded bg-[#AD3030] text-white text-[14px] font-semibold hover:bg-[#8f2525]"
              >
                {t('shifts.confirmCloseBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cash Movement Modal */}
      {isMovementModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div
            className="bg-white rounded-lg border border-[#DEDFD8] w-full max-w-md p-6 flex flex-col gap-4"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#DEDFD8]">
              <h3 className="font-semibold text-[17px] text-[#282824]">
                {t('shifts.moveModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setIsMovementModalOpen(false)}
                aria-label={t('common.close')}
                className="text-[#63635D] hover:text-[#282824]"
              >
                ✕
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMovementType('paid_out')}
                className={`flex-1 h-[40px] px-2 rounded text-[13px] font-semibold border ${
                  movementType === 'paid_out'
                    ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                    : 'bg-white border-[#DEDFD8]'
                }`}
              >
                {t('shifts.paidOutExpenseOption')}
              </button>
              <button
                type="button"
                onClick={() => setMovementType('paid_in')}
                className={`flex-1 h-[40px] px-2 rounded text-[13px] font-semibold border ${
                  movementType === 'paid_in'
                    ? 'bg-[#EAF5EE] border-[#256044] text-[#256044]'
                    : 'bg-white border-[#DEDFD8]'
                }`}
              >
                {t('shifts.paidInFloatOption')}
              </button>
            </div>

            <div className="flex flex-col gap-3 text-[13px]">
              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('shifts.moveAmountCurrency', { symbol: currencySymbol })}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={movementAmountDollars}
                  onChange={(e) => setMovementAmountDollars(e.target.value)}
                  className="h-[44px] px-3 w-full rounded border border-[#DEDFD8] text-[16px] font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('shifts.moveReasonLabel')}
                </label>
                <input
                  type="text"
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  placeholder={t('shifts.moveReasonPlaceholder')}
                  className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[13px]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#DEDFD8] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsMovementModalOpen(false)}
                className="h-[40px] px-4 rounded border border-[#DEDFD8] text-[14px]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmCashMovement}
                className="h-[40px] px-5 rounded bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609]"
              >
                {t('shifts.confirmMoveBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shift Report Detail Modal */}
      {selectedShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div
            className="bg-white rounded-lg border border-[#DEDFD8] w-full max-w-lg p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#DEDFD8]">
              <h3 className="font-semibold text-[17px] text-[#282824]">
                {t('shifts.reportModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedShift(null)}
                aria-label={t('common.close')}
                className="text-[#63635D] hover:text-[#282824]"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-lg bg-[#F7F6F3] border border-[#DEDFD8] text-[13px] flex flex-col gap-2">
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.shiftStatusLabel')}</span>
                <span className="font-bold">
                  {translateShiftStatus(language, selectedShift.status)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.colOpened')}:</span>
                <span className="tabular-nums font-medium">
                  {formatDateTime(selectedShift.openedAt, language)}
                </span>
              </div>
              {selectedShift.closedAt && (
                <div className="flex justify-between">
                  <span className="text-[#63635D]">{t('shifts.colClosed')}:</span>
                  <span className="tabular-nums font-medium">
                    {formatDateTime(selectedShift.closedAt, language)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.operatorLabel')}</span>
                <span className="font-medium">
                  {selectedShift.openedByOperatorName || selectedShift.operatorName}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DEDFD8]">
                <span className="text-[#63635D]">{t('shifts.openingFloat')}:</span>
                <span className="tabular-nums font-semibold">
                  {formatCents(selectedShift.openingFloatCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.cashSales')}:</span>
                <span className="tabular-nums">{formatCents(selectedShift.cashSalesCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.cardCardSales')}:</span>
                <span className="tabular-nums">
                  {formatCents(selectedShift.cardSalesCents || 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.colTotalSales')}:</span>
                <span className="tabular-nums font-bold text-[#282824]">
                  {formatCents(selectedShift.totalSalesCents ?? selectedShift.cashSalesCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.taxesCollectedLabel')}</span>
                <span className="tabular-nums">{formatCents(selectedShift.totalTaxCents || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.discountsGivenLabel')}</span>
                <span className="tabular-nums">
                  -{formatCents(selectedShift.totalDiscountCents || 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#63635D]">{t('shifts.refundsIssuedLabel')}</span>
                <span className="tabular-nums text-[#AD3030]">
                  -{formatCents(selectedShift.totalRefundsCents || 0)}
                </span>
              </div>
              {selectedCountedCash !== null && selectedCountedCash !== undefined && (
                <>
                  <div className="flex justify-between pt-2 border-t border-[#DEDFD8]">
                    <span className="text-[#63635D]">{t('shifts.colCounted')}:</span>
                    <span className="tabular-nums font-bold">
                      {formatCents(selectedCountedCash)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#63635D]">{t('shifts.colVariance')}:</span>
                    <span className="tabular-nums font-bold">
                      {formatCents(selectedShift.varianceCents || 0)}
                    </span>
                  </div>
                </>
              )}
              {selectedClosingNote && (
                <div className="pt-2 border-t border-[#DEDFD8] text-[12px] text-[#63635D]">
                  <strong>{t('shifts.closingNotesDisplay')}</strong> {selectedClosingNote}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#DEDFD8] flex justify-end gap-2">
              <button
                type="button"
                onClick={handlePrintReport}
                className="h-[40px] px-4 rounded border border-[#DEDFD8] bg-white text-[13px] font-medium flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {t('shifts.printReportBtn')}
              </button>
              <button
                type="button"
                onClick={() => setSelectedShift(null)}
                className="h-[40px] px-5 rounded bg-[#282824] text-white text-[13px] font-semibold"
              >
                {t('common.done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { Order, RestaurantSettings } from '../types';
import { formatCents } from '../lib/totals';
import { useI18n } from '../i18n/I18nContext';
import { translateDiscountLabel, translateDiscountNote } from '../i18n/core';

interface OrderTotalsProps {
  order: Order;
  settings: Pick<RestaurantSettings, 'taxRatePercent' | 'serviceChargeEnabled' | 'serviceChargePercent'>;
  variant?: 'default' | 'receipt';
  showPaymentRows?: boolean;
}

export function OrderTotals({
  order,
  settings,
  variant = 'default',
  showPaymentRows = false,
}: OrderTotalsProps) {
  const { language, t } = useI18n();
  const isReceipt = variant === 'receipt';
  const rowCls = isReceipt
    ? 'flex items-center justify-between text-[13px] leading-snug tabular-nums'
    : 'flex items-center justify-between text-[13px] leading-snug tabular-nums';

  const itemDiscountOnlyCents = Math.max(0, order.lineDiscountCents - order.happyHourCents);
  const remainingBalance = Math.max(0, order.totalDueCents - order.amountPaidCents);

  return (
    <div className="space-y-1.5">
      <div className={rowCls}>
        <span className="text-[#63635D]">{t('common.subtotal')}</span>
        <span className="font-medium text-[#282824]">{formatCents(order.subtotalCents)}</span>
      </div>

      {order.happyHourCents > 0 && (
        <div className={rowCls}>
          <span className="text-[#63635D]">{t('common.happyHour')}</span>
          <span className="font-medium text-[#AD3030]">−{formatCents(order.happyHourCents)}</span>
        </div>
      )}

      {itemDiscountOnlyCents > 0 && (
        <div className={rowCls}>
          <span className="text-[#63635D]">{t('totals.itemDiscounts')}</span>
          <span className="font-medium text-[#AD3030]">−{formatCents(itemDiscountOnlyCents)}</span>
        </div>
      )}

      {order.compCents > 0 && (
        <div className={rowCls}>
          <span className="text-[#63635D]">{t('common.comps')}</span>
          <span className="font-medium text-[#AD3030]">−{formatCents(order.compCents)}</span>
        </div>
      )}

      {order.orderDiscounts.map((od) => {
        const displayName = translateDiscountLabel(language, od.name);
        const displayNote = translateDiscountNote(language, od.note);
        return (
          <div key={od.id} className={rowCls}>
            <span className="text-[#63635D] truncate pr-2">
              {displayName}
              {od.source === 'coupon' && od.couponCode && od.couponCode !== od.name
                ? ` (${od.couponCode})`
                : ''}
              {displayNote ? ` · ${displayNote}` : ''}
            </span>
            <span className={`font-medium shrink-0 ${od.amountCents > 0 ? 'text-[#AD3030]' : 'text-[#825400]'}`}>
              {od.amountCents > 0 ? `−${formatCents(od.amountCents)}` : '$0.00'}
            </span>
          </div>
        );
      })}

      {order.serviceChargeCents > 0 && (
        <div className={rowCls}>
          <span className="text-[#63635D]">
            {t('totals.serviceChargeWithRate', { rate: settings.serviceChargePercent })}
          </span>
          <span className="font-medium text-[#282824]">
            {formatCents(order.serviceChargeCents)}
          </span>
        </div>
      )}

      <div className={rowCls}>
        <span className="text-[#63635D]">{t('totals.taxWithRate', { rate: settings.taxRatePercent })}</span>
        <span className="font-medium text-[#282824]">{formatCents(order.taxCents)}</span>
      </div>

      <div
        className={`flex items-center justify-between pt-2 mt-1.5 tabular-nums ${
          isReceipt
            ? 'border-t border-dashed border-[#DEDFD8] text-[15px] font-bold text-[#282824]'
            : 'border-t border-[#DEDFD8] text-[16px] font-bold text-[#282824]'
        }`}
      >
        <span>{t('totals.totalDue')}</span>
        <span>{formatCents(order.totalDueCents)}</span>
      </div>

      {showPaymentRows && order.amountPaidCents > 0 && (
        <>
          <div className={rowCls}>
            <span className="text-[#63635D]">{t('totals.amountPaid')}</span>
            <span className="font-medium text-[#256044]">
              {formatCents(order.amountPaidCents)}
            </span>
          </div>
          {remainingBalance > 0 && (
            <div className={rowCls}>
              <span className="font-semibold text-[#282824]">{t('common.balanceDue')}</span>
              <span className="font-bold text-[#282824]">
                {formatCents(remainingBalance)}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

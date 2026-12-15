import { Order, RestaurantSettings } from '../types';
import { formatCents, formatDateTime } from '../storage';
import { Printer, X } from 'lucide-react';
import { OrderTotals } from './OrderTotals';
import { useI18n } from '../i18n/I18nContext';
import {
  translateDietaryTag,
  translateDiscountLabel,
  translateModifierOptionName,
  translatePaymentMethod,
} from '../i18n/core';
import { normalizeDietaryTags } from '../lib/dietaryTags';

interface ReceiptModalProps {
  order: Order | null;
  settings: RestaurantSettings;
  isOpen: boolean;
  onClose: () => void;
}

export function ReceiptModal({ order, settings, isOpen, onClose }: ReceiptModalProps) {
  const { language, t } = useI18n();
  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div
        className="bg-[#FFFFFF] rounded-lg border border-[#DEDFD8] w-full max-w-[440px] flex flex-col max-h-[90vh] overflow-hidden"
        style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
      >
        {/* Modal Header (Hidden on print) */}
        <div className="px-4 py-3 border-b border-[#DEDFD8] flex items-center justify-between no-print bg-[#F7F6F3]">
          <h3 className="font-semibold text-[16px] text-[#282824]">{t('receipt.previewTitle')}</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="h-[36px] px-3 rounded-md bg-[#282824] text-white text-[13px] font-medium flex items-center gap-1.5 hover:bg-black transition-colors"
            >
              <Printer className="w-4 h-4" />
              {t('receipt.printBtn')}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-[#63635D] hover:bg-[#DEDFD8]/50"
              aria-label={t('receipt.closeAria')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Receipt Content Body */}
        <div className="p-6 overflow-y-auto font-sans tabular-nums text-[13px] text-[#282824] flex flex-col gap-4 print-root">
          {/* Header */}
          <div className="text-center flex flex-col gap-1 border-b border-dashed border-[#DEDFD8] pb-4">
            <h2 className="font-bold text-[18px] tracking-tight font-serif">{settings.name}</h2>
            <p className="text-[12px] text-[#63635D]">{settings.address}</p>
            <p className="text-[12px] text-[#63635D]">{settings.phone}</p>
          </div>

          {/* Meta */}
          <div className="flex flex-col gap-1 text-[12px] border-b border-dashed border-[#DEDFD8] pb-3">
            <div className="flex justify-between">
              <span>{t('receipt.orderLine')}</span>
              <span className="font-bold">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('receipt.dateLine')}</span>
              <span>{formatDateTime(order.openedAt, language)}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('receipt.serviceLine')}</span>
              <span>
                {order.type === 'dine_in'
                  ? t('receipt.serviceDineIn', {
                      table: order.tableNumber ?? t('common.na'),
                      guests: order.guestCount,
                    })
                  : t('common.takeaway')}
              </span>
            </div>
            {order.customerName && (
              <div className="flex justify-between">
                <span>{t('receipt.customerLine')}</span>
                <span>{order.customerName}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{t('receipt.serverLine')}</span>
              <span>{order.operatorName}</span>
            </div>
          </div>

          {/* Items */}
          <div className="flex flex-col gap-2.5 border-b border-dashed border-[#DEDFD8] pb-4">
            {order.lines.filter(l => !l.voided).map((line) => {
              const tags = normalizeDietaryTags(line.dietaryTags);
              return (
                <div key={line.id} className="flex flex-col gap-0.5">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold">{line.quantity}x {line.nameSnapshot}</span>
                    <span className="tabular-nums">{formatCents(line.lineTotalCents)}</span>
                  </div>
                  {line.selectedModifiers.map((mod, idx) => (
                    <div key={idx} className="flex justify-between text-[11px] text-[#63635D] pl-4">
                      <span>+ {translateModifierOptionName(language, mod.optionName)}</span>
                      {mod.priceDeltaCents > 0 && (
                        <span className="tabular-nums">+{formatCents(mod.priceDeltaCents * line.quantity)}</span>
                      )}
                    </div>
                  ))}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pl-4 mt-0.5">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded border border-[#DEDFD8] bg-[#F7F6F3] text-[10px] font-semibold text-[#282824]"
                        >
                          {translateDietaryTag(language, tag)}
                        </span>
                      ))}
                    </div>
                  )}
                  {line.lineNote && (
                    <p className="text-[11px] text-[#63635D] italic pl-4">"{line.lineNote}"</p>
                  )}
                {line.lineDiscountCents > 0 && (
                  <div className="flex justify-between text-[11px] text-[#AD3030] pl-4">
                    <span>
                      {line.lineDiscountLabel
                        ? translateDiscountLabel(language, line.lineDiscountLabel)
                        : t('common.discount')}
                    </span>
                    <span className="tabular-nums">−{formatCents(line.lineDiscountCents)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Financial Totals */}
          <div className="border-b border-dashed border-[#DEDFD8] pb-3">
            <OrderTotals order={order} settings={settings} variant="receipt" />
          </div>

          {/* Payments & Refunds */}
          <div className="flex flex-col gap-1 text-[12px] border-b border-dashed border-[#DEDFD8] pb-3">
            {order.payments.map((payment) => (
              <div key={payment.id} className="space-y-0.5">
                <div className="flex justify-between">
                  <span>
                    {t('receipt.paidBy', {
                      method: translatePaymentMethod(language, payment.method),
                    })}
                  </span>
                  <span className="tabular-nums font-semibold">{formatCents(payment.amountCents)}</span>
                </div>
                {payment.tipCents && payment.tipCents > 0 ? (
                  <div className="flex justify-between text-[11px] text-[#63635D] pl-3">
                    <span>{t('common.tip')}:</span>
                    <span className="tabular-nums">{formatCents(payment.tipCents)}</span>
                  </div>
                ) : null}
              </div>
            ))}

            {order.payments.some(p => p.tenderedCents) && (
              <div className="flex justify-between text-[#63635D] text-[11px]">
                <span>{t('receipt.cashTenderedLine')}</span>
                <span className="tabular-nums">
                  {formatCents(order.payments.find(p => p.tenderedCents)?.tenderedCents || 0)}
                </span>
              </div>
            )}

            {order.payments.some(p => p.changeDueCents) && (
              <div className="flex justify-between text-[#63635D] text-[11px]">
                <span>{t('receipt.changeReturnedLine')}</span>
                <span className="tabular-nums">
                  {formatCents(order.payments.find(p => p.changeDueCents)?.changeDueCents || 0)}
                </span>
              </div>
            )}

            {order.refunds.map((refund) => (
              <div key={refund.id} className="flex justify-between text-[#AD3030]">
                <span>
                  {t('receipt.refundLine', {
                    method: refund.method === 'cash' ? t('common.cash') : t('common.card'),
                  })}
                </span>
                <span className="tabular-nums">-{formatCents(refund.amountCents)}</span>
              </div>
            ))}

            <div className="flex justify-between font-bold pt-1">
              <span>{t('receipt.remainingBalanceLine')}</span>
              <span className="tabular-nums">
                {formatCents(Math.max(0, order.totalDueCents - order.amountPaidCents))}
              </span>
            </div>
          </div>

          {/* Footer Note */}
          <div className="text-center text-[12px] text-[#63635D] py-2">
            {order.discountCents > 0 && (
              <p className="font-semibold text-[#282824] mb-1.5">
                {t('receipt.youSaved', { amount: formatCents(order.discountCents) })}
              </p>
            )}
            <p>{settings.receiptFooter}</p>
            <p className="text-[10px] mt-1 text-[#825400]">{t('receipt.simulatedNote')}</p>
          </div>
        </div>

        {/* Action Button (Hidden on print) */}
        <div className="p-3 border-t border-[#DEDFD8] bg-[#F7F6F3] flex justify-end no-print">
          <button
            onClick={onClose}
            className="h-[40px] px-5 rounded-md bg-[#282824] text-white text-[14px] font-medium hover:bg-black transition-colors"
          >
            {t('common.done')}
          </button>
        </div>
      </div>
    </div>
  );
}

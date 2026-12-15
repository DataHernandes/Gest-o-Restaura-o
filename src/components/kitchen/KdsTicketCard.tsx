import { AlarmClock, AlertTriangle, Check, CheckCheck, Clock, Pencil, StickyNote } from 'lucide-react';
import { OrderLine, RestaurantSettings } from '../../types';
import { useI18n } from '../../i18n/I18nContext';
import { translateDietaryTag, translateModifierOptionName } from '../../i18n/core';
import { dietaryTagBadgeClasses, normalizeDietaryTags } from '../../lib/dietaryTags';
import { KdsTicket, ticketState } from '../../lib/kds';
import { stationLabel, stationMeta } from '../../lib/stations';
import { formatClock, formatElapsed } from '../../lib/time';

interface KdsTicketCardProps {
  ticket: KdsTicket;
  now: Date;
  settings: Pick<RestaurantSettings, 'kdsWarnMinutes' | 'kdsLateMinutes'>;
  showStationChip?: boolean;
  interactive?: boolean;
  isNew?: boolean;
  onToggleLine?: (orderId: string, lineId: string, currentlyBumped: boolean) => void;
  onBumpTicket?: (ticket: KdsTicket) => void;
  onEditLineNotes?: (orderId: string, line: OrderLine) => void;
}

const STATE_STYLES = {
  on_time: {
    bg: 'bg-[#EAF5EE]',
    stripe: 'bg-[#256044]',
    text: 'text-[#256044]',
    labelKey: 'kitchen.onTime' as const,
    icon: Clock,
  },
  watch: {
    bg: 'bg-[#FFF2D1]',
    stripe: 'bg-[#825400]',
    text: 'text-[#825400]',
    labelKey: 'kitchen.watch' as const,
    icon: AlarmClock,
  },
  late: {
    bg: 'bg-[#FDECEC]',
    stripe: 'bg-[#AD3030]',
    text: 'text-[#AD3030]',
    labelKey: 'kitchen.late' as const,
    icon: AlertTriangle,
  },
} as const;

export function KdsTicketCard({
  ticket,
  now,
  settings,
  showStationChip = false,
  interactive = true,
  isNew = false,
  onToggleLine,
  onBumpTicket,
  onEditLineNotes,
}: KdsTicketCardProps) {
  const { language, t } = useI18n();
  const st = ticketState(ticket, now, settings);
  const style = STATE_STYLES[st];
  const StatusIcon = style.icon;
  const elapsedMs = Math.max(0, now.getTime() - new Date(ticket.sentAt).getTime());
  const elapsedStr = formatElapsed(elapsedMs);
  const sMeta = stationMeta(ticket.station);
  const StationIcon = sMeta.icon;
  const stationName = stationLabel(ticket.station, language);
  const stateLabel = t(style.labelKey);

  const targetLabel =
    ticket.orderType === 'dine_in' && ticket.tableNumber !== null
      ? t('common.tableShort', { num: ticket.tableNumber })
      : t('common.takeaway');

  const guestsLabel =
    ticket.guestCount === 1
      ? t('orders.guestSingular', { count: 1 })
      : t('common.guestsCount', { count: ticket.guestCount });

  return (
    <div
      role="group"
      data-new-ticket={isNew ? 'true' : undefined}
      aria-label={t('kitchen.ticketCardAria', {
        orderNum: ticket.orderNumber,
        station: stationName,
        elapsed: elapsedStr,
        state: stateLabel,
      })}
      className={`bg-[#FFFFFF] rounded-[10px] overflow-hidden flex flex-col transition-shadow ${
        isNew
          ? 'border-2 border-[#3D580B] ring-2 ring-[#3D580B]/25'
          : 'border border-[#DEDFD8]'
      }`}
    >
      {/* Header band 56px */}
      <div className={`relative min-h-[56px] px-3.5 py-2 pl-4 flex items-center justify-between gap-2 ${style.bg}`}>
        <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${style.stripe}`} aria-hidden="true" />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-sans font-bold text-[15px] text-[#282824] leading-tight">
              {ticket.orderNumber} · {targetLabel}
            </span>
            {showStationChip && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-[#DEDFD8] text-[11px] font-semibold text-[#282824]">
                <StationIcon className="w-3 h-3 text-[#3D580B]" />
                {stationName}
              </span>
            )}
            {isNew && (
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#3D580B] text-white text-[11px] font-bold uppercase tracking-wider">
                {t('kitchen.newTicketBadge')}
              </span>
            )}
          </div>
          <div className="text-[12px] text-[#63635D] mt-0.5">
            {guestsLabel} · {ticket.operatorInitials} ·{' '}
            {t('kitchen.firedAt', { time: formatClock(ticket.sentAt, language) })}
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className={`font-sans font-bold text-[22px] leading-none tabular-nums ${style.text}`}>
            {elapsedStr}
          </div>
          <div className={`mt-1 inline-flex items-center justify-end gap-1 text-[11px] font-semibold ${style.text}`}>
            <StatusIcon className="w-3 h-3" />
            <span>{stateLabel}</span>
          </div>
        </div>
      </div>

      {/* Prep Note */}
      {ticket.prepNote && (
        <div className="px-3.5 py-2 bg-[#FFF2D1] border-t border-[#DEDFD8] flex items-start gap-2 text-[13px] italic text-[#825400]">
          <StickyNote className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{ticket.prepNote}</span>
        </div>
      )}

      {/* Lines */}
      <div className="flex-1 flex flex-col">
        {ticket.lines.map((line) => {
          if (line.voided) {
            return (
              <div
                key={line.id}
                className="min-h-[48px] px-3.5 py-2.5 border-t border-[#DEDFD8] flex items-center justify-between gap-2 text-[#63635D]"
              >
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="w-8 font-bold text-[18px] tabular-nums shrink-0 line-through">
                    {line.quantity}
                  </span>
                  <span className="font-semibold text-[16px] line-through">
                    {line.nameSnapshot}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-[#FDECEC] text-[#AD3030] text-[11px] font-semibold uppercase shrink-0">
                  {t('kitchen.voidBadge')}
                </span>
              </div>
            );
          }

          const isBumped = line.bumpedAt !== null;
          const tags = normalizeDietaryTags(line.dietaryTags);

          if (!interactive) {
            return (
              <div
                key={line.id}
                className="min-h-[48px] px-3.5 py-2.5 border-t border-[#DEDFD8] flex items-start justify-between gap-2"
              >
                <div className="flex items-start gap-1 min-w-0">
                  <span className={`w-9 font-bold text-[18px] tabular-nums shrink-0 ${isBumped ? 'text-[#63635D] line-through' : 'text-[#282824]'}`}>
                    {line.quantity}
                  </span>
                  <div className="min-w-0">
                    <div className={`font-semibold text-[16px] leading-snug ${isBumped ? 'text-[#63635D] line-through' : 'text-[#282824]'}`}>
                      {line.nameSnapshot}
                    </div>
                    {line.selectedModifiers.map((m, idx) => (
                      <div key={idx} className="text-[14px] text-[#63635D]">
                        + {translateModifierOptionName(language, m.optionName)}
                      </div>
                    ))}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold leading-tight ${dietaryTagBadgeClasses(tag)}`}
                          >
                            {translateDietaryTag(language, tag)}
                          </span>
                        ))}
                      </div>
                    )}
                    {line.lineNote && (
                      <div className="text-[14px] italic text-[#3D580B] mt-0.5">
                        "{line.lineNote}"
                      </div>
                    )}
                  </div>
                </div>
                {isBumped && <Check className="w-[18px] h-[18px] text-[#256044] shrink-0 mt-0.5" />}
              </div>
            );
          }

          return (
            <div
              key={line.id}
              className="min-h-[48px] border-t border-[#DEDFD8] flex items-stretch"
            >
              <button
                type="button"
                aria-pressed={isBumped}
                onClick={() => onToggleLine?.(ticket.orderId, line.id, isBumped)}
                className="flex-1 min-w-0 px-3.5 py-2.5 flex items-start justify-between gap-2 text-left hover:bg-[#F7F6F3] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3D580B]"
              >
                <div className="flex items-start gap-1 min-w-0">
                  <span className={`w-9 font-bold text-[18px] tabular-nums shrink-0 ${isBumped ? 'text-[#63635D] line-through' : 'text-[#282824]'}`}>
                    {line.quantity}
                  </span>
                  <div className="min-w-0">
                    <div className={`font-semibold text-[16px] leading-snug ${isBumped ? 'text-[#63635D] line-through' : 'text-[#282824]'}`}>
                      {line.nameSnapshot}
                    </div>
                    {line.selectedModifiers.map((m, idx) => (
                      <div key={idx} className="text-[14px] text-[#63635D]">
                        + {translateModifierOptionName(language, m.optionName)}
                      </div>
                    ))}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold leading-tight ${dietaryTagBadgeClasses(tag)}`}
                          >
                            {translateDietaryTag(language, tag)}
                          </span>
                        ))}
                      </div>
                    )}
                    {line.lineNote && (
                      <div className="text-[14px] italic text-[#3D580B] mt-0.5">
                        "{line.lineNote}"
                      </div>
                    )}
                  </div>
                </div>
                {isBumped && <Check className="w-[18px] h-[18px] text-[#256044] shrink-0 mt-0.5" />}
              </button>

              {onEditLineNotes && (
                <button
                  type="button"
                  onClick={() => onEditLineNotes(ticket.orderId, line)}
                  aria-label={t('itemNote.editBtnAria', { name: line.nameSnapshot })}
                  title={t('itemNote.addNoteShort')}
                  className="w-11 min-h-[48px] shrink-0 border-l border-[#DEDFD8]/60 flex items-center justify-center text-[#63635D] hover:text-[#3D580B] hover:bg-[#F7F6F3] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3D580B]"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      {interactive && (
        <div className="p-2.5 border-t border-[#DEDFD8] bg-[#FFFFFF]">
          <button
            type="button"
            onClick={() => onBumpTicket?.(ticket)}
            className="w-full h-12 rounded-lg bg-[#282824] text-white font-sans font-semibold text-[15px] hover:bg-black transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2"
          >
            <CheckCheck className="w-[18px] h-[18px]" />
            <span>{t('kitchen.bumpTicket')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

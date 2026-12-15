import { MutableRefObject, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, ChefHat, ListOrdered, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  MenuItem,
  ModifierGroup,
  Order,
  OrderLine,
  RestaurantSettings,
  Station,
} from '../../types';
import { useNow } from '../../hooks/useNow';
import { useI18n } from '../../i18n/I18nContext';
import { translateChimeTone } from '../../i18n/core';
import { allDayCounts, buildTickets, KdsTicket, ticketState } from '../../lib/kds';
import {
  detectNewKdsTickets,
  normalizeKdsChimeSettings,
  playKdsChime,
  unlockKdsAudio,
} from '../../lib/kdsChime';
import { STATIONS, stationLabel, stationMeta } from '../../lib/stations';
import { formatElapsed } from '../../lib/time';
import { ItemNoteModal } from '../ItemNoteModal';
import { Modal } from '../Modal';
import { KdsTicketCard } from './KdsTicketCard';

interface KitchenViewProps {
  orders: Order[];
  menuItems: MenuItem[];
  modifierGroups: ModifierGroup[];
  settings: RestaurantSettings;
  announcedTicketIdsRef?: MutableRefObject<Set<string> | null>;
  onSaveSettings?: (settings: RestaurantSettings) => void;
  onBumpLines: (orderId: string, lineIds: string[]) => void;
  onUnbumpLines: (orderId: string, lineIds: string[]) => void;
  onUpdateLineNotes?: (orderId: string, lineId: string, lineNote: string, dietaryTags: string[]) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigateRegister: () => void;
}

export function KitchenView({
  orders,
  menuItems,
  modifierGroups,
  settings,
  announcedTicketIdsRef,
  onSaveSettings,
  onBumpLines,
  onUnbumpLines,
  onUpdateLineNotes,
  onShowToast,
  onNavigateRegister,
}: KitchenViewProps) {
  const { language, t } = useI18n();
  const now = useNow(1000);
  const shouldReduceMotion = useReducedMotion();
  const [stationFilter, setStationFilter] = useState<'all' | Station>('all');
  const [allDayDrawerOpen, setAllDayDrawerOpen] = useState(false);
  const [recallOpen, setRecallOpen] = useState(false);
  const [highlightedTicketIds, setHighlightedTicketIds] = useState<Record<string, boolean>>({});
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [chimeCount, setChimeCount] = useState(0);
  const [lastChimeOrder, setLastChimeOrder] = useState('');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [editingNoteTarget, setEditingNoteTarget] = useState<{ orderId: string; line: OrderLine } | null>(null);

  const fallbackAnnouncedRef = useRef<Set<string> | null>(null);
  const seenIdsRef = announcedTicketIdsRef ?? fallbackAnnouncedRef;

  const chimePrefs = useMemo(() => normalizeKdsChimeSettings(settings), [settings]);

  const modGroupMap = useMemo(
    () => new Map(modifierGroups.map((g) => [g.id, { minRequired: g.minRequired }])),
    [modifierGroups]
  );

  const { activeTickets, recallTickets } = useMemo(
    () => buildTickets(orders, menuItems),
    [orders, menuItems]
  );

  if (seenIdsRef.current === null) {
    seenIdsRef.current = new Set([
      ...activeTickets.map((tk) => tk.id),
      ...recallTickets.map((tk) => tk.id),
    ]);
  }

  // Keep refs to latest callbacks/translations so the arrival detector stays clean
  const onShowToastRef = useRef(onShowToast);
  onShowToastRef.current = onShowToast;
  const tRef = useRef(t);
  tRef.current = t;

  // Unlock Web Audio on first user interaction in Kitchen Display
  useEffect(() => {
    if (!chimePrefs.enabled) return;
    const handleUnlock = () => {
      void unlockKdsAudio().then((unlocked) => {
        if (unlocked) setAudioBlocked(false);
      });
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [chimePrefs.enabled]);

  // Detect newly arrived kitchen tickets and trigger audio chime + visual highlight
  useEffect(() => {
    const known = seenIdsRef.current;
    if (!known) return;

    const { newForFilter, idsToAcknowledge } = detectNewKdsTickets(
      known,
      activeTickets,
      stationFilter,
      recallTickets
    );

    if (idsToAcknowledge.length === 0) return;

    for (const id of idsToAcknowledge) {
      known.add(id);
    }

    if (newForFilter.length === 0) return;

    setHighlightedTicketIds((prev) => {
      const next = { ...prev };
      for (const tk of newForFilter) {
        next[tk.id] = true;
      }
      return next;
    });

    const uniqueOrders = Array.from(new Set(newForFilter.map((tk) => tk.orderNumber)));
    const orderSummary = uniqueOrders.join(', ');
    const arrivalMessage = tRef.current('kitchen.toastNewTickets', { orders: orderSummary });
    setLastChimeOrder(orderSummary);
    setLiveAnnouncement(arrivalMessage);
    onShowToastRef.current(arrivalMessage, 'info');

    if (chimePrefs.enabled) {
      void playKdsChime(chimePrefs.tone, chimePrefs.volume).then((res) => {
        if (res.status === 'played') {
          setAudioBlocked(false);
          setChimeCount((c) => c + 1);
        } else if (res.status === 'blocked') {
          setAudioBlocked(true);
        }
      });
    }
  }, [activeTickets, recallTickets, stationFilter, chimePrefs.enabled, chimePrefs.tone, chimePrefs.volume, seenIdsRef]);

  // Clear new-ticket highlight badge cleanly after 12 seconds (StrictMode-safe)
  useEffect(() => {
    if (Object.keys(highlightedTicketIds).length === 0) return;
    const timer = window.setTimeout(() => {
      setHighlightedTicketIds({});
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [highlightedTicketIds]);

  const countsByStation = useMemo(() => {
    const map: Record<Station, number> = { grill: 0, fry: 0, cold: 0, bar: 0, pastry: 0 };
    for (const tk of activeTickets) {
      map[tk.station] = (map[tk.station] || 0) + 1;
    }
    return map;
  }, [activeTickets]);

  const filteredTickets = useMemo(() => {
    if (stationFilter === 'all') return activeTickets;
    return activeTickets.filter((tk) => tk.station === stationFilter);
  }, [activeTickets, stationFilter]);

  const allDay = useMemo(
    () => allDayCounts(filteredTickets, modGroupMap),
    [filteredTickets, modGroupMap]
  );

  const summary = useMemo(() => {
    let onTime = 0;
    let watch = 0;
    let late = 0;
    let maxMs = 0;
    for (const tk of filteredTickets) {
      const st = ticketState(tk, now, settings);
      if (st === 'on_time') onTime++;
      else if (st === 'watch') watch++;
      else late++;
      const ms = Math.max(0, now.getTime() - new Date(tk.sentAt).getTime());
      if (ms > maxMs) maxMs = ms;
    }
    return {
      total: filteredTickets.length,
      onTime,
      watch,
      late,
      longestWait: filteredTickets.length > 0 ? formatElapsed(maxMs) : '00:00',
    };
  }, [filteredTickets, now, settings]);

  const handleToggleChime = () => {
    const nextEnabled = !chimePrefs.enabled;
    if (nextEnabled) {
      void unlockKdsAudio().then((unlocked) => {
        if (unlocked) setAudioBlocked(false);
      });
    } else {
      setAudioBlocked(false);
    }
    onSaveSettings?.({
      ...settings,
      kdsChimeEnabled: nextEnabled,
      kdsChimeTone: chimePrefs.tone,
      kdsChimeVolume: chimePrefs.volume,
    });
  };

  const handleTestChime = async () => {
    const res = await playKdsChime(chimePrefs.tone, chimePrefs.volume, { force: true });
    if (res.status === 'played') {
      setAudioBlocked(false);
      setChimeCount((c) => c + 1);
      onShowToast(
        t('kitchen.toastChimeTested', { tone: translateChimeTone(language, chimePrefs.tone) }),
        'info'
      );
    } else if (res.status === 'blocked') {
      setAudioBlocked(true);
      onShowToast(t('kitchen.toastChimeBlocked'), 'warning');
    }
  };

  const handleToggleLine = (orderId: string, lineId: string, currentlyBumped: boolean) => {
    if (currentlyBumped) {
      onUnbumpLines(orderId, [lineId]);
    } else {
      onBumpLines(orderId, [lineId]);
    }
  };

  const handleBumpTicket = (ticket: KdsTicket) => {
    const unbumpedIds = ticket.lines
      .filter((l) => !l.voided && l.bumpedAt === null)
      .map((l) => l.id);
    if (unbumpedIds.length > 0) {
      onBumpLines(ticket.orderId, unbumpedIds);
    }
  };

  const handleRecallTicket = (ticket: KdsTicket) => {
    const bumpedIds = ticket.lines
      .filter((l) => !l.voided && l.bumpedAt !== null)
      .map((l) => l.id);
    if (bumpedIds.length > 0) {
      onUnbumpLines(ticket.orderId, bumpedIds);
      onShowToast(
        t('kitchen.toastRecalledToStation', {
          orderNum: ticket.orderNumber,
          station: stationLabel(ticket.station, language),
        }),
        'info'
      );
      if (recallTickets.length <= 1) {
        setRecallOpen(false);
      }
    }
  };

  return (
    <div
      data-chime-enabled={String(chimePrefs.enabled)}
      data-chime-count={String(chimeCount)}
      data-last-chime-order={lastChimeOrder}
      className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Header */}
      <div className="pb-4 border-b border-[#DEDFD8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            id="view-title"
            tabIndex={-1}
            className="font-serif font-semibold text-[24px] leading-tight text-[#282824] focus:outline-none"
          >
            {t('kitchen.title')}
          </h1>
          <p className="mt-1 text-[13px] text-[#63635D]">
            {t('kitchen.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onSaveSettings && (
            <button
              type="button"
              aria-pressed={chimePrefs.enabled}
              aria-label={
                chimePrefs.enabled
                  ? t('kitchen.chimeToggleOnAria')
                  : t('kitchen.chimeToggleOffAria')
              }
              onClick={handleToggleChime}
              className={`h-11 px-3.5 rounded-lg border text-[13px] font-semibold flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2 ${
                chimePrefs.enabled
                  ? 'bg-[#EDF3E4] border-[#3D580B]/40 text-[#3D580B] hover:bg-[#e3edd4]'
                  : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#63635D] hover:bg-[#F7F6F3]'
              }`}
            >
              {chimePrefs.enabled ? (
                <Volume2 className="w-4 h-4 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 shrink-0" />
              )}
              <span>{chimePrefs.enabled ? t('kitchen.chimeOn') : t('kitchen.chimeMuted')}</span>
            </button>
          )}

          <button
            type="button"
            title={t('kitchen.testChimeTitle')}
            onClick={() => void handleTestChime()}
            className="h-11 px-3.5 rounded-lg border border-[#DEDFD8] bg-[#FFFFFF] text-[13px] font-semibold text-[#282824] hover:bg-[#F7F6F3] flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2"
          >
            <BellRing className="w-4 h-4 shrink-0 text-[#3D580B]" />
            <span>{t('kitchen.testChimeBtn')}</span>
          </button>

          <button
            type="button"
            aria-pressed={allDayDrawerOpen}
            onClick={() => setAllDayDrawerOpen((v) => !v)}
            className={`xl:hidden h-11 px-3.5 rounded-lg border text-[13px] font-semibold flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2 ${
              allDayDrawerOpen
                ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]'
                : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
            }`}
          >
            <ListOrdered className="w-4 h-4" />
            <span>{t('kitchen.allDay')}</span>
          </button>

          <button
            type="button"
            disabled={recallTickets.length === 0}
            title={
              recallTickets.length === 0
                ? t('kitchen.nothingBumpedHint')
                : t('kitchen.recallBtnTitle')
            }
            onClick={() => setRecallOpen(true)}
            className="h-11 px-4 rounded-lg border border-[#DEDFD8] bg-[#FFFFFF] text-[13px] font-semibold text-[#282824] hover:bg-[#F7F6F3] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2"
          >
            <Undo2 className="w-4 h-4" />
            <span>{t('kitchen.recallBtn')}</span>
            {recallTickets.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#F7F6F3] text-[11px] tabular-nums">
                {recallTickets.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Browser Autoplay Prompt (only when browser suspended Web Audio before interaction) */}
      {audioBlocked && chimePrefs.enabled && (
        <div className="mt-3 px-4 py-2.5 rounded-[10px] bg-[#FFF2D1] border border-[#825400]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#825400]">
          <span className="font-medium">{t('kitchen.chimeBannerBlocked')}</span>
          <button
            type="button"
            onClick={() => void handleTestChime()}
            className="h-9 px-3.5 rounded-md bg-[#825400] text-white text-[12px] font-semibold hover:bg-[#6b4500] shrink-0 self-start sm:self-auto"
          >
            {t('kitchen.enableAudioBtn')}
          </button>
        </div>
      )}

      {/* Station Filter */}
      <div
        role="group"
        aria-label={t('kitchen.stationFilterAria')}
        className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 shrink-0"
      >
        <button
          type="button"
          aria-pressed={stationFilter === 'all'}
          onClick={() => setStationFilter('all')}
          className={`h-11 px-3.5 rounded-lg border text-[13px] font-semibold shrink-0 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2 ${
            stationFilter === 'all'
              ? 'bg-[#282824] border-[#282824] text-white'
              : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
          }`}
        >
          <span>{t('category.all')}</span>
          <span className="tabular-nums opacity-80">{activeTickets.length}</span>
        </button>

        {STATIONS.map((s) => {
          const Icon = s.icon;
          const active = stationFilter === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={active}
              onClick={() => setStationFilter(s.id)}
              className={`h-11 px-3.5 rounded-lg border text-[13px] font-semibold shrink-0 flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2 ${
                active
                  ? 'bg-[#282824] border-[#282824] text-white'
                  : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{stationLabel(s.id, language)}</span>
              <span className="tabular-nums opacity-80">{countsByStation[s.id]}</span>
            </button>
          );
        })}
      </div>

      {/* 5-up Summary Strip */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3 shrink-0">
        <div className="bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
            {t('kitchen.activeTickets')}
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-[#282824] tabular-nums">
            {summary.total}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
            {t('kitchen.onTime')}
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-[#256044] tabular-nums">
            {summary.onTime}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
            {t('kitchen.watch')}
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-[#825400] tabular-nums">
            {summary.watch}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
            {t('kitchen.late')}
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-[#AD3030] tabular-nums">
            {summary.late}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#63635D]">
            {t('kitchen.longestWait')}
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-[#282824] tabular-nums">
            {summary.longestWait}
          </div>
        </div>
      </div>

      {/* Collapsible All-day strip below 1280 */}
      {allDayDrawerOpen && (
        <div className="xl:hidden mt-4 bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-3">
          <div className="text-[13px] font-semibold text-[#282824] mb-2">
            {t('kitchen.allDay')}
          </div>
          {allDay.length === 0 ? (
            <p className="text-[13px] text-[#63635D]">{t('kitchen.nothingWaiting')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {allDay.map((row) => (
                <span
                  key={row.key}
                  className="px-2.5 py-1 rounded-md bg-[#F7F6F3] border border-[#DEDFD8] text-[13px] font-medium text-[#282824] tabular-nums"
                >
                  {row.count} × {row.name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main area: Grid + Sticky All-day rail */}
      <div className="mt-4 flex items-start gap-5">
        <div className="flex-1 min-w-0">
          {filteredTickets.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-dashed border-[#DEDFD8] rounded-[10px] p-12 text-center flex flex-col items-center">
              <ChefHat className="w-8 h-8 text-[#63635D]" />
              <h2 className="mt-3 font-serif font-semibold text-[20px] text-[#282824]">
                {t('kitchen.allCaughtUp')}
              </h2>
              <p className="mt-1 text-[14px] text-[#63635D] max-w-sm">
                {t('kitchen.emptySub')}
              </p>
              <button
                type="button"
                onClick={onNavigateRegister}
                className="mt-5 h-11 px-5 rounded-lg border border-[#282824] bg-[#FFFFFF] text-[14px] font-semibold text-[#282824] hover:bg-[#F7F6F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2"
              >
                {t('kitchen.goToRegister')}
              </button>
            </div>
          ) : (
            <div className="columns-1 md:columns-2 xl:columns-3 gap-4">
              <AnimatePresence initial={false}>
                {filteredTickets.map((ticket) => (
                  <motion.div
                    key={ticket.id}
                    className="inline-block w-full align-top break-inside-avoid mb-4"
                    layout={!shouldReduceMotion}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.98, transition: { duration: 0.18 } }
                    }
                    transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                  >
                    <KdsTicketCard
                      ticket={ticket}
                      now={now}
                      settings={settings}
                      showStationChip={stationFilter === 'all'}
                      isNew={Boolean(highlightedTicketIds[ticket.id])}
                      onToggleLine={handleToggleLine}
                      onBumpTicket={handleBumpTicket}
                      onEditLineNotes={
                        onUpdateLineNotes
                          ? (orderId, line) => setEditingNoteTarget({ orderId, line })
                          : undefined
                      }
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Sticky All-day rail >=1280 */}
        <aside className="hidden xl:block w-[280px] shrink-0 sticky top-0 bg-[#FFFFFF] border border-[#DEDFD8] rounded-[10px] p-4">
          <h2 className="font-sans font-semibold text-[15px] text-[#282824] pb-3 border-b border-[#DEDFD8]">
            {t('kitchen.allDay')}
          </h2>
          {allDay.length === 0 ? (
            <p className="py-4 text-[13px] text-[#63635D]">{t('kitchen.nothingWaiting')}</p>
          ) : (
            <ul className="divide-y divide-[#DEDFD8]">
              {allDay.map((row) => {
                const SIcon = stationMeta(row.station).icon;
                return (
                  <li key={row.key} className="min-h-[44px] py-2 flex items-center gap-2">
                    <span className="w-10 font-sans font-bold text-[18px] text-[#282824] tabular-nums shrink-0">
                      {row.count}
                    </span>
                    <span className="flex-1 text-[13px] font-medium text-[#282824] leading-snug">
                      {row.name}
                    </span>
                    <SIcon className="w-3.5 h-3.5 text-[#63635D] shrink-0" />
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      {/* Recall Modal */}
      <Modal
        open={recallOpen}
        onClose={() => setRecallOpen(false)}
        titleId="kds-recall-title"
        maxWidthClass="max-w-[380px]"
      >
        <div className="p-4 border-b border-[#DEDFD8] flex items-center justify-between">
          <h2 id="kds-recall-title" className="font-serif font-semibold text-[18px] text-[#282824]">
            {t('kitchen.recentlyBumped')}
          </h2>
          <button
            type="button"
            onClick={() => setRecallOpen(false)}
            aria-label={t('kitchen.closeRecall')}
            className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-[#63635D] hover:bg-[#F7F6F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto divide-y divide-[#DEDFD8]">
          {recallTickets.length === 0 ? (
            <p className="py-4 text-[13px] text-[#63635D]">{t('kitchen.nothingBumpedHint')}.</p>
          ) : (
            recallTickets.map((tk) => {
              const minsAgo = tk.latestBumpedAt
                ? Math.max(1, Math.round((now.getTime() - new Date(tk.latestBumpedAt).getTime()) / 60000))
                : 1;
              return (
                <div key={tk.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[14px] font-semibold text-[#282824]">
                      {tk.orderNumber} ·{' '}
                      {tk.tableNumber
                        ? t('common.tableShort', { num: tk.tableNumber })
                        : t('common.takeaway')}
                    </div>
                    <div className="text-[12px] text-[#63635D]">
                      {stationLabel(tk.station, language)} · {t('kitchen.bumpedMinAgo', { min: minsAgo })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRecallTicket(tk)}
                    className="h-11 px-3.5 rounded-lg border border-[#DEDFD8] bg-[#FFFFFF] text-[13px] font-semibold text-[#282824] hover:bg-[#F7F6F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B]"
                  >
                    {t('kitchen.recallBtn')}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </Modal>

      <ItemNoteModal
        open={Boolean(editingNoteTarget)}
        itemName={editingNoteTarget?.line.nameSnapshot || ''}
        initialNote={editingNoteTarget?.line.lineNote || ''}
        initialTags={editingNoteTarget?.line.dietaryTags}
        onClose={() => setEditingNoteTarget(null)}
        onSave={(note, tags) => {
          if (!editingNoteTarget || !onUpdateLineNotes) return;
          onUpdateLineNotes(editingNoteTarget.orderId, editingNoteTarget.line.id, note, tags);
          onShowToast(
            t('itemNote.toastUpdated', { name: editingNoteTarget.line.nameSnapshot }),
            'success'
          );
          setEditingNoteTarget(null);
        }}
      />
    </div>
  );
}

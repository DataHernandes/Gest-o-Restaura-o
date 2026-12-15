import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveNav,
  Customer,
  MenuItem,
  Operator,
  Order,
  OrderLine,
  Route,
  StockChange,
} from './types';
import { registerQuotaErrorHandler, useStorage } from './storage';
import { buildTickets } from './lib/kds';
import { activeScheduledRules } from './lib/discounts';
import { canSend, stockStatus } from './lib/stock';
import { setActiveFormattingCurrency } from './lib/currency';
import { setActiveTimezone } from './lib/time';
import {
  canAccessNav,
  getDefaultNavForRole,
  requiresPinToSwitchOperator,
} from './lib/permissions';
import { useNow } from './hooks/useNow';
import { useI18n } from './i18n/I18nContext';
import { translateNavTitle, translateRole } from './i18n/core';
import { Lock } from 'lucide-react';
import { Navigation } from './components/Navigation';
import { RegisterView } from './components/RegisterView';
import { OrdersView } from './components/OrdersView';
import { KitchenView } from './components/kitchen/KitchenView';
import { TablesView } from './components/TablesView';
import { ReservationsView } from './components/reservations/ReservationsView';
import { MenuView } from './components/MenuView';
import { InventoryView } from './components/inventory/InventoryView';
import { DiscountsView } from './components/discounts/DiscountsView';
import { CustomersView } from './components/CustomersView';
import { ShiftsView } from './components/ShiftsView';
import { SettingsView } from './components/SettingsView';
import { ReceiptModal } from './components/ReceiptModal';
import { ManagerPinDialog } from './components/ManagerPinDialog';
import { Toast, ToastMessage } from './components/Toast';

const Landing = lazy(() =>
  import('./components/landing/Landing').then((m) => ({ default: m.Landing }))
);
const ReportsView = lazy(() =>
  import('./components/reports/ReportsView').then((m) => ({
    default: m.ReportsView,
  }))
);

const NAV_TITLES: Record<ActiveNav, string> = {
  register: 'Register',
  orders: 'Orders',
  kitchen: 'Kitchen display',
  tables: 'Tables',
  reservations: 'Reservations',
  menu: 'Menu',
  inventory: 'Inventory',
  discounts: 'Discounts',
  customers: 'Customers',
  reports: 'Reports',
  shifts: 'Shifts',
  settings: 'Settings',
};

const VALID_NAVS = new Set<ActiveNav>(Object.keys(NAV_TITLES) as ActiveNav[]);

function parseHashRoute(): Route {
  const raw = window.location.hash || '';
  if (raw === '' || raw === '#' || raw === '#/') {
    return { kind: 'landing' };
  }
  const clean = raw.replace(/^#\/?/, '');
  const [pathPart, queryPart] = clean.split('?');
  const seg = pathPart.split('/')[0] as ActiveNav;
  if (VALID_NAVS.has(seg)) {
    const params = new URLSearchParams(queryPart || '');
    return {
      kind: 'app',
      nav: seg,
      zReportToday: seg === 'reports' && params.get('z') === 'today',
    };
  }
  return { kind: 'landing' };
}

export function App() {
  const {
    settings,
    operators,
    activeOperator,
    menuItems,
    categories,
    modifierGroups,
    tables,
    customers,
    orders,
    orderHistory,
    shifts,
    reservations,
    waitlist,
    discountRules,
    stockLog,
    currentShift,
    currentRegisterOrderId,
    storageBytesUsed,
    saveSettings,
    saveOperators,
    setActiveOperatorId,
    setCurrentRegisterOrderId,
    saveMenuItem,
    saveCategory,
    saveCategoriesBatch,
    saveModifierGroup,
    saveTable,
    saveTablesBatch,
    saveOrder,
    createDraftOrder,
    openShift,
    closeShift,
    addCashMovement,
    saveCustomer,
    saveReservation,
    saveWaitlistEntry,
    saveDiscountRule,
    deleteDiscountRule,
    applyStockChanges,
    bumpLines,
    unbumpLines,
    updateOrderLineNotes,
    exportCSV,
    resetAllData,
  } = useStorage();

  const [route, setRoute] = useState<Route>(() => parseHashRoute());
  const now = useNow(30000);

  const [currentOrder, setCurrentOrder] = useState<Order>(() => {
    const byId = currentRegisterOrderId
      ? orders.find((o) => o.id === currentRegisterOrderId)
      : undefined;
    if (byId && byId.serviceStatus !== 'closed' && byId.serviceStatus !== 'canceled') {
      return byId;
    }
    const existingDraft = orders.find((o) => o.serviceStatus === 'draft');
    if (existingDraft) return existingDraft;
    return createDraftOrder('dine_in', 1, 2);
  });

  const { language, t } = useI18n();

  // Keep formatting currency, language locale, and timezone synchronized across all modules
  setActiveFormattingCurrency(settings.currency, language);
  setActiveTimezone(settings.timezone);

  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [pendingSwitchManager, setPendingSwitchManager] = useState<Operator | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (
    message: string,
    type: 'info' | 'success' | 'warning' | 'error' = 'info'
  ) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    registerQuotaErrorHandler(() => {
      showToast(t('appToast.storageFull'), 'error');
    });
    return () => registerQuotaErrorHandler(null);
  }, [language]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (route.kind === 'landing') {
      document.title = t('app.pageTitleLanding');
    } else {
      document.title = t('app.pageTitleSection', {
        section: translateNavTitle(language, route.nav),
      });
    }
    window.scrollTo(0, 0);
    const timer = window.setTimeout(() => {
      document.getElementById('view-title')?.focus({ preventScroll: true });
    }, 20);
    return () => window.clearTimeout(timer);
  }, [route, language, t]);

  const navigateTo = (nav: ActiveNav) => {
    window.location.hash = `#/${nav}`;
  };

  // Keep current order in step with storage
  useEffect(() => {
    if (currentOrder) {
      const match = orders.find((o) => o.id === currentOrder.id);
      if (match) {
        setCurrentOrder(match);
      }
    }
  }, [orders]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUpdateCurrentOrder = (updated: Order) => {
    const saved = saveOrder(updated);
    setCurrentOrder(saved);
    setCurrentRegisterOrderId(saved.id);
  };

  const handleHoldOrder = (order: Order) => {
    saveOrder(order);
    showToast(t('appToast.orderDraftSaved', { orderNum: order.orderNumber }), 'info');
    const newDraft = createDraftOrder('dine_in', null, 2);
    setCurrentOrder(newDraft);
    setCurrentRegisterOrderId(newDraft.id);
  };

  const handleSendOrder = (order: Order, newlySentLines: OrderLine[]): boolean => {
    const check = canSend(
      newlySentLines.map((l) => ({ ...l, sent: false })),
      menuItems
    );
    if (check.ok === false) {
      showToast(
        t('appToast.stockNotEnough', { name: check.itemName, count: check.remaining }),
        'error'
      );
      return false;
    }

    const saved = saveOrder(order);
    setCurrentOrder(saved);
    setCurrentRegisterOrderId(saved.id);

    if (order.type === 'dine_in' && order.tableNumber !== null) {
      const table = tables.find((t) => t.number === order.tableNumber);
      if (table && table.status !== 'seated') {
        saveTable({
          ...table,
          status: 'seated',
          currentOrderId: order.id,
          currentGuestCount: order.guestCount,
          seatedAt: table.seatedAt || new Date().toISOString(),
        });
      }
    }

    const menuMap = new Map<string, MenuItem>(menuItems.map((m) => [m.id, m]));
    const stockChanges: StockChange[] = [];
    const deductedByItem = new Map<string, number>();

    for (const line of newlySentLines) {
      const m = menuMap.get(line.menuItemId);
      if (!m || !m.trackStock) continue;
      deductedByItem.set(m.id, (deductedByItem.get(m.id) || 0) + line.quantity);
      stockChanges.push({
        menuItemId: m.id,
        change: -line.quantity,
        reason: 'sale',
        note: order.orderNumber,
      });
    }

    if (stockChanges.length > 0) {
      applyStockChanges(stockChanges);
      for (const [itemId, qty] of deductedByItem.entries()) {
        const m = menuMap.get(itemId);
        if (!m) continue;
        const nextQty = Math.max(0, m.stockOnHand - qty);
        if (nextQty === 0 && m.stockOnHand > 0) {
          showToast(t('appToast.itemAuto86d', { name: m.name }), 'warning');
        } else if (nextQty > 0 && nextQty <= m.lowStockAt && m.stockOnHand > m.lowStockAt) {
          showToast(t('appToast.itemLowStock', { name: m.name, count: nextQty }), 'warning');
        }
      }
    }

    return true;
  };

  const handleCloseOrder = (order: Order) => {
    const nowIso = new Date().toISOString();
    const closedOrder: Order = {
      ...order,
      serviceStatus: 'closed',
      closedAt: nowIso,
      timeline: [
        ...order.timeline,
        {
          timestamp: nowIso,
          description: 'Order closed and finalized',
          operatorName: activeOperator.name,
        },
      ],
    };
    saveOrder(closedOrder);

    if (order.type === 'dine_in' && order.tableNumber !== null) {
      const table = tables.find((t) => t.number === order.tableNumber);
      if (table) {
        saveTable({
          ...table,
          status: 'needs_cleaning',
          currentOrderId: null,
          currentGuestCount: null,
          seatedAt: null,
        });
      }
    }

    showToast(t('appToast.orderClosed', { orderNum: order.orderNumber }), 'success');
    const newDraft = createDraftOrder('dine_in', null, 2);
    setCurrentOrder(newDraft);
    setCurrentRegisterOrderId(newDraft.id);
  };

  const handleSelectOrderForRegister = (order: Order) => {
    setCurrentOrder(order);
    setCurrentRegisterOrderId(order.id);
    navigateTo('register');
  };

  const handleSeatParty = (params: {
    tableNumber: number;
    guestCount: number;
    customerId: string | null;
    customerName: string | null;
    reservationId?: string;
    waitlistId?: string;
  }) => {
    const table = tables.find((t) => t.number === params.tableNumber);
    if (!table || table.status !== 'available') {
      showToast(t('appToast.tableOccupied', { num: params.tableNumber }), 'error');
      return;
    }

    const customer = params.customerId
      ? customers.find((c) => c.id === params.customerId) || null
      : null;

    const draft = createDraftOrder(
      'dine_in',
      params.tableNumber,
      params.guestCount,
      customer,
      params.reservationId || null
    );
    if (!customer && params.customerName) {
      draft.customerName = params.customerName;
    }
    const savedOrder = saveOrder(draft);
    const nowIso = new Date().toISOString();

    saveTable({
      ...table,
      status: 'seated',
      currentOrderId: savedOrder.id,
      currentGuestCount: params.guestCount,
      seatedAt: nowIso,
    });

    if (params.reservationId) {
      const res = reservations.find((r) => r.id === params.reservationId);
      if (res) {
        saveReservation({
          ...res,
          status: 'seated',
          seatedAt: nowIso,
          tableId: table.id,
          orderId: savedOrder.id,
        });
      }
    }

    if (params.waitlistId) {
      const wl = waitlist.find((w) => w.id === params.waitlistId);
      if (wl) {
        saveWaitlistEntry({
          ...wl,
          status: 'seated',
          seatedAt: nowIso,
          tableId: table.id,
        });
      }
    }

    setCurrentOrder(savedOrder);
    setCurrentRegisterOrderId(savedOrder.id);
    navigateTo('register');
    showToast(
      t('appToast.partySeated', {
        name: params.customerName || t('common.walkIn'),
        count: params.guestCount,
        num: params.tableNumber,
      }),
      'success'
    );
  };

  const handleStartOrderForCustomer = (customer: Customer) => {
    const newDraft = createDraftOrder('dine_in', null, 2, customer, null);
    const saved = saveOrder(newDraft);
    setCurrentOrder(saved);
    setCurrentRegisterOrderId(saved.id);
    navigateTo('register');
    showToast(t('appToast.startedOrderFor', { name: customer.name }), 'info');
  };

  const handleBumpLines = (orderId: string, lineIds: string[]) => {
    const readyOrder = bumpLines(orderId, lineIds);
    if (readyOrder) {
      const target =
        readyOrder.type === 'dine_in' && readyOrder.tableNumber !== null
          ? t('common.tableShort', { num: readyOrder.tableNumber })
          : t('common.takeaway');
      showToast(
        t('appToast.ticketReadyForPass', { orderNum: readyOrder.orderNumber, target }),
        'success'
      );
    }
  };

  const kdsTicketSets = useMemo(
    () => buildTickets(orders, menuItems),
    [orders, menuItems]
  );

  const announcedKdsTicketIdsRef = useRef<Set<string> | null>(null);
  if (announcedKdsTicketIdsRef.current === null) {
    announcedKdsTicketIdsRef.current = new Set([
      ...kdsTicketSets.activeTickets.map((t) => t.id),
      ...kdsTicketSets.recallTickets.map((t) => t.id),
    ]);
  }

  const activeTicketsCount = kdsTicketSets.activeTickets.length;

  const openOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.serviceStatus !== 'closed' &&
          o.serviceStatus !== 'canceled' &&
          o.serviceStatus !== 'draft'
      ).length,
    [orders]
  );

  const waitlistCount = useMemo(
    () => waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified').length,
    [waitlist]
  );

  const inventoryAlertCount = useMemo(
    () =>
      menuItems.filter(
        (m) => !m.archived && m.trackStock && (stockStatus(m) === 'low' || stockStatus(m) === 'out')
      ).length,
    [menuItems]
  );

  const happyHourLive = useMemo(
    () => activeScheduledRules(discountRules, now).length > 0,
    [discountRules, now]
  );

  if (route.kind === 'landing') {
    return (
      <Suspense fallback={null}>
        <Landing
          orderHistory={orderHistory}
          orders={orders}
          menuItems={menuItems}
          categories={categories}
          shifts={shifts}
          settings={settings}
          onNavigate={navigateTo}
        />
      </Suspense>
    );
  }

  const handleRequestSelectOperator = (opId: string) => {
    const target = operators.find((o) => o.id === opId);
    if (!target || target.id === activeOperator.id) return;
    if (requiresPinToSwitchOperator(activeOperator, target)) {
      setPendingSwitchManager(target);
      return;
    }
    setActiveOperatorId(target.id);
    if (route.kind === 'app' && !canAccessNav(target.role, route.nav)) {
      navigateTo(getDefaultNavForRole(target.role));
    }
  };

  const hasNavAccess =
    route.kind === 'app' ? canAccessNav(activeOperator.role, route.nav) : true;
  const firstActiveManager = operators.find(
    (op) => op.active && op.role === 'manager'
  );

  return (
    <div className="min-h-screen flex bg-[#F7F6F3] text-[#282824] font-sans antialiased selection:bg-[#EDF3E4] selection:text-[#3D580B]">
      <Navigation
        activeNav={route.nav}
        onSelectNav={navigateTo}
        restaurantName={settings.name}
        operators={operators}
        activeOperator={activeOperator}
        onSelectOperator={handleRequestSelectOperator}
        currentShift={currentShift}
        openOrdersCount={openOrdersCount}
        activeTicketsCount={activeTicketsCount}
        waitlistCount={waitlistCount}
        inventoryAlertCount={inventoryAlertCount}
        happyHourLive={happyHourLive}
      >
        <div className="flex-1 flex flex-col h-[calc(100vh-56px)] overflow-hidden">
          {!hasNavAccess && (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-white rounded-xl border border-[#DEDFD8] p-6 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#FDECEC] text-[#AD3030] flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <h1 id="view-title" tabIndex={-1} className="font-serif font-semibold text-[22px] text-[#282824] focus:outline-none">
                  {t('access.restrictedTitle')}
                </h1>
                <p className="text-[14px] text-[#63635D]">
                  {t('access.restrictedBody', {
                    name: activeOperator.name,
                    role: translateRole(language, activeOperator.role),
                    section: translateNavTitle(language, route.nav),
                  })}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigateTo(getDefaultNavForRole(activeOperator.role))}
                    className="h-11 px-4 rounded-lg bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609]"
                  >
                    {t('access.backToRegister')}
                  </button>
                  {firstActiveManager && (
                    <button
                      type="button"
                      onClick={() => setPendingSwitchManager(firstActiveManager)}
                      className="h-11 px-4 rounded-lg border border-[#DEDFD8] bg-white text-[#282824] text-[14px] font-semibold hover:bg-[#F7F6F3]"
                    >
                      {t('access.switchManagerPrompt', { name: firstActiveManager.name })}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {hasNavAccess && route.nav === 'register' && (
            <RegisterView
              currentOrder={currentOrder}
              menuItems={menuItems}
              categories={categories}
              modifierGroups={modifierGroups}
              tables={tables}
              customers={customers}
              operators={operators}
              activeOperator={activeOperator}
              settings={settings}
              currentShift={currentShift}
              discountRules={discountRules}
              onSaveSettings={saveSettings}
              onUpdateOrder={handleUpdateCurrentOrder}
              onHoldOrder={handleHoldOrder}
              onSendOrder={handleSendOrder}
              onCloseOrder={handleCloseOrder}
              onOpenReceipt={(ord) => setReceiptOrder(ord)}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'orders' && (
            <OrdersView
              orders={orders}
              operators={operators}
              settings={settings}
              activeOperator={activeOperator}
              currentShift={currentShift}
              onSelectOrderForRegister={handleSelectOrderForRegister}
              onUpdateOrder={(ord) => saveOrder(ord)}
              onOpenReceipt={(ord) => setReceiptOrder(ord)}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'kitchen' && (
            <KitchenView
              orders={orders}
              menuItems={menuItems}
              modifierGroups={modifierGroups}
              settings={settings}
              announcedTicketIdsRef={announcedKdsTicketIdsRef}
              onSaveSettings={saveSettings}
              onBumpLines={handleBumpLines}
              onUnbumpLines={unbumpLines}
              onUpdateLineNotes={updateOrderLineNotes}
              onShowToast={showToast}
              onNavigateRegister={() => navigateTo('register')}
            />
          )}

          {hasNavAccess && route.nav === 'tables' && (
            <TablesView
              tables={tables}
              orders={orders}
              reservations={reservations}
              activeOperator={activeOperator}
              settings={settings}
              onUpdateTable={(t) => saveTable(t)}
              onUpdateTablesBatch={(batch) => saveTablesBatch(batch)}
              onUpdateOrder={(ord) => saveOrder(ord)}
              onSeatParty={handleSeatParty}
              onOpenOrderInRegister={handleSelectOrderForRegister}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'reservations' && (
            <ReservationsView
              reservations={reservations}
              waitlist={waitlist}
              tables={tables}
              customers={customers}
              orders={orders}
              onSaveReservation={saveReservation}
              onSaveWaitlistEntry={saveWaitlistEntry}
              onSeatParty={handleSeatParty}
              onOpenOrder={handleSelectOrderForRegister}
              onOpenCustomer={() => navigateTo('customers')}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'menu' && (
            <MenuView
              menuItems={menuItems}
              categories={categories}
              modifierGroups={modifierGroups}
              onSaveMenuItem={(item) => saveMenuItem(item)}
              onSaveCategory={(cat) => saveCategory(cat)}
              onSaveCategoriesBatch={(batch) => saveCategoriesBatch(batch)}
              onSaveModifierGroup={(group) => saveModifierGroup(group)}
              onApplyStockChanges={applyStockChanges}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'inventory' && (
            <InventoryView
              menuItems={menuItems}
              stockLog={stockLog}
              onApplyStockChanges={applyStockChanges}
              onSaveMenuItem={saveMenuItem}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'discounts' && (
            <DiscountsView
              discountRules={discountRules}
              categories={categories}
              menuItems={menuItems}
              orders={orders}
              orderHistory={orderHistory}
              settings={settings}
              onSaveRule={saveDiscountRule}
              onDeleteRule={deleteDiscountRule}
              onSaveSettings={saveSettings}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'customers' && (
            <CustomersView
              customers={customers}
              orders={orders}
              onSaveCustomer={(c) => saveCustomer(c)}
              onStartOrderForCustomer={handleStartOrderForCustomer}
              onViewOrderDetail={(ord) => setReceiptOrder(ord)}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'reports' && (
            <Suspense fallback={null}>
              <ReportsView
                orders={orders}
                orderHistory={orderHistory}
                shifts={shifts}
                menuItems={menuItems}
                categories={categories}
                settings={settings}
                initialZOpen={Boolean(route.zReportToday)}
              />
            </Suspense>
          )}

          {hasNavAccess && route.nav === 'shifts' && (
            <ShiftsView
              shifts={shifts}
              currentShift={currentShift}
              activeOperator={activeOperator}
              orders={orders}
              onOpenShift={(float, notes) => openShift(float, notes)}
              onCloseShift={(counted, notes) => closeShift(counted, notes)}
              onAddCashMovement={(type, amount, reason) =>
                addCashMovement(type, amount, reason)
              }
              onOpenOrderInRegister={handleSelectOrderForRegister}
              onViewOrders={() => navigateTo('orders')}
              onShowToast={showToast}
            />
          )}

          {hasNavAccess && route.nav === 'settings' && (
            <SettingsView
              settings={settings}
              operators={operators}
              storageBytesUsed={storageBytesUsed}
              onSaveSettings={(s) => saveSettings(s)}
              onSaveOperators={(ops) => saveOperators(ops)}
              onExportCSV={(type) => exportCSV(type)}
              onResetDemoData={() => {
                const seed = resetAllData();
                const seedTickets = buildTickets(seed.orders, seed.menuItems);
                announcedKdsTicketIdsRef.current = new Set([
                  ...seedTickets.activeTickets.map((t) => t.id),
                  ...seedTickets.recallTickets.map((t) => t.id),
                ]);
                const l6 = seed.orders.find((o) => o.id === seed.currentRegisterOrderId);
                if (l6) setCurrentOrder(l6);
                showToast(t('appToast.demoRestored'), 'success');
              }}
              onShowToast={showToast}
            />
          )}
        </div>
      </Navigation>

      <ReceiptModal
        isOpen={receiptOrder !== null}
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />

      <ManagerPinDialog
        open={Boolean(pendingSwitchManager)}
        actionSummary={
          pendingSwitchManager
            ? t('access.switchManagerPrompt', { name: pendingSwitchManager.name })
            : ''
        }
        operators={operators}
        targetOperator={pendingSwitchManager}
        onApprove={() => {
          if (pendingSwitchManager) {
            setActiveOperatorId(pendingSwitchManager.id);
          }
          setPendingSwitchManager(null);
        }}
        onCancel={() => setPendingSwitchManager(null)}
      />

      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}

export default App;

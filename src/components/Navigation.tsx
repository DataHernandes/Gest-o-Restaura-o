import React, { useState } from 'react';
import { ActiveNav, Operator, Shift } from '../types';
import { useNow } from '../hooks/useNow';
import { formatClock, formatDateFull } from '../lib/time';
import { canAccessNav, requiresPinToSwitchOperator } from '../lib/permissions';
import { useI18n } from '../i18n/I18nContext';
import { translateRole } from '../i18n/core';
import { TranslationKey } from '../i18n/locales/en';
import { LanguageSelector } from './LanguageSelector';
import {
  BadgePercent,
  Boxes,
  CalendarClock,
  ChartColumn,
  ChefHat,
  ChevronDown,
  Clock,
  Grid2x2,
  Lock,
  Menu as HamburgerIcon,
  ReceiptText,
  Settings as SettingsIcon,
  SquareAsterisk,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';

interface NavigationProps {
  activeNav: ActiveNav;
  onSelectNav: (nav: ActiveNav) => void;
  restaurantName?: string;
  operators: Operator[];
  activeOperator: Operator;
  onSelectOperator: (operatorId: string) => void;
  currentShift: Shift | undefined;
  openOrdersCount?: number;
  activeTicketsCount?: number;
  waitlistCount?: number;
  inventoryAlertCount?: number;
  happyHourLive?: boolean;
  children?: React.ReactNode;
}

interface NavItemDef {
  id: ActiveNav;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ titleKey: TranslationKey; items: NavItemDef[] }> = [
  {
    titleKey: 'nav.groupService',
    items: [
      { id: 'register', labelKey: 'nav.register', icon: SquareAsterisk },
      { id: 'orders', labelKey: 'nav.orders', icon: ReceiptText },
      { id: 'kitchen', labelKey: 'nav.kitchen', icon: ChefHat },
      { id: 'tables', labelKey: 'nav.tables', icon: Grid2x2 },
      { id: 'reservations', labelKey: 'nav.reservations', icon: CalendarClock },
    ],
  },
  {
    titleKey: 'nav.groupBackOffice',
    items: [
      { id: 'menu', labelKey: 'nav.menu', icon: UtensilsCrossed },
      { id: 'inventory', labelKey: 'nav.inventory', icon: Boxes },
      { id: 'discounts', labelKey: 'nav.discounts', icon: BadgePercent },
      { id: 'customers', labelKey: 'nav.customers', icon: Users },
    ],
  },
  {
    titleKey: 'nav.groupManage',
    items: [
      { id: 'reports', labelKey: 'nav.reports', icon: ChartColumn },
      { id: 'shifts', labelKey: 'nav.shifts', icon: Clock },
      { id: 'settings', labelKey: 'nav.settings', icon: SettingsIcon },
    ],
  },
];

export function Navigation({
  activeNav,
  onSelectNav,
  restaurantName = 'Counter Bistro',
  operators,
  activeOperator,
  onSelectOperator,
  currentShift,
  openOrdersCount = 0,
  activeTicketsCount = 0,
  waitlistCount = 0,
  inventoryAlertCount = 0,
  happyHourLive = false,
  children,
}: NavigationProps) {
  const { language, t } = useI18n();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [operatorDropdownOpen, setOperatorDropdownOpen] = useState(false);
  const now = useNow(30000);

  const currentDateFormatted = formatDateFull(now, language);

  const handleNavClick = (nav: ActiveNav) => {
    onSelectNav(nav);
    setMobileDrawerOpen(false);
  };

  const getBadge = (id: ActiveNav) => {
    if (id === 'orders' && openOrdersCount > 0) {
      return {
        count: openOrdersCount,
        aria: t('nav.badgeOpenOrders', { count: openOrdersCount }),
        cls: 'bg-[#3D580B] text-white',
        dotCls: 'bg-[#3D580B]',
      };
    }
    if (id === 'kitchen' && activeTicketsCount > 0) {
      return {
        count: activeTicketsCount,
        aria: t('nav.badgeActiveTickets', { count: activeTicketsCount }),
        cls: 'bg-[#3D580B] text-white',
        dotCls: 'bg-[#3D580B]',
      };
    }
    if (id === 'reservations' && waitlistCount > 0) {
      return {
        count: waitlistCount,
        aria: t('nav.badgeWaitlist', { count: waitlistCount }),
        cls: 'bg-[#3D580B] text-white',
        dotCls: 'bg-[#3D580B]',
      };
    }
    if (id === 'inventory' && inventoryAlertCount > 0) {
      return {
        count: inventoryAlertCount,
        aria: t('nav.badgeInventoryAlerts', { count: inventoryAlertCount }),
        cls: 'bg-[#FFF2D1] text-[#825400] border border-[#825400]/40',
        dotCls: 'bg-[#825400]',
      };
    }
    if (id === 'discounts' && happyHourLive) {
      return {
        count: null,
        aria: t('nav.badgeHappyHourLive'),
        cls: 'bg-[#3D580B]',
        dotCls: 'bg-[#3D580B]',
      };
    }
    return null;
  };

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccessNav(activeOperator.role, item.id)),
  })).filter((group) => group.items.length > 0);

  const renderNavItems = (isDrawer: boolean) =>
    visibleGroups.map((group, gIdx) => (
      <div key={group.titleKey} className={gIdx > 0 ? 'mt-1' : ''}>
        {isDrawer ? (
          <div className="px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#63635D]">
            {t(group.titleKey)}
          </div>
        ) : (
          <>
            <div className="hidden lg:block px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#63635D]">
              {t(group.titleKey)}
            </div>
            {gIdx > 0 && (
              <div className="hidden md:block lg:hidden w-6 h-px bg-[#DEDFD8] mx-auto my-2" />
            )}
          </>
        )}

        <div className="flex flex-col gap-0.5">
          {group.items.map((item) => {
            const Icon = item.icon;
            const isSelected = activeNav === item.id;
            const badge = getBadge(item.id);
            const itemLabel = t(item.labelKey);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={!isDrawer ? itemLabel : undefined}
                aria-current={isSelected ? 'page' : undefined}
                className={`h-[44px] w-full rounded-md flex items-center px-3 gap-3 transition-colors relative text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] ${
                  isSelected
                    ? 'bg-[#EDF3E4] text-[#3D580B] font-semibold'
                    : 'text-[#282824] hover:bg-[#F7F6F3] font-normal'
                }`}
              >
                {isSelected && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#3D580B] rounded-r" />
                )}
                <span className="relative shrink-0">
                  <Icon
                    className={`w-5 h-5 ${
                      isSelected ? 'text-[#3D580B]' : 'text-[#63635D]'
                    }`}
                  />
                  {!isDrawer && badge && (
                    <span
                      aria-hidden="true"
                      className={`hidden md:block lg:hidden absolute -top-1 -right-1 w-2 h-2 rounded-full ${badge.dotCls}`}
                    />
                  )}
                </span>

                <span
                  className={`text-[14px] truncate leading-none ${
                    isDrawer ? 'inline' : 'md:hidden lg:inline'
                  }`}
                >
                  {itemLabel}
                </span>

                {badge && badge.count !== null && (
                  <span
                    aria-label={badge.aria}
                    className={`${
                      isDrawer ? 'inline-flex' : 'hidden lg:inline-flex'
                    } ml-auto text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      badge.cls
                    }`}
                  >
                    {badge.count}
                  </span>
                )}

                {badge && badge.count === null && (
                  <span
                    aria-label={badge.aria}
                    className={`${
                      isDrawer ? 'inline-block' : 'hidden lg:inline-block'
                    } ml-auto w-1.5 h-1.5 rounded-full bg-[#3D580B]`}
                  />
                )}

                {!isDrawer && (
                  <span className="hidden md:inline lg:hidden sr-only">
                    {itemLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    ));

  return (
    <div className="flex-1 flex flex-col w-full h-screen overflow-hidden">
      {/* 56px Top Bar */}
      <header className="h-[56px] bg-[#FFFFFF] border-b border-[#DEDFD8] px-3 sm:px-4 flex items-center justify-between gap-2 z-20 shrink-0 select-none no-print">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="md:hidden w-11 h-11 -ml-1.5 rounded-lg text-[#282824] hover:bg-[#F7F6F3] flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B]"
            aria-label={t('nav.openMenu')}
          >
            <HamburgerIcon className="w-5 h-5 text-[#282824]" />
          </button>

          <a
            href="#/"
            aria-label={t('nav.backToOverview', { name: restaurantName })}
            className="flex flex-col min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] focus-visible:ring-offset-2"
          >
            <span className="font-semibold text-[16px] sm:text-[17px] leading-tight text-[#282824] tracking-tight font-serif truncate max-w-[130px] sm:max-w-none">
              {restaurantName}
            </span>
            <span className="hidden sm:block text-[11px] leading-none text-[#63635D]">
              {t('nav.subtitle')}
            </span>
          </a>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F7F6F3] border border-[#DEDFD8] text-[12px]">
            <span
              className={`w-2 h-2 rounded-full ${
                currentShift && currentShift.status === 'open'
                  ? 'bg-[#256044]'
                  : 'bg-[#AD3030]'
              }`}
            />
            <span className="font-medium text-[#282824]">
              {currentShift && currentShift.status === 'open'
                ? t('nav.shiftOpen')
                : t('nav.shiftClosed')}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[12px] text-[#63635D] tabular-nums">
            <span>{formatClock(now, language)}</span>
            <span>·</span>
            <span>{currentDateFormatted}</span>
          </div>

          <LanguageSelector variant="app" />

          {/* Operator Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOperatorDropdownOpen(!operatorDropdownOpen)}
              className="h-[40px] sm:h-[44px] px-2 sm:px-2.5 rounded-md bg-[#F7F6F3] border border-[#DEDFD8] text-[#282824] text-[13px] font-medium flex items-center gap-1.5 sm:gap-2 hover:bg-[#ecebe6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B]"
              aria-expanded={operatorDropdownOpen}
              aria-haspopup="true"
              aria-label={`${t('nav.switchOperator')}: ${activeOperator.name}`}
            >
              <span className="w-6 h-6 rounded-full bg-[#3D580B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {activeOperator.initials}
              </span>
              <span className="hidden sm:inline">{activeOperator.name}</span>
              <ChevronDown className="w-4 h-4 text-[#63635D]" />
            </button>

            {operatorDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setOperatorDropdownOpen(false)}
                />
                <div
                  className="absolute right-0 mt-1.5 w-52 bg-white rounded-lg border border-[#DEDFD8] py-1 z-40"
                  style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#63635D] border-b border-[#DEDFD8]">
                    {t('nav.switchOperator')}
                  </div>
                  {operators
                    .filter((o) => o.active)
                    .map((op) => {
                      const needsPin = requiresPinToSwitchOperator(activeOperator, op);
                      return (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => {
                            onSelectOperator(op.id);
                            setOperatorDropdownOpen(false);
                          }}
                          className={`w-full min-h-[44px] px-3 py-2 text-left text-[13px] flex items-center gap-2.5 hover:bg-[#F7F6F3] ${
                            op.id === activeOperator.id
                              ? 'bg-[#EDF3E4]/60 text-[#3D580B] font-semibold'
                              : 'text-[#282824]'
                          }`}
                        >
                          <span className="w-6 h-6 rounded-full bg-[#282824] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {op.initials}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{op.name}</div>
                            <div className="text-[11px] text-[#63635D]">
                              {translateRole(language, op.role)}
                            </div>
                          </div>
                          {needsPin && (
                            <Lock
                              className="w-3.5 h-3.5 text-[#63635D] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop & Tablet Sidebar */}
        <aside className="hidden md:flex flex-col md:w-[72px] lg:w-[200px] bg-[#FFFFFF] border-r border-[#DEDFD8] py-2 px-2 shrink-0 overflow-y-auto no-print">
          <nav className="flex-1 flex flex-col" aria-label={t('nav.groupService')}>
            {renderNavItems(false)}
          </nav>
        </aside>

        {/* Main View Container */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#F7F6F3]">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden no-print flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            className="relative w-[260px] bg-[#FFFFFF] h-full flex flex-col z-50 p-3 overflow-y-auto"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center justify-between pb-3 mb-1 border-b border-[#DEDFD8]">
              <span className="font-semibold text-[18px] text-[#282824] font-serif">
                {restaurantName}
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-11 h-11 rounded-lg text-[#63635D] hover:bg-[#F7F6F3] flex items-center justify-center"
                aria-label={t('nav.closeMenu')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 flex flex-col" aria-label={t('nav.groupService')}>
              {renderNavItems(true)}
            </nav>
            <LanguageSelector
              variant="settings"
              className="pt-4 mt-4 border-t border-[#DEDFD8]"
            />
          </div>
        </div>
      )}
    </div>
  );
}

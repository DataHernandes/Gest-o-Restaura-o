import { ActiveNav, Operator } from '../types';

export type OperatorRole = Operator['role'];

export type RestrictedAction =
  | 'void_sent_item'
  | 'comp_item'
  | 'high_discount'
  | 'refund_order'
  | 'cancel_order'
  | 'manage_shifts';

const ALLOWED_NAVS_BY_ROLE: Record<OperatorRole, ActiveNav[]> = {
  manager: [
    'register',
    'orders',
    'kitchen',
    'tables',
    'reservations',
    'menu',
    'inventory',
    'discounts',
    'customers',
    'reports',
    'shifts',
    'settings',
  ],
  cashier: [
    'register',
    'orders',
    'tables',
    'reservations',
    'customers',
    'shifts',
  ],
  server: [
    'register',
    'orders',
    'kitchen',
    'tables',
    'reservations',
    'customers',
  ],
};

const DIRECT_ACTIONS_BY_ROLE: Record<OperatorRole, Set<RestrictedAction>> = {
  manager: new Set([
    'void_sent_item',
    'comp_item',
    'high_discount',
    'refund_order',
    'cancel_order',
    'manage_shifts',
  ]),
  cashier: new Set(['manage_shifts']),
  server: new Set(),
};

export function getAllowedNavs(role: OperatorRole): ActiveNav[] {
  return ALLOWED_NAVS_BY_ROLE[role] || ALLOWED_NAVS_BY_ROLE.server;
}

export function canAccessNav(role: OperatorRole, nav: ActiveNav): boolean {
  return getAllowedNavs(role).includes(nav);
}

export function getDefaultNavForRole(role: OperatorRole): ActiveNav {
  const allowed = getAllowedNavs(role);
  return allowed[0] || 'register';
}

export function canPerformAction(role: OperatorRole, action: RestrictedAction): boolean {
  return (DIRECT_ACTIONS_BY_ROLE[role] || DIRECT_ACTIONS_BY_ROLE.server).has(action);
}

export function requiresPinToSwitchOperator(
  currentOperator: Pick<Operator, 'role'>,
  targetOperator: Pick<Operator, 'role'>
): boolean {
  return currentOperator.role !== 'manager' && targetOperator.role === 'manager';
}

export interface PermissionMatrixEntry {
  id: string;
  manager: 'allowed' | 'pin';
  cashier: 'allowed' | 'pin' | 'denied';
  server: 'allowed' | 'pin' | 'denied';
}

export const PERMISSION_MATRIX: PermissionMatrixEntry[] = [
  { id: 'registerOrders', manager: 'allowed', cashier: 'allowed', server: 'allowed' },
  { id: 'kitchenDisplay', manager: 'allowed', cashier: 'denied', server: 'allowed' },
  { id: 'tablesReservations', manager: 'allowed', cashier: 'allowed', server: 'allowed' },
  { id: 'shiftsDrawer', manager: 'allowed', cashier: 'allowed', server: 'denied' },
  { id: 'voidCompRefund', manager: 'allowed', cashier: 'pin', server: 'pin' },
  { id: 'menuInventoryDiscounts', manager: 'allowed', cashier: 'denied', server: 'denied' },
  { id: 'reportsSettings', manager: 'allowed', cashier: 'denied', server: 'denied' },
];

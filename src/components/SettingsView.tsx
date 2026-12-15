import { useState } from 'react';
import { RestaurantSettings, Operator } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { translateRole } from '../i18n/core';
import { LanguageSelector } from './LanguageSelector';
import {
  Building2,
  Percent,
  Receipt,
  Users,
  Database,
  Download,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

interface SettingsViewProps {
  settings: RestaurantSettings;
  operators: Operator[];
  storageBytesUsed: number;
  onSaveSettings: (settings: RestaurantSettings) => void;
  onSaveOperators: (operators: Operator[]) => void;
  onExportCSV: (type: 'orders' | 'history' | 'payments' | 'shifts' | 'menu' | 'customers') => void;
  onResetDemoData: () => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error' | 'info') => void;
}

export function SettingsView({
  settings,
  operators,
  storageBytesUsed,
  onSaveSettings,
  onSaveOperators,
  onExportCSV,
  onResetDemoData,
  onShowToast,
}: SettingsViewProps) {
  const { language, locale, t } = useI18n();

  // Local form state for settings
  const [name, setName] = useState(settings.restaurantName || settings.name || 'Counter Bistro');
  const [address, setAddress] = useState(settings.address || '');
  const [phone, setPhone] = useState(settings.phone || '');
  const [taxRatePercent, setTaxRatePercent] = useState(settings.taxRatePercent.toString());
  const [serviceChargeEnabled, setServiceChargeEnabled] = useState(settings.serviceChargeEnabled);
  const [serviceChargePercent, setServiceChargePercent] = useState(settings.serviceChargePercent.toString());
  const [receiptHeader, setReceiptHeader] = useState(settings.receiptHeader || '');
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter || '');
  const [receiptTaxId, setReceiptTaxId] = useState(settings.receiptTaxId || '');
  const [kdsWarnMinutes, setKdsWarnMinutes] = useState(String(settings.kdsWarnMinutes ?? 8));
  const [kdsLateMinutes, setKdsLateMinutes] = useState(String(settings.kdsLateMinutes ?? 15));
  const [kdsError, setKdsError] = useState('');
  const [registerTileStyle, setRegisterTileStyle] = useState<'photo' | 'compact'>(
    settings.registerTileStyle ?? 'photo'
  );

  // Operator modal state
  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  const [editingOp, setEditingOp] = useState<Operator | null>(null);
  const [opName, setOpName] = useState('');
  const [opRole, setOpRole] = useState<'manager' | 'server' | 'cashier'>('server');
  const [opPin, setOpPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');

  // Reset confirmation state
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Save Settings handler
  const handleSaveAllSettings = () => {
    const parsedTax = parseFloat(taxRatePercent);
    const parsedSC = parseFloat(serviceChargePercent);
    const parsedWarn = parseInt(kdsWarnMinutes, 10);
    const parsedLate = parseInt(kdsLateMinutes, 10);

    if (!Number.isFinite(parsedTax) || parsedTax < 0 || parsedTax > 100) {
      onShowToast(t('settings.errTax'), 'error');
      return;
    }

    if (!Number.isFinite(parsedSC) || parsedSC < 0 || parsedSC > 100) {
      onShowToast('Service charge must be between 0 and 100%.', 'error');
      return;
    }

    if (isNaN(parsedWarn) || parsedWarn < 1 || parsedWarn > 60 || isNaN(parsedLate) || parsedLate <= parsedWarn) {
      setKdsError(t('settings.errKdsRange'));
      return;
    }
    setKdsError('');

    const updated: RestaurantSettings = {
      ...settings,
      name: name.trim() || 'Counter Bistro',
      restaurantName: name.trim() || 'Counter Bistro',
      address: address.trim(),
      phone: phone.trim(),
      taxRatePercent: parsedTax,
      serviceChargeEnabled,
      serviceChargePercent: parsedSC,
      receiptHeader: receiptHeader.trim(),
      receiptFooter: receiptFooter.trim(),
      receiptTaxId: receiptTaxId.trim(),
      kdsWarnMinutes: parsedWarn,
      kdsLateMinutes: parsedLate,
      registerTileStyle,
    };

    onSaveSettings(updated);
    onShowToast(t('settings.toastSaved'), 'success');
  };

  // Add / Edit Operator
  const handleOpenOpModal = (op?: Operator) => {
    if (op) {
      setEditingOp(op);
      setOpName(op.name);
      setOpRole(op.role || 'server');
      setOpPin(op.pin || '');
    } else {
      setEditingOp(null);
      setOpName('');
      setOpRole('server');
      setOpPin('');
    }
    setPinError('');
    setShowPin(false);
    setIsOpModalOpen(true);
  };

  const handleSaveOperator = () => {
    if (!opName.trim()) {
      onShowToast(t('settings.errOpName'), 'error');
      return;
    }
    if (!/^\d{4}$/.test(opPin.trim())) {
      setPinError(t('settings.errOpPin'));
      return;
    }
    setPinError('');

    const words = opName.trim().split(/\s+/);
    const initials = words.length > 1
      ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
      : opName.trim().slice(0, 2).toUpperCase();

    let updated: Operator[];
    if (editingOp) {
      updated = operators.map((o) =>
        o.id === editingOp.id
          ? { ...o, name: opName.trim(), initials, role: opRole, pin: opPin.trim() }
          : o
      );
    } else {
      const newOp: Operator = {
        id: `op-${Date.now()}`,
        name: opName.trim(),
        initials,
        role: opRole,
        pin: opPin.trim(),
        active: true,
      };
      updated = [...operators, newOp];
    }

    onSaveOperators(updated);
    setIsOpModalOpen(false);
    onShowToast(t('settings.toastOpSaved', { name: opName }), 'success');
  };

  const handleDeleteOperator = (opId: string) => {
    if (operators.length <= 1) {
      onShowToast(t('settings.errLastOp'), 'error');
      return;
    }
    const updated = operators.filter((o) => o.id !== opId);
    onSaveOperators(updated);
    onShowToast(t('settings.toastOpRemoved'), 'info');
  };

  return (
    <div className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="flex justify-between items-center gap-3 pb-4 border-b border-[#DEDFD8]">
        <div>
          <h1 id="view-title" tabIndex={-1} className="text-[24px] font-semibold text-[#282824] leading-tight focus:outline-none">
            {t('settings.title')}
          </h1>
          <p className="text-[13px] text-[#63635D] mt-0.5">
            {t('settings.subtitle')}
          </p>
        </div>

        <button
          onClick={handleSaveAllSettings}
          className="h-[40px] px-5 rounded-md bg-[#3D580B] text-white text-[13px] font-semibold hover:bg-[#314609] transition-colors shrink-0"
        >
          {t('common.saveChanges')}
        </button>
      </div>

      <div className="my-6 flex flex-col gap-8">
        {/* 1. Restaurant Identity */}
        <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#DEDFD8]">
            <Building2 className="w-5 h-5 text-[#3D580B]" />
            <h2 className="text-[17px] font-bold text-[#282824]">
              {t('settings.sectionIdentity')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div>
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.restaurantName')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px]"
              />
            </div>

            <div>
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.phoneNumber')}
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.address')}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px]"
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('settings.currency')}
                </label>
                <input
                  type="text"
                  disabled
                  value={t('settings.currencyValue')}
                  className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] bg-[#F7F6F3] text-[13px] text-[#63635D]"
                />
              </div>

              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('settings.timezone')}
                </label>
                <input
                  type="text"
                  disabled
                  value={settings.timezone}
                  className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] bg-[#F7F6F3] text-[13px] text-[#63635D]"
                />
              </div>

              <LanguageSelector variant="settings" />
            </div>
          </div>
        </div>

        {/* 2. Tax & Service Charge */}
        <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#DEDFD8]">
            <Percent className="w-5 h-5 text-[#3D580B]" />
            <h2 className="text-[17px] font-bold text-[#282824]">
              {t('settings.sectionTax')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div>
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.taxRateLabel')}
              </label>
              <input
                type="number"
                step="0.01"
                value={taxRatePercent}
                onChange={(e) => setTaxRatePercent(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px] font-bold tabular-nums"
              />
              <span className="text-[11px] text-[#63635D] mt-0.5 block">
                {t('settings.taxRateHint')}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-medium text-[#282824] block">
                {t('settings.serviceChargeLabel')}
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serviceChargeEnabled}
                    onChange={(e) => setServiceChargeEnabled(e.target.checked)}
                    className="text-[#3D580B] focus:ring-[#3D580B]"
                  />
                  <span className="text-[13px] font-semibold text-[#282824]">
                    {t('settings.enableServiceCharge')}
                  </span>
                </label>

                {serviceChargeEnabled && (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="0.5"
                      value={serviceChargePercent}
                      onChange={(e) => setServiceChargePercent(e.target.value)}
                      className="h-[36px] w-20 px-2 rounded border border-[#DEDFD8] text-[13px] font-bold text-center tabular-nums"
                    />
                    <span className="text-[13px] text-[#63635D]">%</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Receipt Customization */}
        <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#DEDFD8]">
            <Receipt className="w-5 h-5 text-[#3D580B]" />
            <h2 className="text-[17px] font-bold text-[#282824]">
              {t('settings.sectionReceipts')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div>
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.receiptTaxId')}
              </label>
              <input
                type="text"
                value={receiptTaxId}
                onChange={(e) => setReceiptTaxId(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px]"
              />
            </div>

            <div>
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.receiptHeader')}
              </label>
              <input
                type="text"
                value={receiptHeader}
                onChange={(e) => setReceiptHeader(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-medium text-[#282824] block mb-1">
                {t('settings.receiptFooter')}
              </label>
              <input
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[14px]"
              />
            </div>
          </div>
        </div>

        {/* 4. Staff Operators Manager */}
        <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#DEDFD8]">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#3D580B]" />
              <h2 className="text-[17px] font-bold text-[#282824]">
                {t('settings.sectionStaff', { count: operators.length })}
              </h2>
            </div>
            <button
              onClick={() => handleOpenOpModal()}
              className="h-[34px] px-3 rounded-md bg-[#282824] text-white text-[12px] font-semibold hover:bg-black flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('settings.addOperator')}
            </button>
          </div>

          <div className="border border-[#DEDFD8] rounded-lg divide-y divide-[#DEDFD8]">
            {operators.map((op) => (
              <div
                key={op.id}
                className="p-3.5 flex items-center justify-between hover:bg-[#F7F6F3]"
              >
                <div>
                  <span className="font-bold text-[14px] text-[#282824]">
                    {op.name}
                  </span>
                  <div className="flex items-center gap-2 text-[12px] text-[#63635D] mt-0.5">
                    <span className="font-medium">{translateRole(language, op.role)}</span>
                    <span>• {t('settings.pinMask')}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenOpModal(op)}
                    aria-label={`${t('common.edit')} ${op.name}`}
                    className="p-1.5 rounded text-[#63635D] hover:text-[#282824] hover:bg-[#DEDFD8]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {operators.length > 1 && (
                    <button
                      onClick={() => handleDeleteOperator(op.id)}
                      aria-label={`${t('common.delete')} ${op.name}`}
                      className="p-1.5 rounded text-[#AD3030] hover:bg-[#FDECEC]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Kitchen display & Register */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
            <h2 className="text-[17px] font-bold text-[#282824] pb-2 border-b border-[#DEDFD8]">
              {t('settings.sectionKitchen')}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="kds-warn" className="text-[13px] font-medium text-[#282824] block mb-1">
                  {t('settings.kdsWarnLabel')}
                </label>
                <input
                  id="kds-warn"
                  type="number"
                  min={1}
                  max={60}
                  value={kdsWarnMinutes}
                  onChange={(e) => {
                    setKdsWarnMinutes(e.target.value);
                    setKdsError('');
                  }}
                  className="h-11 px-3 w-full rounded-[6px] border border-[#DEDFD8] text-[14px] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="kds-late" className="text-[13px] font-medium text-[#282824] block mb-1">
                  {t('settings.kdsLateLabel')}
                </label>
                <input
                  id="kds-late"
                  type="number"
                  min={2}
                  max={120}
                  value={kdsLateMinutes}
                  onChange={(e) => {
                    setKdsLateMinutes(e.target.value);
                    setKdsError('');
                  }}
                  className="h-11 px-3 w-full rounded-[6px] border border-[#DEDFD8] text-[14px] tabular-nums"
                />
              </div>
            </div>
            {kdsError && <p className="text-[12px] text-[#AD3030]">{kdsError}</p>}
          </div>

          <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
            <h2 className="text-[17px] font-bold text-[#282824] pb-2 border-b border-[#DEDFD8]">
              {t('settings.sectionRegister')}
            </h2>
            <div className="space-y-2">
              <span className="text-[13px] font-medium text-[#282824] block">
                {t('settings.tileStyleLabel')}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <label className={`h-11 px-3 rounded-[6px] border flex items-center gap-2 text-[13px] font-semibold cursor-pointer ${registerTileStyle === 'photo' ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]' : 'border-[#DEDFD8]'}`}>
                  <input
                    type="radio"
                    name="tile-style"
                    checked={registerTileStyle === 'photo'}
                    onChange={() => setRegisterTileStyle('photo')}
                    className="accent-[#3D580B]"
                  />
                  <span>{t('settings.photoTiles')}</span>
                </label>
                <label className={`h-11 px-3 rounded-[6px] border flex items-center gap-2 text-[13px] font-semibold cursor-pointer ${registerTileStyle === 'compact' ? 'bg-[#EDF3E4] border-[#3D580B] text-[#3D580B]' : 'border-[#DEDFD8]'}`}>
                  <input
                    type="radio"
                    name="tile-style"
                    checked={registerTileStyle === 'compact'}
                    onChange={() => setRegisterTileStyle('compact')}
                    className="accent-[#3D580B]"
                  />
                  <span>{t('settings.compactTiles')}</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Backup, CSV Export & Demo Reset */}
        <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DEDFD8]">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-[#3D580B]" />
              <h2 className="text-[17px] font-bold text-[#282824]">{t('settings.sectionData')}</h2>
            </div>
            <span className="text-[12px] text-[#63635D] tabular-nums">
              {t('settings.storageUsed', {
                kb: Math.round(storageBytesUsed / 1024).toLocaleString(locale),
              })}
            </span>
          </div>

          <p className="text-[13px] text-[#63635D]">
            {t('settings.dataCopy')}
          </p>

          {/* CSV Exports */}
          <div>
            <span className="text-[13px] font-bold text-[#282824] block mb-2">
              {t('settings.exportHeading')}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onExportCSV('orders')}
                className="h-[44px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium hover:bg-[#F7F6F3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#63635D]" />
                {t('settings.exportOrders')}
              </button>
              <button
                onClick={() => onExportCSV('history')}
                className="h-[44px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium hover:bg-[#F7F6F3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#63635D]" />
                {t('settings.exportHistory')}
              </button>
              <button
                onClick={() => onExportCSV('payments')}
                className="h-[38px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium hover:bg-[#F7F6F3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#63635D]" />
                {t('settings.exportPayments')}
              </button>
              <button
                onClick={() => onExportCSV('shifts')}
                className="h-[38px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium hover:bg-[#F7F6F3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#63635D]" />
                {t('shifts.csv')}
              </button>
              <button
                onClick={() => onExportCSV('menu')}
                className="h-[38px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium hover:bg-[#F7F6F3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#63635D]" />
                {t('settings.exportMenu')}
              </button>
              <button
                onClick={() => onExportCSV('customers')}
                className="h-[38px] px-3.5 rounded-md border border-[#DEDFD8] bg-white text-[13px] font-medium hover:bg-[#F7F6F3] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#63635D]" />
                {t('settings.exportCustomers')}
              </button>
            </div>
          </div>

          {/* Reset Demo Data */}
          <div className="pt-4 border-t border-[#DEDFD8] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <span className="font-bold text-[14px] text-[#AD3030] block">
                {t('settings.resetTitle')}
              </span>
              <span className="text-[12px] text-[#63635D]">
                {t('settings.resetSubtitle')}
              </span>
            </div>

            <button
              onClick={() => setIsResetConfirmOpen(true)}
              className="h-[38px] px-4 rounded-md border border-[#AD3030] text-[#AD3030] text-[13px] font-semibold hover:bg-[#FDECEC] transition-colors flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              {t('settings.resetBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Operator Add/Edit Modal */}
      {isOpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div
            className="bg-white rounded-lg border border-[#DEDFD8] w-full max-w-sm p-6 flex flex-col gap-4"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#DEDFD8]">
              <h3 className="font-semibold text-[17px] text-[#282824]">
                {editingOp ? t('settings.opModalEdit') : t('settings.opModalNew')}
              </h3>
              <button
                onClick={() => setIsOpModalOpen(false)}
                aria-label={t('common.close')}
                className="text-[#63635D] hover:text-[#282824]"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3 text-[13px]">
              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('settings.opNameLabel')}
                </label>
                <input
                  type="text"
                  value={opName}
                  onChange={(e) => setOpName(e.target.value)}
                  placeholder={t('settings.opNamePlaceholder')}
                  className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[13px]"
                />
              </div>

              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('settings.opRoleLabel')}
                </label>
                <select
                  value={opRole}
                  onChange={(e) => setOpRole(e.target.value as any)}
                  className="h-[40px] px-3 w-full rounded border border-[#DEDFD8] text-[13px] bg-white"
                >
                  <option value="server">{t('role.server')}</option>
                  <option value="cashier">{t('role.cashier')}</option>
                  <option value="manager">{t('role.manager')}</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-[#282824] block mb-1">
                  {t('settings.opPinLabel')}
                </label>
                <div className="flex gap-2">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={4}
                    value={opPin}
                    onChange={(e) => {
                      setOpPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinError('');
                    }}
                    placeholder="••••"
                    className="h-[44px] px-3 flex-1 rounded border border-[#DEDFD8] text-[14px] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((s) => !s)}
                    className="h-[44px] px-3 rounded border border-[#DEDFD8] text-[13px] font-semibold text-[#282824]"
                  >
                    {showPin ? t('common.hide') : t('common.show')}
                  </button>
                </div>
                {pinError && <p className="mt-1 text-[12px] text-[#AD3030]">{pinError}</p>}
              </div>
            </div>

            <div className="pt-3 border-t border-[#DEDFD8] flex justify-end gap-2">
              <button
                onClick={() => setIsOpModalOpen(false)}
                className="h-[40px] px-4 rounded border border-[#DEDFD8] text-[14px]"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleSaveOperator}
                className="h-[40px] px-5 rounded bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609]"
              >
                {t('settings.saveOperatorBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div
            className="bg-white rounded-lg border border-[#DEDFD8] w-full max-w-md p-6 flex flex-col gap-4"
            style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
          >
            <div className="flex items-center gap-2 text-[#AD3030]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-semibold text-[17px] text-[#282824]">
                {t('settings.resetModalTitle')}
              </h3>
            </div>
            <p className="text-[13px] text-[#63635D]">
              {t('settings.resetModalBody')}
            </p>
            <div className="pt-3 border-t border-[#DEDFD8] flex justify-end gap-2">
              <button
                onClick={() => setIsResetConfirmOpen(false)}
                className="h-[44px] px-4 rounded border border-[#DEDFD8] text-[14px]"
              >
                {t('settings.keepDataBtn')}
              </button>
              <button
                onClick={() => {
                  onResetDemoData();
                  setIsResetConfirmOpen(false);
                }}
                className="h-[44px] px-5 rounded bg-[#AD3030] text-white text-[14px] font-semibold hover:bg-[#8f2525]"
              >
                {t('settings.confirmResetBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

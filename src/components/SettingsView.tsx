import { useEffect, useState } from 'react';
import { KdsChimeTone, RestaurantSettings, Operator } from '../types';
import { useNow } from '../hooks/useNow';
import { useI18n } from '../i18n/I18nContext';
import {
  translateChimeTone,
  translateCurrencyLabel,
  translateRole,
  translateTimezoneLabel,
} from '../i18n/core';
import { TranslationKey } from '../i18n/locales/en';
import { KDS_CHIME_TONES, normalizeKdsChimeSettings, playKdsChime } from '../lib/kdsChime';
import { normalizeCurrencyCode, SUPPORTED_CURRENCIES } from '../lib/currency';
import { formatClock, normalizeTimezone, SUPPORTED_TIMEZONES } from '../lib/time';
import { PERMISSION_MATRIX } from '../lib/permissions';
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
  BellRing,
  ShieldCheck,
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
  const now = useNow(15000);

  // Local form state for settings
  const [name, setName] = useState(settings.restaurantName || settings.name || 'Counter Bistro');
  const [address, setAddress] = useState(settings.address || '');
  const [phone, setPhone] = useState(settings.phone || '');
  const [currency, setCurrency] = useState(() => normalizeCurrencyCode(settings.currency));
  const [timezone, setTimezone] = useState(() => normalizeTimezone(settings.timezone));
  const [taxRatePercent, setTaxRatePercent] = useState(settings.taxRatePercent.toString());
  const [serviceChargeEnabled, setServiceChargeEnabled] = useState(settings.serviceChargeEnabled);
  const [serviceChargePercent, setServiceChargePercent] = useState(settings.serviceChargePercent.toString());
  const [receiptHeader, setReceiptHeader] = useState(settings.receiptHeader || '');
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter || '');
  const [receiptTaxId, setReceiptTaxId] = useState(settings.receiptTaxId || '');
  const [kdsWarnMinutes, setKdsWarnMinutes] = useState(String(settings.kdsWarnMinutes ?? 8));
  const [kdsLateMinutes, setKdsLateMinutes] = useState(String(settings.kdsLateMinutes ?? 15));
  const initialChime = normalizeKdsChimeSettings(settings);
  const [kdsChimeEnabled, setKdsChimeEnabled] = useState<boolean>(initialChime.enabled);
  const [kdsChimeTone, setKdsChimeTone] = useState<KdsChimeTone>(initialChime.tone);
  const [kdsChimeVolume, setKdsChimeVolume] = useState<number>(initialChime.volume);
  const [kdsError, setKdsError] = useState('');
  const [registerTileStyle, setRegisterTileStyle] = useState<'photo' | 'compact'>(
    settings.registerTileStyle ?? 'photo'
  );

  useEffect(() => {
    setName(settings.restaurantName || settings.name || 'Counter Bistro');
    setAddress(settings.address || '');
    setPhone(settings.phone || '');
    setCurrency(normalizeCurrencyCode(settings.currency));
    setTimezone(normalizeTimezone(settings.timezone));
    setTaxRatePercent(settings.taxRatePercent.toString());
    setServiceChargeEnabled(settings.serviceChargeEnabled);
    setServiceChargePercent(settings.serviceChargePercent.toString());
    setReceiptHeader(settings.receiptHeader || '');
    setReceiptFooter(settings.receiptFooter || '');
    setReceiptTaxId(settings.receiptTaxId || '');
    setKdsWarnMinutes(String(settings.kdsWarnMinutes ?? 8));
    setKdsLateMinutes(String(settings.kdsLateMinutes ?? 15));
    const chime = normalizeKdsChimeSettings(settings);
    setKdsChimeEnabled(chime.enabled);
    setKdsChimeTone(chime.tone);
    setKdsChimeVolume(chime.volume);
    setRegisterTileStyle(settings.registerTileStyle ?? 'photo');
  }, [settings]);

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

    if (isNaN(parsedTax) || parsedTax < 0) {
      onShowToast(t('settings.errTax'), 'error');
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
      currency: normalizeCurrencyCode(currency),
      timezone: normalizeTimezone(timezone),
      taxRatePercent: parsedTax,
      serviceChargeEnabled,
      serviceChargePercent: isNaN(parsedSC) ? 0 : parsedSC,
      receiptHeader: receiptHeader.trim(),
      receiptFooter: receiptFooter.trim(),
      receiptTaxId: receiptTaxId.trim(),
      kdsWarnMinutes: parsedWarn,
      kdsLateMinutes: parsedLate,
      kdsChimeEnabled,
      kdsChimeTone,
      kdsChimeVolume,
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
      setOpPin(op.pin || '1234');
    } else {
      setEditingOp(null);
      setOpName('');
      setOpRole('server');
      setOpPin('1234');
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
                <label htmlFor="settings-currency" className="font-medium text-[#282824] block mb-1">
                  {t('settings.currency')}
                </label>
                <select
                  id="settings-currency"
                  value={currency}
                  onChange={(e) => setCurrency(normalizeCurrencyCode(e.target.value))}
                  className="h-[44px] px-3 w-full rounded border border-[#DEDFD8] bg-white text-[13px] text-[#282824]"
                >
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {translateCurrencyLabel(language, code)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="settings-timezone" className="font-medium text-[#282824] block mb-1">
                  {t('settings.timezone')}
                </label>
                <select
                  id="settings-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(normalizeTimezone(e.target.value))}
                  className="h-[44px] px-3 w-full rounded border border-[#DEDFD8] bg-white text-[13px] text-[#282824]"
                >
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {translateTimezoneLabel(language, tz)}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-[#63635D] mt-1 block tabular-nums">
                  {t('settings.tzPreview', { time: formatClock(now, language, timezone) })}
                </span>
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

        {/* 4b. Employee Access Levels Matrix */}
        <div className="bg-white rounded-lg border border-[#DEDFD8] p-6 flex flex-col gap-4">
          <div className="pb-2 border-b border-[#DEDFD8]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#3D580B]" />
              <h2 className="text-[17px] font-bold text-[#282824]">
                {t('settings.permissionsTitle')}
              </h2>
            </div>
            <p className="text-[13px] text-[#63635D] mt-1">
              {t('settings.permissionsSubtitle')}
            </p>
          </div>

          <div className="overflow-x-auto border border-[#DEDFD8] rounded-lg">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="bg-[#F7F6F3] border-b border-[#DEDFD8] text-[11px] font-semibold uppercase tracking-wider text-[#63635D]">
                  <th className="p-3">{t('settings.permAreaCol')}</th>
                  <th className="p-3 text-center">{t('role.manager')}</th>
                  <th className="p-3 text-center">{t('role.cashier')}</th>
                  <th className="p-3 text-center">{t('role.server')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEDFD8]">
                {PERMISSION_MATRIX.map((row) => {
                  const renderPermBadge = (level: 'allowed' | 'pin' | 'denied') => {
                    if (level === 'allowed') {
                      return (
                        <span className="inline-block px-2 py-0.5 rounded bg-[#EAF5EE] text-[#256044] text-[11px] font-semibold">
                          {t('settings.permAllowed')}
                        </span>
                      );
                    }
                    if (level === 'pin') {
                      return (
                        <span className="inline-block px-2 py-0.5 rounded bg-[#FFF2D1] text-[#825400] text-[11px] font-semibold">
                          {t('settings.permPinRequired')}
                        </span>
                      );
                    }
                    return (
                      <span className="inline-block px-2 py-0.5 rounded bg-[#F7F6F3] text-[#63635D] border border-[#DEDFD8] text-[11px] font-semibold">
                        {t('settings.permDenied')}
                      </span>
                    );
                  };
                  return (
                    <tr key={row.id} className="hover:bg-[#F7F6F3]/60">
                      <td className="p-3 font-medium text-[#282824]">
                        {t(`settings.permRow.${row.id}` as TranslationKey)}
                      </td>
                      <td className="p-3 text-center">{renderPermBadge(row.manager)}</td>
                      <td className="p-3 text-center">{renderPermBadge(row.cashier)}</td>
                      <td className="p-3 text-center">{renderPermBadge(row.server)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

            <div className="pt-3 border-t border-[#DEDFD8] flex flex-col gap-3">
              <span className="text-[13px] font-semibold text-[#282824]">
                {t('settings.kdsChimeHeading')}
              </span>
              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#282824]">
                <input
                  type="checkbox"
                  checked={kdsChimeEnabled}
                  onChange={(e) => setKdsChimeEnabled(e.target.checked)}
                  className="accent-[#3D580B]"
                />
                <span className="font-medium">{t('settings.kdsChimeEnable')}</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label htmlFor="kds-chime-tone" className="text-[12px] font-medium text-[#63635D] block mb-1">
                    {t('settings.kdsChimeToneLabel')}
                  </label>
                  <select
                    id="kds-chime-tone"
                    value={kdsChimeTone}
                    onChange={(e) => setKdsChimeTone(e.target.value as KdsChimeTone)}
                    className="h-11 px-3 w-full rounded-[6px] border border-[#DEDFD8] bg-white text-[13px] text-[#282824]"
                  >
                    {KDS_CHIME_TONES.map((tone) => (
                      <option key={tone} value={tone}>
                        {translateChimeTone(language, tone)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="kds-chime-volume" className="text-[12px] font-medium text-[#63635D] block mb-1">
                    {t('settings.kdsChimeVolumeLabel', { volume: kdsChimeVolume })}
                  </label>
                  <input
                    id="kds-chime-volume"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={kdsChimeVolume}
                    onChange={(e) => setKdsChimeVolume(Number(e.target.value))}
                    className="w-full h-11 accent-[#3D580B] cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    void playKdsChime(kdsChimeTone, kdsChimeVolume, { force: true }).then((res) => {
                      if (res.status === 'played') {
                        onShowToast(
                          t('kitchen.toastChimeTested', {
                            tone: translateChimeTone(language, kdsChimeTone),
                          }),
                          'info'
                        );
                      } else if (res.status === 'blocked') {
                        onShowToast(t('kitchen.toastChimeBlocked'), 'warning');
                      }
                    });
                  }}
                  className="h-10 px-3.5 rounded-[6px] border border-[#DEDFD8] bg-[#F7F6F3] hover:bg-[#ecebe6] text-[13px] font-semibold text-[#282824] inline-flex items-center gap-2 transition-colors"
                >
                  <BellRing className="w-4 h-4 text-[#3D580B]" />
                  <span>{t('kitchen.testChimeBtn')}</span>
                </button>
              </div>
            </div>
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
                    placeholder="1234"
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

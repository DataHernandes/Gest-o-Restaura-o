import { useState, useEffect } from 'react';
import { MenuItem, ModifierGroup, OrderLineModifier, OrderLine } from '../types';
import { formatCents } from '../storage';
import { X, Plus, Minus, AlertCircle, Check } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  translateDietaryTag,
  translateModifierGroupName,
  translateModifierOptionName,
} from '../i18n/core';
import {
  DIETARY_TAG_IDS,
  DietaryTagId,
  dietaryTagBadgeClasses,
  normalizeDietaryTags,
  toggleDietaryTag,
} from '../lib/dietaryTags';

interface ModifierDialogProps {
  isOpen: boolean;
  item: MenuItem | null;
  editingLine?: OrderLine | null;
  maxQuantity?: number;
  modifierGroups: ModifierGroup[];
  onClose: () => void;
  onConfirm: (
    quantity: number,
    selectedModifiers: OrderLineModifier[],
    unitPriceCents: number,
    lineNote: string,
    dietaryTags: DietaryTagId[]
  ) => void;
}

export function ModifierDialog({
  isOpen,
  item,
  editingLine,
  maxQuantity = Infinity,
  modifierGroups,
  onClose,
  onConfirm,
}: ModifierDialogProps) {
  const { language, t } = useI18n();
  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Map<string, Set<string>>>(new Map());
  const [lineNote, setLineNote] = useState('');
  const [dietaryTags, setDietaryTags] = useState<DietaryTagId[]>([]);
  const [validationErrors, setValidationErrors] = useState<Map<string, string>>(new Map());

  // Available modifier groups for this item
  const itemGroups = modifierGroups.filter((g) => item?.modifierGroupIds.includes(g.id));

  useEffect(() => {
    if (!isOpen || !item) return;

    if (editingLine) {
      setQuantity(editingLine.quantity);
      setLineNote(editingLine.lineNote || '');
      setDietaryTags(normalizeDietaryTags(editingLine.dietaryTags));
      const map = new Map<string, Set<string>>();
      for (const mod of editingLine.selectedModifiers) {
        if (!map.has(mod.groupId)) {
          map.set(mod.groupId, new Set());
        }
        map.get(mod.groupId)?.add(mod.optionId);
      }
      setSelectedOptions(map);
    } else {
      setQuantity(1);
      setLineNote('');
      setDietaryTags([]);
      // Pre-select first option for required single-choice groups if desired
      const map = new Map<string, Set<string>>();
      for (const grp of itemGroups) {
        if (grp.minRequired > 0 && grp.selectionType === 'single' && grp.options.length > 0) {
          map.set(grp.id, new Set([grp.options[0].id]));
        } else {
          map.set(grp.id, new Set());
        }
      }
      setSelectedOptions(map);
    }
    setValidationErrors(new Map());
  }, [isOpen, item, editingLine]);

  if (!isOpen || !item) return null;

  // Toggle option selection
  const handleToggleOption = (group: ModifierGroup, optionId: string) => {
    const nextMap = new Map<string, Set<string>>(selectedOptions);
    const existing = nextMap.get(group.id);
    const currentSet = new Set<string>(existing);

    if (group.selectionType === 'single') {
      currentSet.clear();
      currentSet.add(optionId);
    } else {
      // Multiple selection
      if (currentSet.has(optionId)) {
        currentSet.delete(optionId);
      } else {
        if (group.maxAllowed > 0 && currentSet.size >= group.maxAllowed) {
          // Reached limit
          return;
        }
        currentSet.add(optionId);
      }
    }
    nextMap.set(group.id, currentSet);
    setSelectedOptions(nextMap);

    // Clear error if now valid
    const errors = new Map(validationErrors);
    if (currentSet.size >= group.minRequired) {
      errors.delete(group.id);
      setValidationErrors(errors);
    }
  };

  // Calculate Unit Price
  let modifiersTotalDeltaCents = 0;
  const flatSelectedModifiers: OrderLineModifier[] = [];

  for (const group of itemGroups) {
    const selectedIds = selectedOptions.get(group.id) || new Set();
    for (const optId of selectedIds) {
      const opt = group.options.find((o) => o.id === optId);
      if (opt) {
        modifiersTotalDeltaCents += opt.priceDeltaCents;
        flatSelectedModifiers.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          optionName: opt.name,
          priceDeltaCents: opt.priceDeltaCents,
        });
      }
    }
  }

  const unitPriceCents = item.priceCents + modifiersTotalDeltaCents;
  const lineTotalCents = unitPriceCents * quantity;

  // Validate on submission
  const handleSubmit = () => {
    const errors = new Map<string, string>();
    for (const group of itemGroups) {
      const selectedIds = selectedOptions.get(group.id) || new Set();
      if (selectedIds.size < group.minRequired) {
        errors.set(group.id, t('modDialog.errMinRequired', { min: group.minRequired }));
      }
    }

    if (errors.size > 0) {
      setValidationErrors(errors);
      return;
    }

    onConfirm(quantity, flatSelectedModifiers, unitPriceCents, lineNote.trim(), dietaryTags);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div
        className="bg-[#FFFFFF] rounded-lg border border-[#DEDFD8] w-full max-w-[520px] flex flex-col max-h-[90vh] overflow-hidden"
        style={{ boxShadow: '0 8px 24px rgba(35,30,20,0.14)' }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DEDFD8] flex items-center justify-between bg-[#F7F6F3]">
          <div>
            <h3 className="font-semibold text-[17px] text-[#282824] leading-tight">
              {item.name}
            </h3>
            <p className="text-[13px] text-[#63635D] mt-0.5">
              {t('modDialog.basePrice', { price: formatCents(item.priceCents) })}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-md text-[#63635D] hover:bg-[#DEDFD8]/50"
            aria-label={t('modDialog.closeAria')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {/* Quantity Stepper */}
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#DEDFD8] bg-[#F7F6F3]">
            <div>
              <span className="text-[14px] font-medium text-[#282824] block">{t('modDialog.qtyLabel')}</span>
              {item.trackStock && Number.isFinite(maxQuantity) && (
                <span className="text-[12px] text-[#63635D]">{t('common.left', { count: maxQuantity })}</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-11 h-11 rounded-md border border-[#DEDFD8] bg-[#FFFFFF] flex items-center justify-center text-[#282824] hover:bg-[#F7F6F3] active:bg-[#DEDFD8]"
                aria-label={t('modDialog.decreaseQty')}
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-[16px] font-bold tabular-nums w-8 text-center">
                {quantity}
              </span>
              <button
                disabled={quantity >= maxQuantity}
                onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                className="w-11 h-11 rounded-md border border-[#DEDFD8] bg-[#FFFFFF] flex items-center justify-center text-[#282824] hover:bg-[#F7F6F3] active:bg-[#DEDFD8] disabled:opacity-40"
                aria-label={t('modDialog.increaseQty')}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Modifier Groups */}
          {itemGroups.map((group) => {
            const selectedIds = selectedOptions.get(group.id) || new Set();
            const error = validationErrors.get(group.id);

            return (
              <div key={group.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-[#282824]">
                    {translateModifierGroupName(language, group.name)}
                    {group.minRequired > 0 && (
                      <span className="text-[#3D580B] text-[12px] ml-1.5 font-normal">
                        {t('modDialog.requiredTag')}
                      </span>
                    )}
                  </span>
                  <span className="text-[12px] text-[#63635D]">
                    {group.selectionType === 'single'
                      ? t('modDialog.selectOne')
                      : t('modDialog.selectUpTo', { max: group.maxAllowed })}
                  </span>
                </div>

                {error && (
                  <div className="flex items-center gap-1.5 text-[12px] text-[#AD3030] bg-[#FDECEC] p-2 rounded-md">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {group.options.map((option) => {
                    const isChecked = selectedIds.has(option.id);
                    return (
                      <label
                        key={option.id}
                        className={`flex items-center justify-between p-3 rounded-md border cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#EDF3E4] border-[#3D580B] text-[#282824]'
                            : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type={group.selectionType === 'single' ? 'radio' : 'checkbox'}
                            name={`group-${group.id}`}
                            checked={isChecked}
                            onChange={() => handleToggleOption(group, option.id)}
                            className="text-[#3D580B] focus:ring-[#3D580B] h-4 w-4 rounded"
                          />
                          <span className="text-[14px] font-medium">
                            {translateModifierOptionName(language, option.name)}
                          </span>
                        </div>
                        {option.priceDeltaCents > 0 && (
                          <span className="text-[13px] font-semibold text-[#63635D] tabular-nums">
                            +{formatCents(option.priceDeltaCents)}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Dietary & preparation tags */}
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[#282824]">
              {t('modDialog.dietaryTagsLabel')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DIETARY_TAG_IDS.map((tag) => {
                const selected = dietaryTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDietaryTags((prev) => toggleDietaryTag(prev, tag))}
                    className={`min-h-[36px] px-2.5 py-1 rounded-md border text-[12px] font-semibold inline-flex items-center gap-1 transition-colors ${
                      selected
                        ? dietaryTagBadgeClasses(tag)
                        : 'bg-[#FFFFFF] border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 shrink-0" />}
                    <span>{translateDietaryTag(language, tag)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Item Special Instructions / Note */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-[#282824]">
              {t('modDialog.noteLabel')}
            </label>
            <input
              type="text"
              value={lineNote}
              onChange={(e) => setLineNote(e.target.value)}
              placeholder={t('modDialog.notePlaceholder')}
              className="h-[44px] px-3 rounded-md border border-[#DEDFD8] bg-[#FFFFFF] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#3D580B]"
            />
          </div>
        </div>

        {/* Footer with Updated Total and Actions */}
        <div className="px-6 py-4 border-t border-[#DEDFD8] bg-[#F7F6F3] flex items-center justify-between gap-4">
          <div>
            <span className="text-[12px] text-[#63635D] block">{t('modDialog.lineTotal')}</span>
            <span className="text-[18px] font-bold text-[#282824] tabular-nums">
              {formatCents(lineTotalCents)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="h-[44px] px-4 rounded-md border border-[#DEDFD8] bg-[#FFFFFF] text-[14px] font-medium text-[#282824] hover:bg-[#F7F6F3] transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={handleSubmit}
              className="h-[44px] px-6 rounded-md bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609] transition-colors focus:outline-none focus:ring-2 focus:ring-[#3D580B]"
            >
              {editingLine ? t('modDialog.updateBtn') : t('modDialog.addBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Check, Tag, X } from 'lucide-react';
import { Modal } from './Modal';
import { useI18n } from '../i18n/I18nContext';
import { translateDietaryTag } from '../i18n/core';
import {
  DIETARY_TAG_IDS,
  DietaryTagId,
  dietaryTagBadgeClasses,
  normalizeDietaryTags,
  toggleDietaryTag,
} from '../lib/dietaryTags';

interface ItemNoteModalProps {
  open: boolean;
  itemName: string;
  initialNote: string;
  initialTags?: string[];
  onClose: () => void;
  onSave: (note: string, dietaryTags: DietaryTagId[]) => void;
}

export function ItemNoteModal({
  open,
  itemName,
  initialNote,
  initialTags,
  onClose,
  onSave,
}: ItemNoteModalProps) {
  const { language, t } = useI18n();
  const [note, setNote] = useState(initialNote);
  const [tags, setTags] = useState<DietaryTagId[]>(() => normalizeDietaryTags(initialTags));

  useEffect(() => {
    if (open) {
      setNote(initialNote || '');
      setTags(normalizeDietaryTags(initialTags));
    }
  }, [open, initialNote, initialTags]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(note.trim(), tags);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      titleId="item-note-modal-title"
      maxWidthClass="max-w-[480px]"
    >
      <div className="px-5 py-4 border-b border-[#DEDFD8] bg-[#F7F6F3] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Tag className="w-4 h-4 text-[#3D580B] shrink-0" />
          <h2
            id="item-note-modal-title"
            className="font-serif font-semibold text-[18px] text-[#282824] truncate"
          >
            {t('itemNote.title', { name: itemName })}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-[#63635D] hover:bg-[#DEDFD8]/50 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-5">
        <div>
          <span className="text-[13px] font-semibold text-[#282824] block mb-2">
            {t('itemNote.tagsLabel')}
          </span>
          <div className="flex flex-wrap gap-2">
            {DIETARY_TAG_IDS.map((tag) => {
              const selected = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTags((prev) => toggleDietaryTag(prev, tag))}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D580B] ${
                    selected
                      ? dietaryTagBadgeClasses(tag)
                      : 'bg-white border-[#DEDFD8] text-[#282824] hover:bg-[#F7F6F3]'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{translateDietaryTag(language, tag)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="item-note-custom-input"
            className="text-[13px] font-semibold text-[#282824] block mb-1.5"
          >
            {t('itemNote.noteLabel')}
          </label>
          <input
            id="item-note-custom-input"
            type="text"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('itemNote.notePlaceholder')}
            className="w-full h-11 px-3 rounded-lg border border-[#DEDFD8] bg-white text-[14px] text-[#282824] placeholder:text-[#63635D] focus:outline-none focus:ring-2 focus:ring-[#3D580B]"
          />
        </div>

        <div className="pt-3 border-t border-[#DEDFD8] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setNote('');
              setTags([]);
            }}
            className="h-11 px-3 rounded-lg text-[13px] font-semibold text-[#63635D] hover:text-[#282824] hover:bg-[#F7F6F3]"
          >
            {t('common.clear')}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-lg border border-[#DEDFD8] bg-white text-[14px] font-semibold text-[#282824] hover:bg-[#F7F6F3]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="h-11 px-5 rounded-lg bg-[#3D580B] text-white text-[14px] font-semibold hover:bg-[#314609]"
            >
              {t('itemNote.saveBtn')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

import React, { useEffect, useState } from 'react';
import { getUi } from '../data/i18n';
import { DisplayNameErrorCode, validateDisplayName } from '../game/leaderboard';
import { Language } from '../types/game';

interface DisplayNameModalProps {
  open: boolean;
  mode: 'initial' | 'rename';
  initialValue: string;
  language: Language;
  submitting: boolean;
  onSave: (cleanName: string) => Promise<void> | void;
  onClose?: () => void;
}

function getErrorLabel(code: DisplayNameErrorCode | undefined, language: Language): string {
  const ui = getUi(language);
  switch (code) {
    case 'empty':
      return ui.lbErrEmpty;
    case 'too_short':
      return ui.lbErrShort;
    case 'too_long':
      return ui.lbErrLong;
    case 'invalid_chars':
      return ui.lbErrChars;
    case 'profanity':
      return ui.lbErrProfanity;
    default:
      return '';
  }
}

export const DisplayNameModal: React.FC<DisplayNameModalProps> = ({
  open,
  mode,
  initialValue,
  language,
  submitting,
  onSave,
  onClose,
}) => {
  const ui = getUi(language);
  const [value, setValue] = useState(initialValue);
  const [touchedError, setTouchedError] = useState<string>('');

  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setTouchedError('');
    }
  }, [open, initialValue]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateDisplayName(value);
    if (!check.valid) {
      setTouchedError(getErrorLabel(check.error, language));
      return;
    }
    setTouchedError('');
    await onSave(check.normalized);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'initial' ? ui.lbNameSetupTitle : ui.lbRenameTitle}
      data-testid="display-name-modal"
      className="fixed inset-0 z-50 bg-[#0c0916]/75 flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="artifact-manuscript max-w-sm w-full p-5 flex flex-col gap-3.5"
      >
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#8c1d32] font-ka-serif">
            {mode === 'initial' ? ui.lbNameSetupTitle : ui.lbRenameTitle}
          </h2>
          <p className="text-xs text-[#3e3554] mt-1 leading-relaxed">
            {ui.lbNameSetupDesc}
          </p>
        </div>

        <input
          type="text"
          autoFocus
          maxLength={16}
          value={value}
          placeholder={ui.lbNamePlaceholder}
          aria-label={ui.lbNameSetupTitle}
          data-testid="display-name-input"
          onChange={(e) => {
            setValue(e.target.value);
            if (touchedError) setTouchedError('');
          }}
          className="px-frame bg-[#17112b] text-[#f8f1e2] placeholder:text-[#6e657a] px-3 py-2.5 text-sm font-bold font-ka focus:outline-none"
        />

        {touchedError && (
          <p data-testid="display-name-error" className="text-xs font-bold text-[#8c1d32]">
            {touchedError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-btn bg-[#261e40] text-[#f8f1e2] font-semibold px-3.5 py-2 text-xs cursor-pointer"
            >
              {ui.lbCancel}
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            data-testid="display-name-submit"
            className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-extrabold px-4 py-2 text-xs cursor-pointer disabled:opacity-60"
          >
            {ui.lbSaveName}
          </button>
        </div>
      </form>
    </div>
  );
};

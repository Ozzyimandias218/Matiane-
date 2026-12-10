import React, { useEffect, useRef, useState } from 'react';
import { getUi } from '../data/i18n';
import { Language } from '../types/game';
import { PixelMusic, PixelSpeaker } from './PixelIcons';
import { PixelTooltip } from './PixelTooltip';

interface AudioControlsProps {
  language: Language;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  onToggleMute: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onUnlockAudio?: () => void;
}

export const AudioControls: React.FC<AudioControlsProps> = ({
  language,
  muted,
  musicVolume,
  sfxVolume,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onUnlockAudio,
}) => {
  const ui = getUi(language);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative flex items-center gap-0.5">
      <PixelTooltip content={muted ? ui.soundOff : ui.soundOn}>
        <button
          type="button"
          onClick={() => {
            onUnlockAudio?.();
            onToggleMute();
          }}
          aria-label={muted ? ui.soundOff : ui.soundOn}
          data-testid="audio-mute-btn"
          className="p-1.5 text-[#f8f1e2] hover:text-[#f0be52] min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer transition-transform active:scale-[0.97]"
        >
          <PixelSpeaker className="w-5 h-5" muted={muted} />
        </button>
      </PixelTooltip>

      <PixelTooltip content={ui.audioMixerTitle}>
        <button
          type="button"
          onClick={() => {
            onUnlockAudio?.();
            setOpen((prev) => !prev);
          }}
          aria-expanded={open}
          aria-label={ui.audioMixerTitle}
          data-testid="audio-mixer-toggle"
          className="p-1.5 text-[#f0be52] hover:text-[#f8f1e2] min-w-[32px] min-h-[36px] flex items-center justify-center cursor-pointer transition-transform active:scale-[0.97]"
        >
          <PixelMusic className="w-4 h-4" />
        </button>
      </PixelTooltip>

      {open && (
        <div
          data-testid="audio-mixer-popover"
          className="px-frame absolute right-0 top-10 z-50 w-52 p-3 flex flex-col gap-3 text-[#f8f1e2]"
        >
          <div className="flex items-center justify-between border-b-2 border-[#3e3554] pb-1.5">
            <span className="text-[11px] font-bold text-[#f0be52]">{ui.audioMixerTitle}</span>
            <button
              type="button"
              onClick={onToggleMute}
              className="text-[10px] font-bold text-[#efe3c8] hover:text-[#f0be52] underline cursor-pointer"
            >
              {muted ? ui.unmuteBtn : ui.muteBtn}
            </button>
          </div>

          <label className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between font-semibold">
              <span>{ui.musicVolumeLabel}</span>
              <span className="font-mono-num text-[#f0be52]">{Math.round(musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              aria-label={ui.musicVolumeLabel}
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => {
                onUnlockAudio?.();
                onChangeMusicVolume(Number(e.target.value) / 100);
              }}
              className="pixel-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between font-semibold">
              <span>{ui.sfxVolumeLabel}</span>
              <span className="font-mono-num text-[#f0be52]">{Math.round(sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              aria-label={ui.sfxVolumeLabel}
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => {
                onUnlockAudio?.();
                onChangeSfxVolume(Number(e.target.value) / 100);
              }}
              className="pixel-slider w-full"
            />
          </label>
        </div>
      )}
    </div>
  );
};

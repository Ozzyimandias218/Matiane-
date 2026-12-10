import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getUi } from '../data/i18n';
import { useReducedMotion } from '../game/springs';
import { Language } from '../types/game';
import {
  findGeorgianSpeechVoice,
  getCachedOrFetchTtsAudio,
} from '../utils/ttsCache';
import {
  PixelQuillWriting,
  PixelSoundBars,
  PixelSpeaker,
} from './PixelIcons';
import { PixelTooltip } from './PixelTooltip';

export type VoicePlayerState = 'ready' | 'loading' | 'playing' | 'error' | 'hidden';

interface VoiceQuotePlayerProps {
  text: string;
  dateKey: string;
  language: Language;
  muted: boolean;
  tone?: 'light' | 'dark';
  className?: string;
}

const IDLE_BARS = [0.22, 0.45, 0.35, 0.52, 0.28];

export const VoiceQuotePlayer: React.FC<VoiceQuotePlayerProps> = ({
  text,
  dateKey,
  language,
  muted,
  tone = 'light',
  className = '',
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();

  const [playerState, setPlayerState] = useState<VoicePlayerState>('ready');
  const [progress, setProgress] = useState(0);
  const [barLevels, setBarLevels] = useState<number[]>(IDLE_BARS);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const speechTimerRef = useRef<number>(0);

  const stopPlayback = useCallback(() => {
    window.cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;

    if (speechTimerRef.current) {
      window.clearInterval(speechTimerRef.current);
      speechTimerRef.current = 0;
    }

    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cleanup error
      }
    }

    setProgress(0);
    setBarLevels(IDLE_BARS);
  }, []);

  // Reset cleanly whenever quote text or Georgia day changes
  useEffect(() => {
    stopPlayback();
    setPlayerState('ready');
    return () => {
      stopPlayback();
    };
  }, [text, dateKey, stopPlayback]);

  // Respect global mute toggle immediately
  useEffect(() => {
    if (muted) {
      stopPlayback();
      setPlayerState((prev) => (prev === 'hidden' ? 'hidden' : 'ready'));
    }
  }, [muted, stopPlayback]);

  // Clean up AudioContext on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopPlayback]);

  const startSpeechSynthesisFallback = useCallback(
    (georgianVoice: SpeechSynthesisVoice) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setPlayerState('hidden');
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = georgianVoice;
      utterance.lang = georgianVoice.lang || 'ka-GE';
      utterance.rate = 0.94;

      const estimatedMs = Math.max(1800, text.length * 75);
      const startMs = Date.now();

      utterance.onstart = () => {
        setPlayerState('playing');
      };
      utterance.onend = () => {
        window.clearInterval(speechTimerRef.current);
        speechTimerRef.current = 0;
        setProgress(0);
        setBarLevels(IDLE_BARS);
        setPlayerState('ready');
      };
      utterance.onerror = () => {
        window.clearInterval(speechTimerRef.current);
        speechTimerRef.current = 0;
        setPlayerState('hidden');
      };

      setPlayerState('playing');
      speechTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startMs;
        setProgress(Math.min(0.98, elapsed / estimatedMs));
        if (!reduced) {
          const t = elapsed * 0.012;
          setBarLevels([
            0.25 + 0.55 * Math.abs(Math.sin(t)),
            0.3 + 0.65 * Math.abs(Math.sin(t * 1.3 + 1)),
            0.35 + 0.6 * Math.abs(Math.sin(t * 0.9 + 2)),
            0.25 + 0.65 * Math.abs(Math.sin(t * 1.5 + 3)),
            0.2 + 0.5 * Math.abs(Math.sin(t * 1.1 + 4)),
          ]);
        }
      }, 90);

      synth.speak(utterance);
    },
    [reduced, text]
  );

  const handleTogglePlay = async () => {
    if (muted || playerState === 'hidden') return;

    if (playerState === 'playing' || playerState === 'loading') {
      stopPlayback();
      setPlayerState('ready');
      return;
    }

    stopPlayback();
    setPlayerState('loading');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { blob } = await getCachedOrFetchTtsAudio({
        dateKey,
        text,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      const objectUrl = URL.createObjectURL(blob);
      audioUrlRef.current = objectUrl;

      const audio = new Audio(objectUrl);
      audio.preload = 'auto';
      audioRef.current = audio;

      // Wire Web Audio AnalyserNode for real-time pixel frequency bars
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      let analyser: AnalyserNode | null = null;
      if (AudioCtx) {
        try {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
            audioCtxRef.current = new AudioCtx();
          }
          const ctx = audioCtxRef.current;
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const source = ctx.createMediaElementSource(audio);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          analyserRef.current = analyser;
        } catch {
          analyser = null;
        }
      }

      const freqBins = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

      const tickMeter = () => {
        if (!audioRef.current) return;
        const el = audioRef.current;
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
        if (dur > 0) {
          setProgress(Math.max(0, Math.min(1, el.currentTime / dur)));
        }

        if (!reduced && analyser && freqBins) {
          analyser.getByteFrequencyData(freqBins);
          // Sample 5 vocal-band bins for the 5 stepped pixel columns
          const indices = [1, 3, 5, 7, 10];
          const next = indices.map((binIdx) => {
            const val = freqBins[Math.min(binIdx, freqBins.length - 1)] ?? 0;
            return Math.min(1, (val / 255) * 1.25);
          });
          setBarLevels(next);
        } else if (!reduced) {
          const t = el.currentTime * 9;
          setBarLevels([
            0.25 + 0.55 * Math.abs(Math.sin(t)),
            0.35 + 0.6 * Math.abs(Math.sin(t + 1.2)),
            0.4 + 0.55 * Math.abs(Math.sin(t + 2.4)),
            0.3 + 0.6 * Math.abs(Math.sin(t + 3.1)),
            0.2 + 0.5 * Math.abs(Math.sin(t + 4.3)),
          ]);
        }

        if (!el.paused && !el.ended) {
          rafRef.current = window.requestAnimationFrame(tickMeter);
        }
      };

      audio.onended = () => {
        stopPlayback();
        setPlayerState('ready');
      };

      audio.onerror = async () => {
        stopPlayback();
        setPlayerState('error');
        const kaVoice = await findGeorgianSpeechVoice();
        if (kaVoice) {
          startSpeechSynthesisFallback(kaVoice);
        } else {
          setPlayerState('hidden');
        }
      };

      await audio.play();
      setPlayerState('playing');
      rafRef.current = window.requestAnimationFrame(tickMeter);
    } catch {
      if (controller.signal.aborted) return;
      // Silent fallback: browser speechSynthesis ONLY if a ka-GE/ka voice exists; otherwise hide button quietly
      setPlayerState('error');
      const kaVoice = await findGeorgianSpeechVoice();
      if (kaVoice) {
        startSpeechSynthesisFallback(kaVoice);
      } else {
        setPlayerState('hidden');
      }
    }
  };

  if (playerState === 'hidden') {
    return null;
  }

  const isLightSurface = tone === 'light';
  const btnColors = isLightSurface
    ? 'bg-[#efe3c8] text-[#231814] hover:bg-[#dfd3b8]'
    : 'bg-[#261e40] text-[#f8f1e2] hover:bg-[#3e3554]';
  const trackBg = isLightSurface ? 'bg-[#dfd3b8]' : 'bg-[#0c0916]/60';
  const trackFill = isLightSurface ? 'bg-[#8c1d32]' : 'bg-[#f0be52]';

  const tooltipText = muted
    ? ui.soundOff
    : playerState === 'loading'
      ? ui.loadingVoice
      : playerState === 'playing'
        ? ui.stopVoice
        : ui.listenGeorgian;

  return (
    <div
      data-testid="voice-quote-player"
      data-voice-state={playerState}
      className={`inline-flex items-center gap-2 shrink-0 ${className}`}
    >
      <PixelTooltip content={tooltipText}>
        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={muted}
          aria-label={tooltipText}
          data-testid="voice-quote-btn"
          className={`px-btn ${btnColors} px-2.5 py-1.5 min-h-[34px] min-w-[38px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed`}
        >
          {playerState === 'loading' ? (
            <PixelQuillWriting className="w-5 h-4 shrink-0" tone={tone} />
          ) : playerState === 'playing' ? (
            <PixelSoundBars levels={barLevels} tone={tone} className="w-6 h-4 shrink-0" />
          ) : (
            <PixelSpeaker className="w-4 h-4 shrink-0" muted={muted} />
          )}

          {playerState === 'loading' && (
            <span className="text-[11px] font-bold hidden sm:inline">{ui.loadingVoice}</span>
          )}
        </button>
      </PixelTooltip>

      {/* Thin pixel progress bar driven by audio.currentTime / audio.duration */}
      {playerState === 'playing' && (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          data-testid="voice-progress-bar"
          className={`w-16 sm:w-20 h-[4px] ${trackBg} border border-[#0c0916] overflow-hidden`}
        >
          <div
            className={`h-full ${trackFill}`}
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
};

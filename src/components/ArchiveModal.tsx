import React, { useEffect, useMemo, useState } from 'react';
import { getUi } from '../data/i18n';
import { getArchiveDateKeys, LAUNCH_DATE_KEY } from '../game/daily';
import { useReducedMotion, useSpringValue } from '../game/springs';
import { ArchiveRecordSummary, DailyRecord, Language } from '../types/game';
import { soundFx } from '../utils/sound';
import { PixelCalendar, PixelCheck, PixelCrown, PixelCross } from './PixelIcons';

interface ArchiveModalProps {
  open: boolean;
  todayDateKey: string;
  todayRecord: DailyRecord | null;
  archiveRecords: Record<string, ArchiveRecordSummary>;
  language: Language;
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
}

const WEEKDAYS_KA = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

function formatMonthLabel(monthKey: string, language: Language): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 15));
  return new Intl.DateTimeFormat(language === 'ka' ? 'ka-GE' : 'en-US', {
    year: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

function getCalendarCells(monthKey: string): Array<string | null> {
  const [year, month] = monthKey.split('-').map(Number);
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mondayFirstOffset = (firstDay.getUTCDay() + 6) % 7;

  const cells: Array<string | null> = [];
  for (let i = 0; i < mondayFirstOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const dd = String(day).padStart(2, '0');
    cells.push(`${monthKey}-${dd}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export const ArchiveModal: React.FC<ArchiveModalProps> = ({
  open,
  todayDateKey,
  todayRecord,
  archiveRecords,
  language,
  onSelectDate,
  onClose,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();
  const spring = useSpringValue(open ? 1 : 0, 0);

  const playableDates = useMemo(() => getArchiveDateKeys(todayDateKey), [todayDateKey]);
  const months = useMemo(() => {
    const set = new Set<string>();
    set.add(monthKeyOf(LAUNCH_DATE_KEY));
    for (const d of playableDates) {
      set.add(monthKeyOf(d));
    }
    set.add(monthKeyOf(todayDateKey));
    return Array.from(set).sort();
  }, [playableDates, todayDateKey]);

  const [selectedMonth, setSelectedMonth] = useState(() => monthKeyOf(todayDateKey));

  useEffect(() => {
    if (open) {
      setSelectedMonth(monthKeyOf(todayDateKey));
    }
  }, [open, todayDateKey]);

  if (!open) return null;

  const monthIdx = Math.max(0, months.indexOf(selectedMonth));
  const activeMonth = months[monthIdx] || monthKeyOf(todayDateKey);
  const cells = getCalendarCells(activeMonth);
  const weekdays = language === 'ka' ? WEEKDAYS_KA : WEEKDAYS_EN;
  const playableSet = new Set(playableDates);

  const scale = reduced ? 1 : 0.96 + 0.04 * spring;
  const opacity = Math.max(0, Math.min(1, spring));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0c0916]/80 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={ui.archiveTitle}
      data-testid="archive-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundFx.playPress();
          onClose();
        }
      }}
    >
      <div
        className="artifact-manuscript w-full max-w-2xl p-4 sm:p-6 flex flex-col gap-4 my-auto"
        style={{ transform: `scale(${scale})`, opacity, transformOrigin: 'center center' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#dfd3b8] pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PixelCalendar className="w-6 h-6 shrink-0" />
            <div className="min-w-0">
              <h2
                className={`text-lg sm:text-xl font-extrabold text-[#8c1d32] ${
                  language === 'en' ? 'font-pixel' : 'font-ka-serif'
                }`}
              >
                {ui.archiveTitle}
              </h2>
              <p className="text-xs text-[#3e3554] mt-0.5 leading-snug">{ui.archiveDesc}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playPress();
              onClose();
            }}
            data-testid="archive-close-btn"
            className="px-btn bg-[#261e40] text-[#f8f1e2] p-2 min-w-[38px] min-h-[38px] flex items-center justify-center cursor-pointer shrink-0"
            aria-label={ui.closeBtn}
          >
            <PixelCross className="w-4 h-4" />
          </button>
        </div>

        {/* Month Switcher + Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={monthIdx <= 0}
              onClick={() => {
                soundFx.playPress();
                setSelectedMonth(months[monthIdx - 1]);
              }}
              className="px-btn bg-[#261e40] text-[#f8f1e2] px-2.5 py-1 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              &lt;
            </button>
            <span className="text-sm font-extrabold text-[#231814] font-ka min-w-[140px] text-center">
              {formatMonthLabel(activeMonth, language)}
            </span>
            <button
              type="button"
              disabled={monthIdx >= months.length - 1}
              onClick={() => {
                soundFx.playPress();
                setSelectedMonth(months[monthIdx + 1]);
              }}
              className="px-btn bg-[#261e40] text-[#f8f1e2] px-2.5 py-1 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              &gt;
            </button>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-bold text-[#3e3554]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#3b8558] border border-[#0c0916] inline-block" />
              {ui.archiveCompleted}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#8c1d32] border border-[#0c0916] inline-block" />
              {ui.archiveMissed}
            </span>
          </div>
        </div>

        {/* Pixel Calendar Grid */}
        <div className="px-frame p-2.5 sm:p-3">
          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {weekdays.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] sm:text-[11px] font-bold text-[#a69ea8] py-0.5"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((dateKey, idx) => {
              if (!dateKey) {
                return <div key={`empty-${idx}`} className="h-14 sm:h-16 bg-[#0c0916]/30" />;
              }

              const dayNum = Number(dateKey.slice(8, 10));
              const isToday = dateKey === todayDateKey;
              const isPlayablePast = playableSet.has(dateKey) && !isToday;
              const isBeforeLaunch = dateKey < LAUNCH_DATE_KEY;
              const isFuture = dateKey > todayDateKey;

              const archSummary = archiveRecords[dateKey];
              const completedScore = isToday
                ? todayRecord?.totalScore ?? null
                : archSummary?.totalScore ?? null;
              const isCompleted = completedScore !== null;
              const isMissed = isPlayablePast && !isCompleted;

              const enabled = isPlayablePast || isToday;

              return (
                <button
                  key={dateKey}
                  type="button"
                  disabled={!enabled}
                  data-testid={`archive-day-${dateKey}`}
                  onClick={() => {
                    if (!enabled) return;
                    soundFx.playStart();
                    onSelectDate(dateKey);
                  }}
                  className={`h-14 sm:h-16 p-1 border-2 border-[#0c0916] flex flex-col items-center justify-between text-center transition-transform ${
                    enabled ? 'cursor-pointer hover:brightness-110 active:scale-[0.97]' : 'opacity-35 cursor-default'
                  } ${
                    isToday
                      ? 'bg-[#d4922a] text-[#0c0916]'
                      : isCompleted
                        ? 'bg-[#3b8558] text-[#f8f1e2]'
                        : isMissed
                          ? 'bg-[#8c1d32] text-[#f8f1e2]'
                          : isBeforeLaunch || isFuture
                            ? 'bg-[#17112b] text-[#6e657a]'
                            : 'bg-[#261e40] text-[#efe3c8]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between px-0.5 leading-none">
                    <span className="font-mono-num text-[11px] font-extrabold">{dayNum}</span>
                    {isToday ? (
                      <PixelCrown className="w-3 h-3" state="lit" />
                    ) : isCompleted ? (
                      <PixelCheck className="w-3 h-3" />
                    ) : null}
                  </div>

                  <div className="w-full font-mono-num text-[9px] sm:text-[10px] font-bold leading-tight truncate">
                    {isCompleted
                      ? ui.archiveScoreShort(completedScore)
                      : isMissed
                        ? ui.archivePlayDay
                        : isToday
                          ? ui.dailyTag
                          : '—'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

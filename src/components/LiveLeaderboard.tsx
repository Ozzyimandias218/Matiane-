import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getUi } from '../data/i18n';
import {
  canRenameToday,
  detectFlashingRowIds,
  LeaderboardEntry,
  PlayerOutsideTopSummary,
} from '../game/leaderboard';
import {
  VelocitySpring,
  useReducedMotion,
  useSpringValue,
} from '../game/springs';
import { Language } from '../types/game';
import { LeaderboardConnectionStatus } from '../utils/leaderboardSync';
import { PixelEdit, PixelMedal } from './PixelIcons';
import { PixelTooltip } from './PixelTooltip';

interface LiveLeaderboardProps {
  dateKey: string;
  language: Language;
  entries: LeaderboardEntry[];
  connectionStatus: LeaderboardConnectionStatus;
  currentUserId: string | null;
  outsideTopRow: PlayerOutsideTopSummary | null;
  playerName: string | null;
  renamedDateKey: string;
  onRequestRename: () => void;
}

export const LiveLeaderboard: React.FC<LiveLeaderboardProps> = ({
  dateKey,
  language,
  entries,
  connectionStatus,
  currentUserId,
  outsideTopRow,
  playerName,
  renamedDateKey,
  onRequestRename,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();

  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerSpring = useSpringValue(mobileOpen ? 1 : 0, 0);

  // FLIP state for smooth vertical spring reordering when ranks shift
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevTopRectsRef = useRef<Map<string, number>>(new Map());
  const prevEntriesRef = useRef<LeaderboardEntry[]>([]);
  const flipRafRef = useRef<number>(0);

  // Gold highlight flash for newly entered or score-boosted rows
  const [flashingIds, setFlashingIds] = useState<Set<string>>(new Set());

  // Swipe gesture refs for mobile slide-over tab/panel
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevEntriesRef.current.length > 0 && entries.length > 0) {
      const nextFlash = detectFlashingRowIds(prevEntriesRef.current, entries);
      if (nextFlash.size > 0) {
        setFlashingIds(nextFlash);
        const timer = window.setTimeout(() => {
          setFlashingIds(new Set());
        }, 900);
        prevEntriesRef.current = entries;
        return () => window.clearTimeout(timer);
      }
    }
    prevEntriesRef.current = entries;
    return undefined;
  }, [entries]);

  // FLIP (First, Last, Invert, Play) row slide driven by VelocitySpring
  useLayoutEffect(() => {
    window.cancelAnimationFrame(flipRafRef.current);

    const nextRects = new Map<string, number>();
    for (const row of entries) {
      const el = rowRefs.current.get(row.userId);
      if (el) {
        nextRects.set(row.userId, el.getBoundingClientRect().top);
      }
    }

    if (reduced || prevTopRectsRef.current.size === 0) {
      prevTopRectsRef.current = nextRects;
      return;
    }

    const activeSprings: Array<{
      el: HTMLDivElement;
      spring: VelocitySpring;
    }> = [];

    for (const row of entries) {
      const el = rowRefs.current.get(row.userId);
      const prevTop = prevTopRectsRef.current.get(row.userId);
      const nextTop = nextRects.get(row.userId);
      if (el && typeof prevTop === 'number' && typeof nextTop === 'number') {
        const deltaY = prevTop - nextTop;
        if (Math.abs(deltaY) >= 1) {
          const spring = new VelocitySpring(deltaY, {
            stiffness: 300,
            damping: 26,
            mass: 1,
          });
          spring.setTarget(0);
          el.style.transform = `translate3d(0, ${deltaY}px, 0)`;
          activeSprings.push({ el, spring });
        }
      }
    }

    prevTopRectsRef.current = nextRects;
    if (activeSprings.length === 0) return;

    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      let anyMoving = false;
      for (const item of activeSprings) {
        const val = item.spring.step(dt);
        if (!item.spring.isAtRest()) {
          item.el.style.transform = `translate3d(0, ${val.toFixed(2)}px, 0)`;
          anyMoving = true;
        } else {
          item.el.style.transform = '';
        }
      }
      if (anyMoving) {
        flipRafRef.current = window.requestAnimationFrame(tick);
      }
    };

    flipRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(flipRafRef.current);
      for (const item of activeSprings) {
        item.el.style.transform = '';
      }
    };
  }, [entries, reduced]);

  const renameAllowed = canRenameToday(renamedDateKey, dateKey);
  const isLive = connectionStatus === 'live';
  const isLoading = connectionStatus === 'loading';

  const renderNoticeBoardContent = () => (
    <div
      data-testid="leaderboard-board"
      className="px-frame bg-[#17112b]/95 text-[#f8f1e2] w-[160px] flex flex-col select-none"
    >
      {/* Carved Notice Board Header: Pulsing LIVE pixel dot + Player rename trigger */}
      <div className="px-2 py-1.5 border-b-2 border-[#0c0916] bg-[#261e40] flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            aria-hidden="true"
            data-testid="leaderboard-live-dot"
            className={`w-2 h-2 inline-block shrink-0 ${
              isLive ? 'bg-[#64c486] anim-pixel-pulse' : 'bg-[#6e657a]'
            }`}
          />
          <span className="font-pixel text-[9px] font-bold tracking-wider text-[#efe3c8]">
            {isLive ? ui.lbLive : ui.lbOffline}
          </span>
        </div>

        <span className="text-[10px] font-bold text-[#f0be52] truncate">
          {ui.lbTitle}
        </span>
      </div>

      {/* Body: Loading 10-Row Skeleton | Empty State | Ranked Top 10 */}
      <div className="p-1.5 flex flex-col gap-0.5 min-h-[212px]">
        {isLoading ? (
          <div data-testid="leaderboard-skeleton" className="flex flex-col gap-1 py-0.5">
            {Array.from({ length: 10 }, (_, idx) => (
              <div
                key={idx}
                className="h-[18px] px-1 bg-[#261e40]/75 flex items-center justify-between gap-1.5"
              >
                <span className="w-3 h-2 bg-[#3e3554]" />
                <span className="h-2 flex-1 bg-[#3e3554]" />
                <span className="w-7 h-2 bg-[#3e3554]" />
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div
            data-testid="leaderboard-empty"
            className="flex-1 flex flex-col items-center justify-center text-center px-2 py-8 text-[11px] font-bold text-[#a69ea8] leading-snug"
          >
            {ui.lbEmpty}
          </div>
        ) : (
          <div data-testid="leaderboard-rows" className="flex flex-col gap-0.5">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = Boolean(currentUserId && entry.userId === currentUserId);
              const isFlashing = !reduced && flashingIds.has(entry.userId);

              return (
                <div
                  key={entry.userId}
                  ref={(el) => {
                    if (el) {
                      rowRefs.current.set(entry.userId, el);
                    } else {
                      rowRefs.current.delete(entry.userId);
                    }
                  }}
                  data-testid={`leaderboard-row-${rank}`}
                  className={`h-[19px] px-1 flex items-center gap-1 text-[11px] leading-none border ${
                    isMe
                      ? 'border-[#f0be52] bg-[#f0be52]/18 text-[#f0be52] font-extrabold'
                      : 'border-transparent text-[#efe3c8]'
                  } ${isFlashing ? 'anim-gold-flash' : ''}`}
                >
                  {/* Column 1: Rank or Top-3 Pixel Medal */}
                  <span className="w-4 shrink-0 flex items-center justify-center font-mono-num text-[10px] font-bold text-[#a69ea8]">
                    {rank <= 3 ? (
                      <PixelMedal place={rank as 1 | 2 | 3} className="w-3.5 h-3.5" />
                    ) : (
                      rank
                    )}
                  </span>

                  {/* Column 2: Truncated Name with Full Name Tooltip */}
                  <PixelTooltip content={entry.name} align="right">
                    <span className="flex-1 min-w-0 truncate font-ka text-[10.5px]">
                      {entry.name}
                    </span>
                  </PixelTooltip>

                  {/* Column 3: Score */}
                  <span className="shrink-0 font-mono-num text-[10px] font-bold tabular-nums text-[#f0be52]">
                    {entry.score}
                  </span>
                </div>
              );
            })}

            {/* Player Outside Top 10 Highlighted Extra Row */}
            {outsideTopRow && (
              <div
                data-testid="leaderboard-outside-you"
                className="mt-1 pt-1 border-t-2 border-[#3e3554]"
              >
                <div className="h-[20px] px-1 border border-[#f0be52] bg-[#f0be52]/18 text-[#f0be52] font-extrabold flex items-center gap-1 text-[10.5px] leading-none">
                  <span className="shrink-0 font-mono-num text-[10px]">
                    #{outsideTopRow.rank}
                  </span>
                  <PixelTooltip content={outsideTopRow.entry.name} align="right">
                    <span className="flex-1 min-w-0 truncate font-ka">
                      {ui.lbYouTag}
                    </span>
                  </PixelTooltip>
                  <span className="shrink-0 font-mono-num text-[10px] tabular-nums">
                    {outsideTopRow.entry.score}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer: Player's Display Name + Once-Per-Day Rename Button */}
      <div className="px-2 py-1 border-t-2 border-[#0c0916] bg-[#261e40]/80 flex items-center justify-between gap-1">
        <PixelTooltip content={playerName || ui.lbNameSetupTitle} align="right">
          <span className="text-[10px] font-ka font-bold text-[#efe3c8] truncate min-w-0 flex-1">
            {playerName || '—'}
          </span>
        </PixelTooltip>
        <PixelTooltip
          content={renameAllowed ? ui.lbRenameTitle : ui.lbRenameLocked}
          align="right"
        >
          <button
            type="button"
            onClick={onRequestRename}
            disabled={!renameAllowed && Boolean(playerName)}
            aria-label={renameAllowed ? ui.lbRenameTitle : ui.lbRenameLocked}
            data-testid="leaderboard-rename-btn"
            className="p-0.5 text-[#f0be52] hover:text-[#f8f1e2] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <PixelEdit className="w-3 h-3" />
          </button>
        </PixelTooltip>
      </div>
    </div>
  );

  const drawerOffsetPx = reduced ? 0 : Math.round((1 - drawerSpring) * 160);

  return (
    <>
      {/* Desktop: Fixed Right-Edge ~160px World-Grounded Notice Slab (Never overlaps question/answers) */}
      <aside
        aria-label={ui.lbTitle}
        data-testid="leaderboard-desktop"
        className="hidden lg:block fixed right-2.5 top-16 z-30"
      >
        {renderNoticeBoardContent()}
      </aside>

      {/* Mobile / Narrow Screens: Collapsible Right-Edge Pixel Tab + Velocity-Spring Drawer */}
      <div className="lg:hidden">
        {mobileOpen && (
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-[#0c0916]/45"
            aria-hidden="true"
          />
        )}

        <div
          data-testid="leaderboard-mobile-drawer"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            const endX = e.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (startX === null || endX === null) return;
            const dx = endX - startX;
            if (!mobileOpen && dx < -30) setMobileOpen(true);
            if (mobileOpen && dx > 30) setMobileOpen(false);
          }}
          className="fixed right-0 top-20 z-40 flex items-start"
          style={{
            transform: `translate3d(${mobileOpen || (!reduced && drawerSpring > 0.01) ? drawerOffsetPx : 160}px, 0, 0)`,
          }}
        >
          {/* Edge Pixel Tab */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={ui.lbOpenTab}
            data-testid="leaderboard-mobile-tab"
            className="px-frame bg-[#261e40] text-[#f0be52] px-1.5 py-2.5 flex flex-col items-center gap-1 cursor-pointer -mr-[2px] min-h-[56px]"
          >
            <span
              className={`w-2 h-2 inline-block ${
                isLive ? 'bg-[#64c486] anim-pixel-pulse' : 'bg-[#6e657a]'
              }`}
            />
            <PixelMedal place={1} className="w-3.5 h-3.5" />
            <span className="font-pixel text-[8px] font-bold tracking-tight [writing-mode:vertical-rl]">
              {ui.lbOpenTab}
            </span>
          </button>

          {/* Drawer Notice Board */}
          <div>{renderNoticeBoardContent()}</div>
        </div>
      </div>
    </>
  );
};

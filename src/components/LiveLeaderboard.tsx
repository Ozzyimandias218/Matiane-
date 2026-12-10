import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getUi } from '../data/i18n';
import {
  canRenameToday,
  detectFlashingRowIds,
  LeaderboardEntry,
  MAX_ROOM_MEMBERS,
  normalizeRoomCode,
  PlayerOutsideTopSummary,
} from '../game/leaderboard';
import {
  VelocitySpring,
  useReducedMotion,
  useSpringValue,
} from '../game/springs';
import { Language } from '../types/game';
import { LeaderboardConnectionStatus } from '../utils/leaderboardSync';
import { soundFx } from '../utils/sound';
import { PixelCheck, PixelEdit, PixelMedal, PixelShare, PixelUsers } from './PixelIcons';
import { PixelTooltip } from './PixelTooltip';

export type LeaderboardScope = 'world' | 'friends';

interface LiveLeaderboardProps {
  dateKey: string;
  language: Language;
  scope: LeaderboardScope;
  onChangeScope: (scope: LeaderboardScope) => void;
  worldEntries: LeaderboardEntry[];
  worldConnectionStatus: LeaderboardConnectionStatus;
  outsideTopRow: PlayerOutsideTopSummary | null;
  friendsEntries: LeaderboardEntry[];
  friendsConnectionStatus: LeaderboardConnectionStatus;
  roomCode: string;
  roomMemberCount: number;
  roomBusy: boolean;
  roomError: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClearRoomError: () => void;
  currentUserId: string | null;
  playerName: string | null;
  renamedDateKey: string;
  onRequestRename: () => void;
}

export const LiveLeaderboard: React.FC<LiveLeaderboardProps> = ({
  dateKey,
  language,
  scope,
  onChangeScope,
  worldEntries,
  worldConnectionStatus,
  outsideTopRow,
  friendsEntries,
  friendsConnectionStatus,
  roomCode,
  roomMemberCount,
  roomBusy,
  roomError,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClearRoomError,
  currentUserId,
  playerName,
  renamedDateKey,
  onRequestRename,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);
  const drawerSpring = useSpringValue(mobileOpen ? 1 : 0, 0);

  const entries = scope === 'world' ? worldEntries : friendsEntries.slice(0, 10);
  const connectionStatus =
    scope === 'world' ? worldConnectionStatus : friendsConnectionStatus;

  const myFriendsIdx =
    scope === 'friends' && currentUserId
      ? friendsEntries.findIndex((r) => r.userId === currentUserId)
      : -1;
  const friendsOutsideTop: PlayerOutsideTopSummary | null =
    myFriendsIdx >= 10
      ? {
          rank: myFriendsIdx + 1,
          entry: friendsEntries[myFriendsIdx],
        }
      : null;

  const activeOutsideTopRow = scope === 'world' ? outsideTopRow : friendsOutsideTop;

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

  const resolveRoomErrorText = (errCode: string | null): string | null => {
    if (!errCode) return null;
    switch (errCode) {
      case 'invalid_code':
        return ui.friendErrInvalid;
      case 'not_found':
        return ui.friendErrNotFound;
      case 'room_full':
        return ui.friendErrFull;
      case 'already_in_room':
        return ui.friendErrAlreadyIn;
      default:
        return ui.friendErrOffline;
    }
  };

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    soundFx.playPress();
    const inviteUrl = `${window.location.origin}/?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = inviteUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setInviteCopied(true);
    window.setTimeout(() => setInviteCopied(false), 2000);
  };

  const renderRankTable = () => {
    if (isLoading) {
      return (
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
      );
    }

    if (entries.length === 0) {
      return (
        <div
          data-testid="leaderboard-empty"
          className="flex-1 flex flex-col items-center justify-center text-center px-2 py-8 text-[11px] font-bold text-[#a69ea8] leading-snug"
        >
          {ui.lbEmpty}
        </div>
      );
    }

    return (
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
              <span className="w-4 shrink-0 flex items-center justify-center font-mono-num text-[10px] font-bold text-[#a69ea8]">
                {rank <= 3 ? (
                  <PixelMedal place={rank as 1 | 2 | 3} className="w-3.5 h-3.5" />
                ) : (
                  rank
                )}
              </span>

              <PixelTooltip content={entry.name} align="right">
                <span className="flex-1 min-w-0 truncate font-ka text-[10.5px]">
                  {entry.name}
                </span>
              </PixelTooltip>

              <span className="shrink-0 font-mono-num text-[10px] font-bold tabular-nums text-[#f0be52]">
                {entry.score}
              </span>
            </div>
          );
        })}

        {activeOutsideTopRow && (
          <div
            data-testid="leaderboard-outside-you"
            className="mt-1 pt-1 border-t-2 border-[#3e3554]"
          >
            <div className="h-[20px] px-1 border border-[#f0be52] bg-[#f0be52]/18 text-[#f0be52] font-extrabold flex items-center gap-1 text-[10.5px] leading-none">
              <span className="shrink-0 font-mono-num text-[10px]">
                #{activeOutsideTopRow.rank}
              </span>
              <PixelTooltip content={activeOutsideTopRow.entry.name} align="right">
                <span className="flex-1 min-w-0 truncate font-ka">
                  {ui.lbYouTag}
                </span>
              </PixelTooltip>
              <span className="shrink-0 font-mono-num text-[10px] tabular-nums">
                {activeOutsideTopRow.entry.score}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderFriendsControls = () => {
    const errorMsg = resolveRoomErrorText(roomError);

    if (!roomCode) {
      return (
        <div data-testid="friends-room-setup" className="p-2 flex flex-col gap-2.5 min-h-[212px]">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#efe3c8] leading-snug">
            <PixelUsers className="w-3.5 h-3.5 shrink-0 text-[#f0be52]" />
            <span>{ui.friendRoomEmpty}</span>
          </div>

          <button
            type="button"
            disabled={roomBusy}
            data-testid="friends-create-btn"
            onClick={() => {
              soundFx.playPress();
              onCreateRoom();
            }}
            className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-extrabold px-2 py-1.5 text-[11px] cursor-pointer disabled:opacity-50"
          >
            {ui.friendCreateRoom}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              soundFx.playPress();
              onJoinRoom(joinInput);
            }}
            className="flex flex-col gap-1.5 pt-1.5 border-t border-[#3e3554]"
          >
            <input
              type="text"
              maxLength={6}
              value={joinInput}
              onChange={(e) => {
                if (roomError) onClearRoomError();
                setJoinInput(normalizeRoomCode(e.target.value));
              }}
              placeholder={ui.friendJoinPlaceholder}
              aria-label={ui.friendJoinPlaceholder}
              data-testid="friends-code-input"
              className="w-full bg-[#0c0916] border-2 border-[#3e3554] px-2 py-1 text-center font-mono-num text-xs font-bold tracking-widest text-[#f0be52] placeholder:text-[#6e657a] focus:outline-none focus:border-[#f0be52]"
            />
            <button
              type="submit"
              disabled={roomBusy || joinInput.length < 6}
              data-testid="friends-join-btn"
              className="px-btn bg-[#261e40] text-[#f8f1e2] font-bold px-2 py-1 text-[11px] cursor-pointer disabled:opacity-45"
            >
              {ui.friendJoinBtn}
            </button>
          </form>

          {errorMsg && (
            <div data-testid="friends-room-error" className="text-[10px] font-bold text-[#c42b48]">
              {errorMsg}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col">
        {/* Room code strip + invite copy + member count */}
        <div className="px-1.5 py-1 bg-[#0c0916]/60 border-b border-[#3e3554] flex items-center justify-between gap-1">
          <span
            data-testid="friends-room-code"
            className="font-mono-num text-[10px] font-extrabold text-[#f0be52] tracking-wider"
          >
            {roomCode}
          </span>
          <span className="font-mono-num text-[9.5px] text-[#a69ea8]">
            {Math.min(roomMemberCount, MAX_ROOM_MEMBERS)}/{MAX_ROOM_MEMBERS}
          </span>
          <button
            type="button"
            onClick={handleCopyInvite}
            data-testid="friends-copy-invite-btn"
            className="text-[9.5px] font-bold text-[#efe3c8] hover:text-[#f0be52] inline-flex items-center gap-0.5 cursor-pointer"
          >
            {inviteCopied ? (
              <PixelCheck className="w-2.5 h-2.5" />
            ) : (
              <PixelShare className="w-2.5 h-2.5" />
            )}
            <span>{inviteCopied ? ui.friendInviteCopied : ui.friendCopyInvite}</span>
          </button>
        </div>

        <div className="p-1.5 flex flex-col gap-0.5 min-h-[178px]">{renderRankTable()}</div>

        <div className="px-1.5 pb-1.5 flex justify-end">
          <button
            type="button"
            disabled={roomBusy}
            onClick={() => {
              soundFx.playPress();
              onLeaveRoom();
            }}
            data-testid="friends-leave-btn"
            className="text-[9.5px] font-bold text-[#c42b48] hover:text-[#f8f1e2] underline cursor-pointer"
          >
            {ui.friendLeaveRoom}
          </button>
        </div>
      </div>
    );
  };

  const renderNoticeBoardContent = () => (
    <div
      data-testid="leaderboard-board"
      className="px-frame bg-[#17112b]/95 text-[#f8f1e2] w-[164px] flex flex-col select-none"
    >
      {/* Header: LIVE dot + TODAY label */}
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

      {/* World / Friends Segmented Switch */}
      <div className="grid grid-cols-2 border-b-2 border-[#0c0916] bg-[#0c0916]/60 text-[10px] font-bold">
        <button
          type="button"
          data-testid="lb-tab-world"
          onClick={() => {
            soundFx.playPress();
            onChangeScope('world');
          }}
          className={`py-1 text-center cursor-pointer transition-colors ${
            scope === 'world'
              ? 'bg-[#8c1d32] text-[#f8f1e2]'
              : 'text-[#a69ea8] hover:text-[#f8f1e2]'
          }`}
        >
          {ui.lbWorldTab}
        </button>
        <button
          type="button"
          data-testid="lb-tab-friends"
          onClick={() => {
            soundFx.playPress();
            onChangeScope('friends');
          }}
          className={`py-1 text-center cursor-pointer transition-colors border-l border-[#0c0916] ${
            scope === 'friends'
              ? 'bg-[#3b8558] text-[#f8f1e2]'
              : 'text-[#a69ea8] hover:text-[#f8f1e2]'
          }`}
        >
          {ui.lbFriendsTab}
        </button>
      </div>

      {/* Body */}
      {scope === 'world' ? (
        <div className="p-1.5 flex flex-col gap-0.5 min-h-[212px]">{renderRankTable()}</div>
      ) : (
        renderFriendsControls()
      )}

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

  const drawerOffsetPx = reduced ? 0 : Math.round((1 - drawerSpring) * 164);

  return (
    <>
      {/* Desktop: Fixed Right-Edge World-Grounded Notice Slab */}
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
          className="fixed right-0 top-64 z-40 flex items-start"
          style={{
            transform: `translate3d(${mobileOpen || (!reduced && drawerSpring > 0.01) ? drawerOffsetPx : 164}px, 0, 0)`,
          }}
        >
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

          <div>{renderNoticeBoardContent()}</div>
        </div>
      </div>
    </>
  );
};

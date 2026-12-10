import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BattleStage } from './components/BattleStage';
import { DisplayNameModal } from './components/DisplayNameModal';
import { LeaderboardScope, LiveLeaderboard } from './components/LiveLeaderboard';
import { ResultScreen } from './components/ResultScreen';
import { TitleScreen } from './components/TitleScreen';
import {
  getDailyQuestions,
  getGeorgiaDateInfo,
  getPracticeQuestions,
} from './game/daily';
import {
  buildOutsideTopRow,
  canRenameToday,
  extractRoomCodeFromSearch,
  isValidRoomCode,
  LeaderboardEntry,
  normalizeRoomCode,
  PlayerOutsideTopSummary,
} from './game/leaderboard';
import {
  CachedMonarchWiki,
  DailyRecord,
  GamePhase,
  GeneratedQuestion,
  Language,
  QuestionResult,
  StoredState,
} from './types/game';
import {
  createFriendRoom,
  fetchPlayerOwnRank,
  fetchPlayerProfile,
  joinFriendRoom,
  LeaderboardConnectionStatus,
  leaveFriendRoom,
  loadLocalPlayerName,
  renamePlayerDaily,
  saveInitialPlayerName,
  saveLocalPlayerName,
  submitDailyScoreOnce,
  submitRoomDailyScore,
  subscribeAuthUser,
  subscribeToDailyLeaderboard,
  subscribeToFriendRoom,
  syncUnlockedKingsToFirestore,
} from './utils/leaderboardSync';
import { soundFx } from './utils/sound';
import {
  loadStoredState,
  recordArchiveCompletion,
  recordDailyCompletion,
  saveStoredState,
  unlockMonarchCardLocal,
} from './utils/storage';
import { prefetchDailyWikipediaData } from './utils/wikipedia';

// Lazy-load secondary modal views to keep initial game bundle lean
const ArchiveModal = lazy(() =>
  import('./components/ArchiveModal').then((m) => ({ default: m.ArchiveModal }))
);
const KingCardsModal = lazy(() =>
  import('./components/KingCardsModal').then((m) => ({ default: m.KingCardsModal }))
);
const GeorgiaMapModal = lazy(() =>
  import('./components/GeorgiaMapModal').then((m) => ({ default: m.GeorgiaMapModal }))
);

type ActiveRunMode = 'daily' | 'practice' | 'archive';

export default function App() {
  const [dateInfo, setDateInfo] = useState(() => getGeorgiaDateInfo());
  const [stored, setStored] = useState<StoredState>(() =>
    loadStoredState(getGeorgiaDateInfo().dateKey)
  );
  const [phase, setPhase] = useState<GamePhase>('title');
  const [runMode, setRunMode] = useState<ActiveRunMode>('daily');

  const [practiceItems, setPracticeItems] = useState<GeneratedQuestion[] | null>(null);
  const [practiceRecord, setPracticeRecord] = useState<DailyRecord | null>(null);

  const [archiveDateKey, setArchiveDateKey] = useState<string | null>(null);
  const [archiveItems, setArchiveItems] = useState<GeneratedQuestion[] | null>(null);
  const [archiveRecord, setArchiveRecord] = useState<DailyRecord | null>(null);

  const [wikiCache, setWikiCache] = useState<Record<string, CachedMonarchWiki>>({});

  // Lazy Modal toggles
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [kingCardsOpen, setKingCardsOpen] = useState(false);
  const [georgiaMapOpen, setGeorgiaMapOpen] = useState(false);
  const [recentUnlockIds, setRecentUnlockIds] = useState<string[]>([]);

  // Firebase Anonymous Auth & Player Display Name state
  const [authReady, setAuthReady] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState<string | null>(() => loadLocalPlayerName().name);
  const [renamedDateKey, setRenamedDateKey] = useState<string>(
    () => loadLocalPlayerName().renamedDateKey
  );
  const [nameModalMode, setNameModalMode] = useState<'initial' | 'rename' | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return null;
    }
    return loadLocalPlayerName().name ? null : 'initial';
  });
  const [nameSaving, setNameSaving] = useState(false);

  // Live Leaderboard (World + Private Friends Room)
  const [lbScope, setLbScope] = useState<LeaderboardScope>(() =>
    typeof window !== 'undefined' && extractRoomCodeFromSearch(window.location.search)
      ? 'friends'
      : 'world'
  );
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [lbStatus, setLbStatus] = useState<LeaderboardConnectionStatus>('loading');
  const [outsideTopRow, setOutsideTopRow] = useState<PlayerOutsideTopSummary | null>(null);

  const [roomCode, setRoomCode] = useState<string>(() => stored.currentRoomCode || '');
  const [friendsEntries, setFriendsEntries] = useState<LeaderboardEntry[]>([]);
  const [friendsStatus, setFriendsStatus] = useState<LeaderboardConnectionStatus>('offline');
  const [roomMemberCount, setRoomMemberCount] = useState<number>(1);
  const [roomBusy, setRoomBusy] = useState<boolean>(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const pendingInviteRef = useRef<string | null>(
    typeof window !== 'undefined' ? extractRoomCodeFromSearch(window.location.search) : null
  );

  const dailyItems = useMemo(
    () => getDailyQuestions(dateInfo.dateKey),
    [dateInfo.dateKey]
  );

  const handleUnlockAudio = useCallback(() => {
    soundFx.unlockAndStartMusic();
  }, []);

  // Unlock background Georgian modal music strictly on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      soundFx.unlockAndStartMusic();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Sync audio mute & dual volume controls
  useEffect(() => {
    soundFx.setMuted(stored.muted);
    soundFx.setMusicVolume(stored.musicVolume);
    soundFx.setSfxVolume(stored.sfxVolume);
  }, [stored.muted, stored.musicVolume, stored.sfxVolume]);

  // Reset scroll offset on phase changes so headers stay visible on mobile
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [phase]);

  // Close open phase 1/2 overlay modals via Escape key
  useEffect(() => {
    if (!archiveOpen && !kingCardsOpen && !georgiaMapOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArchiveOpen(false);
        setKingCardsOpen(false);
        setGeorgiaMapOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [archiveOpen, kingCardsOpen, georgiaMapOpen]);

  // Sign in silently with Firebase Anonymous Auth
  useEffect(() => {
    const unsub = subscribeAuthUser(({ ready, user }) => {
      setAuthReady(ready);
      setAuthUid(user?.uid ?? null);
    });
    return unsub;
  }, []);

  // Load persisted nickname, active Friends room, and unlocked King Cards from Firestore profile
  useEffect(() => {
    if (!authReady || !authUid) return;
    let cancelled = false;

    fetchPlayerProfile(authUid)
      .then((profile) => {
        if (cancelled) return;
        if (profile.exists && profile.name) {
          setPlayerName(profile.name);
          setRenamedDateKey(profile.renamedDateKey);
          saveLocalPlayerName(profile.name, profile.renamedDateKey);
          setNameModalMode((prev) => (prev === 'initial' ? null : prev));

          if (profile.currentRoomCode) {
            setRoomCode(profile.currentRoomCode);
            setStored((prev) => {
              if (prev.currentRoomCode === profile.currentRoomCode) return prev;
              const next = { ...prev, currentRoomCode: profile.currentRoomCode };
              saveStoredState(next);
              return next;
            });
          }

          if (profile.unlockedKingIds.length > 0) {
            setStored((prev) => {
              const merged = Array.from(
                new Set([...prev.unlockedKingIds, ...profile.unlockedKingIds])
              );
              if (merged.length === prev.unlockedKingIds.length) return prev;
              const next = { ...prev, unlockedKingIds: merged };
              saveStoredState(next);
              return next;
            });
          }
        } else if (playerName) {
          void saveInitialPlayerName(authUid, playerName).catch(() => {});
        }
      })
      .catch(() => {
        // Keep local name smoothly if profile lookup fails
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, authUid, playerName]);

  // Backfill unlocked cards from today's stored record once on mount
  useEffect(() => {
    if (!stored.todayRecord?.results?.length) return;
    const idsFromToday = stored.todayRecord.results.map((r) => r.monarchId);
    setStored((prev) => {
      const merged = Array.from(new Set([...prev.unlockedKingIds, ...idsFromToday]));
      if (merged.length === prev.unlockedKingIds.length) return prev;
      const next = { ...prev, unlockedKingIds: merged };
      saveStoredState(next);
      return next;
    });
  }, [stored.todayRecord]);

  // Handle ?room=CODE invite link once Auth & Name setup complete
  useEffect(() => {
    const inviteCode = pendingInviteRef.current;
    if (!inviteCode || !authReady || !authUid || !playerName) return;
    pendingInviteRef.current = null;

    setLbScope('friends');
    setRoomBusy(true);
    setRoomError(null);

    joinFriendRoom({
      uid: authUid,
      roomCode: inviteCode,
      playerName,
      todayDateKey: dateInfo.dateKey,
      todayScore: stored.todayRecord?.totalScore ?? null,
    })
      .then((joinedCode) => {
        setRoomCode(joinedCode);
        setStored((prev) => {
          const next = { ...prev, currentRoomCode: joinedCode };
          saveStoredState(next);
          return next;
        });
        if (typeof window !== 'undefined') {
          const cleanUrl = `${window.location.pathname}`;
          window.history.replaceState({}, '', cleanUrl);
        }
      })
      .catch((err) => {
        const msg = (err as Error)?.message || 'unavailable';
        setRoomError(msg);
      })
      .finally(() => {
        setRoomBusy(false);
      });
  }, [authReady, authUid, playerName, dateInfo.dateKey, stored.todayRecord]);

  // Real-time Firestore listener for World Daily Leaderboard
  useEffect(() => {
    const unsub = subscribeToDailyLeaderboard({
      dateKey: dateInfo.dateKey,
      onData: (rows, status) => {
        setLbEntries(rows);
        setLbStatus(status);
      },
      onConnectionChange: (status) => {
        setLbStatus(status);
      },
    });
    return unsub;
  }, [dateInfo.dateKey]);

  // Real-time Firestore listener for Active Friends Room
  useEffect(() => {
    if (!roomCode || !authUid) {
      setFriendsEntries([]);
      setFriendsStatus('offline');
      return;
    }

    const unsub = subscribeToFriendRoom({
      roomCode,
      uid: authUid,
      todayDateKey: dateInfo.dateKey,
      onData: ({ entries, memberCount, status }) => {
        setFriendsEntries(entries);
        setRoomMemberCount(memberCount);
        setFriendsStatus(status);
      },
      onConnectionChange: (status) => {
        setFriendsStatus(status);
      },
      onRoomMissing: () => {
        setRoomCode('');
        setStored((prev) => {
          const next = { ...prev, currentRoomCode: '' };
          saveStoredState(next);
          return next;
        });
      },
    });
    return unsub;
  }, [roomCode, authUid, dateInfo.dateKey]);

  // Query current player's own World rank if outside top 10
  useEffect(() => {
    if (!authUid) {
      setOutsideTopRow(null);
      return;
    }
    const inTop10 = lbEntries.some((row) => row.userId === authUid);
    if (inTop10) {
      setOutsideTopRow(null);
      return;
    }

    let cancelled = false;
    fetchPlayerOwnRank({ dateKey: dateInfo.dateKey, uid: authUid })
      .then(({ myEntry, higherScoreCount }) => {
        if (cancelled) return;
        setOutsideTopRow(
          buildOutsideTopRow({
            topEntries: lbEntries,
            currentUserId: authUid,
            myEntry,
            higherScoreCount,
          })
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [authUid, dateInfo.dateKey, lbEntries]);

  // Prefetch active set Wikipedia data (en + ka)
  useEffect(() => {
    const controller = new AbortController();
    const targets =
      runMode === 'practice' && practiceItems
        ? practiceItems
        : runMode === 'archive' && archiveItems
          ? archiveItems
          : dailyItems;
    const keyForCache =
      runMode === 'archive' && archiveDateKey ? archiveDateKey : dateInfo.dateKey;

    prefetchDailyWikipediaData(keyForCache, targets, controller.signal).then((entries) => {
      if (!controller.signal.aborted) {
        setWikiCache((prev) => ({ ...prev, ...entries }));
      }
    });
    return () => {
      controller.abort();
    };
  }, [dateInfo.dateKey, dailyItems, runMode, practiceItems, archiveItems, archiveDateKey]);

  // Tick Georgia UTC+4 clock every second for midnight rollover & countdown
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getGeorgiaDateInfo();
      setDateInfo(next);
      setStored((prev) => {
        if (prev.todayRecord && prev.todayRecord.dateKey !== next.dateKey) {
          return loadStoredState(next.dateKey);
        }
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Mirror game state to body dataset for accessibility & E2E verification
  useEffect(() => {
    document.body.dataset.state = phase === 'results' ? 'gameover' : phase;
  }, [phase]);

  // Support ?autostart=1 to jump straight into playing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      if (stored.todayRecord) {
        setRunMode('daily');
        setPhase('results');
      } else {
        setRunMode('daily');
        setPhase('playing');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleLanguage = (lang: Language) => {
    setStored((prev) => {
      const next = { ...prev, language: lang };
      saveStoredState(next);
      return next;
    });
  };

  const handleToggleMute = () => {
    setStored((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveStoredState(next);
      return next;
    });
  };

  const handleChangeMusicVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setStored((prev) => {
      const next = { ...prev, musicVolume: clamped };
      saveStoredState(next);
      return next;
    });
  };

  const handleChangeSfxVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setStored((prev) => {
      const next = { ...prev, sfxVolume: clamped };
      saveStoredState(next);
      return next;
    });
  };

  const handleEncounterMonarch = useCallback(
    (monarchId: string) => {
      setStored((prev) => {
        const { nextState, newlyUnlocked } = unlockMonarchCardLocal(prev, monarchId);
        if (newlyUnlocked) {
          soundFx.playUnlock();
          setRecentUnlockIds((r) => (r.includes(monarchId) ? r : [...r, monarchId]));
          if (authUid) {
            void syncUnlockedKingsToFirestore(authUid, nextState.unlockedKingIds);
          }
        }
        return nextState;
      });
    },
    [authUid]
  );

  const handleSaveDisplayName = async (cleanName: string) => {
    setNameSaving(true);
    try {
      if (nameModalMode === 'rename' && playerName) {
        const updated = await renamePlayerDaily({
          uid: authUid,
          newName: cleanName,
          todayDateKey: dateInfo.dateKey,
          currentRenamedDateKey: renamedDateKey,
          currentRoomCode: roomCode,
        });
        setPlayerName(updated);
        setRenamedDateKey(dateInfo.dateKey);
      } else {
        const saved = await saveInitialPlayerName(authUid, cleanName);
        setPlayerName(saved);
      }
      setNameModalMode(null);
    } catch {
      const targetDateKey = nameModalMode === 'rename' && playerName ? dateInfo.dateKey : '';
      saveLocalPlayerName(cleanName, targetDateKey);
      setPlayerName(cleanName);
      if (targetDateKey) setRenamedDateKey(targetDateKey);
      setNameModalMode(null);
    } finally {
      setNameSaving(false);
    }
  };

  const handleOpenRename = () => {
    if (!playerName) {
      setNameModalMode('initial');
      return;
    }
    if (canRenameToday(renamedDateKey, dateInfo.dateKey)) {
      setNameModalMode('rename');
    }
  };

  const handleCreateRoom = async () => {
    if (roomBusy) return;
    setRoomBusy(true);
    setRoomError(null);
    try {
      const createdCode = await createFriendRoom({
        uid: authUid,
        playerName,
        todayDateKey: dateInfo.dateKey,
        todayScore: stored.todayRecord?.totalScore ?? null,
      });
      setRoomCode(createdCode);
      setStored((prev) => {
        const next = { ...prev, currentRoomCode: createdCode };
        saveStoredState(next);
        return next;
      });
    } catch (err) {
      setRoomError((err as Error)?.message || 'unavailable');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleJoinRoom = async (rawCode: string) => {
    const normalized = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(normalized)) {
      setRoomError('invalid_code');
      return;
    }
    if (roomBusy) return;
    setRoomBusy(true);
    setRoomError(null);
    try {
      const joinedCode = await joinFriendRoom({
        uid: authUid,
        roomCode: normalized,
        playerName,
        todayDateKey: dateInfo.dateKey,
        todayScore: stored.todayRecord?.totalScore ?? null,
      });
      setRoomCode(joinedCode);
      setStored((prev) => {
        const next = { ...prev, currentRoomCode: joinedCode };
        saveStoredState(next);
        return next;
      });
    } catch (err) {
      setRoomError((err as Error)?.message || 'unavailable');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!roomCode || roomBusy) return;
    setRoomBusy(true);
    setRoomError(null);
    const prevCode = roomCode;
    try {
      await leaveFriendRoom({ uid: authUid, roomCode: prevCode });
      setRoomCode('');
      setFriendsEntries([]);
      setStored((prev) => {
        const next = { ...prev, currentRoomCode: '' };
        saveStoredState(next);
        return next;
      });
    } catch {
      setRoomError('unavailable');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleStartDaily = () => {
    handleUnlockAudio();
    soundFx.playStart();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setRunMode('daily');
    if (stored.todayRecord) {
      setPhase('results');
      return;
    }
    setPhase('playing');
  };

  const handleStartPractice = () => {
    handleUnlockAudio();
    soundFx.playStart();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setRunMode('practice');
    setPracticeRecord(null);
    setPracticeItems(getPracticeQuestions(String(Date.now())));
    setPhase('playing');
  };

  const handleStartArchiveDate = (selectedDateKey: string) => {
    setArchiveOpen(false);
    handleUnlockAudio();
    if (selectedDateKey === dateInfo.dateKey) {
      handleStartDaily();
      return;
    }
    soundFx.playStart();
    setRunMode('archive');
    setArchiveDateKey(selectedDateKey);
    setArchiveRecord(null);
    setArchiveItems(getDailyQuestions(selectedDateKey));
    setPhase('playing');
  };

  // Enter / Space starts from Title screen unless modals are open
  useEffect(() => {
    if (
      phase !== 'title' ||
      nameModalMode !== null ||
      archiveOpen ||
      kingCardsOpen ||
      georgiaMapOpen
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        handleStartDaily();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, stored.todayRecord, nameModalMode, archiveOpen, kingCardsOpen, georgiaMapOpen]);

  const handleCompleteRun = (
    results: QuestionResult[],
    totalScore: number,
    maxCombo: number
  ) => {
    const correctCount = results.filter((r) => r.isCorrect).length;
    const recordDateKey =
      runMode === 'archive' && archiveDateKey ? archiveDateKey : dateInfo.dateKey;

    const record: DailyRecord = {
      dateKey: recordDateKey,
      totalScore,
      correctCount,
      maxCombo,
      results,
      completedAt: new Date().toISOString(),
    };

    if (runMode === 'practice') {
      setPracticeRecord(record);
    } else if (runMode === 'archive') {
      setArchiveRecord(record);
      setStored((prev) => recordArchiveCompletion(prev, record));
    } else {
      setStored((prev) => recordDailyCompletion(prev, record));
      if (authUid) {
        const submitName = playerName || 'Chronicle_Guest';
        void submitDailyScoreOnce({
          uid: authUid,
          dateKey: dateInfo.dateKey,
          name: submitName,
          score: totalScore,
        }).catch(() => {});

        if (roomCode) {
          void submitRoomDailyScore({
            uid: authUid,
            roomCode,
            dateKey: dateInfo.dateKey,
            name: submitName,
            score: totalScore,
          }).catch(() => {});
        }
      }
    }
    setPhase('results');
  };

  const activeScreen = (() => {
    if (phase === 'playing') {
      const activeItems =
        runMode === 'practice' && practiceItems
          ? practiceItems
          : runMode === 'archive' && archiveItems
            ? archiveItems
            : dailyItems;
      const activeDateKey =
        runMode === 'archive' && archiveDateKey ? archiveDateKey : dateInfo.dateKey;
      const stageKey =
        runMode === 'practice'
          ? `practice-${practiceItems?.[0]?.id}`
          : runMode === 'archive'
            ? `archive-${activeDateKey}-${archiveItems?.[0]?.id}`
            : `daily-${dateInfo.dateKey}`;

      return (
        <BattleStage
          key={stageKey}
          dateKey={activeDateKey}
          items={activeItems}
          wikiCache={wikiCache}
          isPractice={runMode === 'practice'}
          isArchive={runMode === 'archive'}
          language={stored.language}
          onToggleLanguage={handleToggleLanguage}
          muted={stored.muted}
          musicVolume={stored.musicVolume}
          sfxVolume={stored.sfxVolume}
          onToggleMute={handleToggleMute}
          onChangeMusicVolume={handleChangeMusicVolume}
          onChangeSfxVolume={handleChangeSfxVolume}
          onUnlockAudio={handleUnlockAudio}
          onEncounterMonarch={handleEncounterMonarch}
          onExitToTitle={() => setPhase('title')}
          onCompleteRun={handleCompleteRun}
        />
      );
    }

    if (phase === 'results') {
      const activeRecord =
        runMode === 'practice'
          ? practiceRecord
          : runMode === 'archive'
            ? archiveRecord
            : stored.todayRecord;
      if (activeRecord) {
        return (
          <ResultScreen
            record={activeRecord}
            wikiCache={wikiCache}
            runMode={runMode}
            dailyStreak={stored.dailyStreak}
            msUntilReset={dateInfo.msUntilReset}
            language={stored.language}
            muted={stored.muted}
            musicVolume={stored.musicVolume}
            sfxVolume={stored.sfxVolume}
            unlockedKingsCount={stored.unlockedKingIds.length}
            onToggleLanguage={handleToggleLanguage}
            onToggleMute={handleToggleMute}
            onChangeMusicVolume={handleChangeMusicVolume}
            onChangeSfxVolume={handleChangeSfxVolume}
            onUnlockAudio={handleUnlockAudio}
            onStartPractice={handleStartPractice}
            onBackToTitle={() => setPhase('title')}
            onOpenArchive={() => setArchiveOpen(true)}
            onOpenKingCards={() => setKingCardsOpen(true)}
            onOpenGeorgiaMap={() => setGeorgiaMapOpen(true)}
          />
        );
      }
    }

    return (
      <TitleScreen
        language={stored.language}
        onToggleLanguage={handleToggleLanguage}
        muted={stored.muted}
        musicVolume={stored.musicVolume}
        sfxVolume={stored.sfxVolume}
        onToggleMute={handleToggleMute}
        onChangeMusicVolume={handleChangeMusicVolume}
        onChangeSfxVolume={handleChangeSfxVolume}
        onUnlockAudio={handleUnlockAudio}
        dateKey={dateInfo.dateKey}
        msUntilReset={dateInfo.msUntilReset}
        dailyStreak={stored.dailyStreak}
        bestScore={stored.bestScore}
        hasCompletedToday={Boolean(stored.todayRecord)}
        unlockedKingsCount={stored.unlockedKingIds.length}
        onStartDaily={handleStartDaily}
        onViewTodayResult={() => {
          setRunMode('daily');
          setPhase('results');
        }}
        onStartPractice={handleStartPractice}
        onOpenArchive={() => setArchiveOpen(true)}
        onOpenKingCards={() => setKingCardsOpen(true)}
        onOpenGeorgiaMap={() => setGeorgiaMapOpen(true)}
      />
    );
  })();

  return (
    <>
      {activeScreen}

      <LiveLeaderboard
        dateKey={dateInfo.dateKey}
        language={stored.language}
        scope={lbScope}
        onChangeScope={setLbScope}
        worldEntries={lbEntries}
        worldConnectionStatus={lbStatus}
        outsideTopRow={outsideTopRow}
        friendsEntries={friendsEntries}
        friendsConnectionStatus={friendsStatus}
        roomCode={roomCode}
        roomMemberCount={roomMemberCount}
        roomBusy={roomBusy}
        roomError={roomError}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onLeaveRoom={handleLeaveRoom}
        onClearRoomError={() => setRoomError(null)}
        currentUserId={authUid}
        playerName={playerName}
        renamedDateKey={renamedDateKey}
        onRequestRename={handleOpenRename}
      />

      <DisplayNameModal
        open={nameModalMode !== null}
        mode={nameModalMode ?? 'initial'}
        initialValue={playerName ?? ''}
        language={stored.language}
        submitting={nameSaving}
        onSave={handleSaveDisplayName}
        onClose={nameModalMode === 'rename' ? () => setNameModalMode(null) : undefined}
      />

      <Suspense fallback={null}>
        {archiveOpen && (
          <ArchiveModal
            open={archiveOpen}
            todayDateKey={dateInfo.dateKey}
            todayRecord={stored.todayRecord}
            archiveRecords={stored.archiveRecords}
            language={stored.language}
            onSelectDate={handleStartArchiveDate}
            onClose={() => setArchiveOpen(false)}
          />
        )}

        {kingCardsOpen && (
          <KingCardsModal
            open={kingCardsOpen}
            unlockedKingIds={stored.unlockedKingIds}
            recentUnlockIds={recentUnlockIds}
            language={stored.language}
            onClose={() => setKingCardsOpen(false)}
          />
        )}

        {georgiaMapOpen && (
          <GeorgiaMapModal
            open={georgiaMapOpen}
            unlockedKingIds={stored.unlockedKingIds}
            language={stored.language}
            onClose={() => setGeorgiaMapOpen(false)}
          />
        )}
      </Suspense>
    </>
  );
}

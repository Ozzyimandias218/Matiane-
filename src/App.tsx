import { useEffect, useMemo, useState } from 'react';
import { BattleStage } from './components/BattleStage';
import { DisplayNameModal } from './components/DisplayNameModal';
import { LiveLeaderboard } from './components/LiveLeaderboard';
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
  LeaderboardEntry,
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
  fetchPlayerOwnRank,
  fetchPlayerProfile,
  LeaderboardConnectionStatus,
  loadLocalPlayerName,
  renamePlayerDaily,
  saveInitialPlayerName,
  saveLocalPlayerName,
  submitDailyScoreOnce,
  subscribeAuthUser,
  subscribeToDailyLeaderboard,
} from './utils/leaderboardSync';
import { soundFx } from './utils/sound';
import {
  loadStoredState,
  recordDailyCompletion,
  saveStoredState,
} from './utils/storage';
import { prefetchDailyWikipediaData } from './utils/wikipedia';

export default function App() {
  const [dateInfo, setDateInfo] = useState(() => getGeorgiaDateInfo());
  const [stored, setStored] = useState<StoredState>(() =>
    loadStoredState(getGeorgiaDateInfo().dateKey)
  );
  const [phase, setPhase] = useState<GamePhase>('title');
  const [isPractice, setIsPractice] = useState(false);
  const [practiceItems, setPracticeItems] = useState<GeneratedQuestion[] | null>(null);
  const [practiceRecord, setPracticeRecord] = useState<DailyRecord | null>(null);
  const [wikiCache, setWikiCache] = useState<Record<string, CachedMonarchWiki>>({});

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

  // Live Daily Leaderboard state
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [lbStatus, setLbStatus] = useState<LeaderboardConnectionStatus>('loading');
  const [outsideTopRow, setOutsideTopRow] = useState<PlayerOutsideTopSummary | null>(null);

  const dailyItems = useMemo(
    () => getDailyQuestions(dateInfo.dateKey),
    [dateInfo.dateKey]
  );

  // Sign in silently with Firebase Anonymous Auth
  useEffect(() => {
    const unsub = subscribeAuthUser(({ ready, user }) => {
      setAuthReady(ready);
      setAuthUid(user?.uid ?? null);
    });
    return unsub;
  }, []);

  // Load persisted nickname from Firestore profile when auth resolves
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
        } else if (playerName) {
          // Sync locally chosen name up to players/{uid} once signed in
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

  // Real-time Firestore onSnapshot listener for today's Georgia-date leaderboard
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

  // Query current player's own rank if outside top 10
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
      .catch(() => {
        // Ignore gracefully if rank lookup fails
      });

    return () => {
      cancelled = true;
    };
  }, [authUid, dateInfo.dateKey, lbEntries]);

  // Prefetch and cache today's 7 monarchs from Wikipedia REST API (en + ka)
  useEffect(() => {
    const controller = new AbortController();
    const targets = isPractice && practiceItems ? practiceItems : dailyItems;
    prefetchDailyWikipediaData(dateInfo.dateKey, targets, controller.signal).then((entries) => {
      if (!controller.signal.aborted) {
        setWikiCache((prev) => ({ ...prev, ...entries }));
      }
    });
    return () => {
      controller.abort();
    };
  }, [dateInfo.dateKey, dailyItems, isPractice, practiceItems]);

  // Tick Georgia UTC+4 clock every second for live countdown & midnight rollover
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

  // Sync audio mute state
  useEffect(() => {
    soundFx.setMuted(stored.muted);
  }, [stored.muted]);

  // Mirror game state to body dataset for testability & accessibility
  useEffect(() => {
    document.body.dataset.state = phase === 'results' ? 'gameover' : phase;
  }, [phase]);

  // Support ?autostart=1 to jump straight into playing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      if (stored.todayRecord) {
        setIsPractice(false);
        setPhase('results');
      } else {
        setIsPractice(false);
        setPhase('playing');
      }
    }
    // Run only once on mount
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

  const handleSaveDisplayName = async (cleanName: string) => {
    setNameSaving(true);
    try {
      if (nameModalMode === 'rename' && playerName) {
        const updated = await renamePlayerDaily({
          uid: authUid,
          newName: cleanName,
          todayDateKey: dateInfo.dateKey,
          currentRenamedDateKey: renamedDateKey,
        });
        setPlayerName(updated);
        setRenamedDateKey(dateInfo.dateKey);
      } else {
        const saved = await saveInitialPlayerName(authUid, cleanName);
        setPlayerName(saved);
      }
      setNameModalMode(null);
    } catch {
      // Fallback to saving locally so gameplay is never blocked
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

  const handleStartDaily = () => {
    soundFx.playStart();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (stored.todayRecord) {
      setIsPractice(false);
      setPhase('results');
      return;
    }
    setIsPractice(false);
    setPhase('playing');
  };

  const handleStartPractice = () => {
    soundFx.playStart();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsPractice(true);
    setPracticeRecord(null);
    setPracticeItems(getPracticeQuestions(String(Date.now())));
    setPhase('playing');
  };

  // Enter / Space starts from Title screen unless name dialog is open
  useEffect(() => {
    if (phase !== 'title' || nameModalMode !== null) return;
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
  }, [phase, stored.todayRecord, nameModalMode]);

  const handleCompleteRun = (
    results: QuestionResult[],
    totalScore: number,
    maxCombo: number
  ) => {
    const correctCount = results.filter((r) => r.isCorrect).length;
    const record: DailyRecord = {
      dateKey: dateInfo.dateKey,
      totalScore,
      correctCount,
      maxCombo,
      results,
      completedAt: new Date().toISOString(),
    };

    if (isPractice) {
      setPracticeRecord(record);
    } else {
      setStored((prev) => recordDailyCompletion(prev, record));
      // Write today's score ONCE to Firestore leaderboard (Anonymous Auth UID)
      if (authUid) {
        const submitName = playerName || 'Chronicle_Guest';
        void submitDailyScoreOnce({
          uid: authUid,
          dateKey: dateInfo.dateKey,
          name: submitName,
          score: totalScore,
        }).catch(() => {
          // Structured error logged in handleFirestoreError; local record remains intact
        });
      }
    }
    setPhase('results');
  };

  const activeScreen = (() => {
    if (phase === 'playing') {
      const activeItems = isPractice && practiceItems ? practiceItems : dailyItems;
      return (
        <BattleStage
          key={isPractice ? `practice-${practiceItems?.[0]?.id}` : `daily-${dateInfo.dateKey}`}
          dateKey={dateInfo.dateKey}
          items={activeItems}
          wikiCache={wikiCache}
          isPractice={isPractice}
          language={stored.language}
          onToggleLanguage={handleToggleLanguage}
          muted={stored.muted}
          onToggleMute={handleToggleMute}
          onExitToTitle={() => setPhase('title')}
          onCompleteRun={handleCompleteRun}
        />
      );
    }

    if (phase === 'results') {
      const activeRecord = isPractice ? practiceRecord : stored.todayRecord;
      if (activeRecord) {
        return (
          <ResultScreen
            record={activeRecord}
            wikiCache={wikiCache}
            isPractice={isPractice}
            dailyStreak={stored.dailyStreak}
            msUntilReset={dateInfo.msUntilReset}
            language={stored.language}
            onToggleLanguage={handleToggleLanguage}
            onStartPractice={handleStartPractice}
            onBackToTitle={() => setPhase('title')}
          />
        );
      }
    }

    return (
      <TitleScreen
        language={stored.language}
        onToggleLanguage={handleToggleLanguage}
        muted={stored.muted}
        onToggleMute={handleToggleMute}
        dateKey={dateInfo.dateKey}
        msUntilReset={dateInfo.msUntilReset}
        dailyStreak={stored.dailyStreak}
        bestScore={stored.bestScore}
        hasCompletedToday={Boolean(stored.todayRecord)}
        onStartDaily={handleStartDaily}
        onViewTodayResult={() => {
          setIsPractice(false);
          setPhase('results');
        }}
        onStartPractice={handleStartPractice}
      />
    );
  })();

  return (
    <>
      {activeScreen}

      <LiveLeaderboard
        dateKey={dateInfo.dateKey}
        language={stored.language}
        entries={lbEntries}
        connectionStatus={lbStatus}
        currentUserId={authUid}
        outsideTopRow={outsideTopRow}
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
    </>
  );
}

import { onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  canRenameToday,
  clampDailyScore,
  generateRoomCode,
  isValidRoomCode,
  LeaderboardEntry,
  MAX_ROOM_MEMBERS,
  normalizeRoomCode,
  QuestionRarityStat,
  sortLeaderboardEntries,
  validateDisplayName,
} from '../game/leaderboard';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export interface PlayerProfileState {
  uid: string | null;
  name: string | null;
  renamedDateKey: string;
  authAvailable: boolean;
}

const LOCAL_NAME_KEY = 'sakartvelo_player_name_v1';
const LOCAL_RENAMED_DATE_KEY = 'sakartvelo_player_renamed_date_v1';

export function loadLocalPlayerName(): { name: string | null; renamedDateKey: string } {
  try {
    const rawName = localStorage.getItem(LOCAL_NAME_KEY);
    const rawDate = localStorage.getItem(LOCAL_RENAMED_DATE_KEY) || '';
    return {
      name: rawName && rawName.trim().length >= 3 ? rawName.trim() : null,
      renamedDateKey: rawDate,
    };
  } catch {
    return { name: null, renamedDateKey: '' };
  }
}

export function saveLocalPlayerName(name: string, renamedDateKey: string): void {
  try {
    localStorage.setItem(LOCAL_NAME_KEY, name);
    localStorage.setItem(LOCAL_RENAMED_DATE_KEY, renamedDateKey);
  } catch {
    // Ignore storage quota issues
  }
}

function parseTimestampMs(raw: unknown): number {
  if (raw instanceof Timestamp) {
    return raw.toMillis();
  }
  if (raw && typeof (raw as { toMillis?: () => number }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  return Date.now();
}

export function subscribeAuthUser(
  onUpdate: (state: { ready: boolean; user: User | null; authAvailable: boolean }) => void
): () => void {
  if (!auth) {
    onUpdate({ ready: true, user: null, authAvailable: false });
    return () => {};
  }
  const authClient = auth;

  let active = true;
  let signedInAttempted = false;

  const unsubscribe = onAuthStateChanged(authClient, async (user) => {
    if (!active) return;
    if (user) {
      onUpdate({ ready: true, user, authAvailable: true });
      return;
    }

    if (!signedInAttempted) {
      signedInAttempted = true;
      try {
        const cred = await signInAnonymously(authClient);
        if (active) {
          onUpdate({ ready: true, user: cred.user, authAvailable: true });
        }
      } catch (err) {
        console.warn('[Auth] Anonymous sign-in unavailable:', (err as Error)?.message ?? err);
        if (active) {
          onUpdate({ ready: true, user: null, authAvailable: false });
        }
      }
    } else {
      onUpdate({ ready: true, user: null, authAvailable: false });
    }
  });

  return () => {
    active = false;
    unsubscribe();
  };
}

export async function fetchPlayerProfile(uid: string): Promise<{
  name: string | null;
  renamedDateKey: string;
  currentRoomCode: string;
  unlockedKingIds: string[];
  exists: boolean;
}> {
  if (!db) {
    return {
      name: null,
      renamedDateKey: '',
      currentRoomCode: '',
      unlockedKingIds: [],
      exists: false,
    };
  }
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) {
      return {
        name: null,
        renamedDateKey: '',
        currentRoomCode: '',
        unlockedKingIds: [],
        exists: false,
      };
    }
    const data = snap.data();
    return {
      name: typeof data.name === 'string' ? data.name : null,
      renamedDateKey: typeof data.renamedDateKey === 'string' ? data.renamedDateKey : '',
      currentRoomCode:
        typeof data.currentRoomCode === 'string' && isValidRoomCode(data.currentRoomCode)
          ? data.currentRoomCode
          : '',
      unlockedKingIds: Array.isArray(data.unlockedKingIds)
        ? data.unlockedKingIds.filter((x): x is string => typeof x === 'string')
        : [],
      exists: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveInitialPlayerName(uid: string | null, rawName: string): Promise<string> {
  const validation = validateDisplayName(rawName);
  if (!validation.valid) {
    throw new Error(validation.error || 'invalid_chars');
  }
  const cleanName = validation.normalized;
  saveLocalPlayerName(cleanName, '');

  if (!uid || !db) return cleanName;

  const path = `players/${uid}`;
  try {
    const ref = doc(db, 'players', uid);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        name: cleanName,
        renamedDateKey: '',
        updatedAt: serverTimestamp(),
      });
    }
    return cleanName;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function renamePlayerDaily(params: {
  uid: string | null;
  newName: string;
  todayDateKey: string;
  currentRenamedDateKey: string;
  currentRoomCode?: string;
}): Promise<string> {
  const { uid, newName, todayDateKey, currentRenamedDateKey, currentRoomCode } = params;
  const validation = validateDisplayName(newName);
  if (!validation.valid) {
    throw new Error(validation.error || 'invalid_chars');
  }
  if (!canRenameToday(currentRenamedDateKey, todayDateKey)) {
    throw new Error('rename_limit_reached');
  }

  const cleanName = validation.normalized;
  saveLocalPlayerName(cleanName, todayDateKey);

  if (!uid || !db) return cleanName;

  const playerPath = `players/${uid}`;
  try {
    const playerRef = doc(db, 'players', uid);
    const entryRef = doc(db, 'leaderboard', todayDateKey, 'entries', uid);
    const roomMemberRef =
      currentRoomCode && isValidRoomCode(currentRoomCode)
        ? doc(db, 'rooms', currentRoomCode, 'members', uid)
        : null;

    const [playerSnap, entrySnap, roomMemberSnap] = await Promise.all([
      getDoc(playerRef),
      getDoc(entryRef),
      roomMemberRef ? getDoc(roomMemberRef) : Promise.resolve(null),
    ]);

    const batch = writeBatch(db);
    if (playerSnap.exists()) {
      batch.update(playerRef, {
        name: cleanName,
        renamedDateKey: todayDateKey,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(playerRef, {
        name: cleanName,
        renamedDateKey: todayDateKey,
        updatedAt: serverTimestamp(),
      });
    }

    if (entrySnap.exists()) {
      batch.update(entryRef, {
        name: cleanName,
      });
    }

    if (roomMemberRef && roomMemberSnap?.exists()) {
      batch.update(roomMemberRef, {
        name: cleanName,
      });
    }

    await batch.commit();
    return cleanName;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, playerPath);
  }
}

export async function submitDailyScoreOnce(params: {
  uid: string;
  dateKey: string;
  name: string;
  score: number;
}): Promise<boolean> {
  const { uid, dateKey, name, score } = params;
  const validation = validateDisplayName(name);
  if (!validation.valid) {
    throw new Error(validation.error || 'invalid_chars');
  }
  if (!db) return false;
  const boundedScore = clampDailyScore(score);
  const entryPath = `leaderboard/${dateKey}/entries/${uid}`;

  try {
    const entryRef = doc(db, 'leaderboard', dateKey, 'entries', uid);
    const existing = await getDoc(entryRef);
    if (existing.exists()) {
      return false;
    }

    await setDoc(entryRef, {
      name: validation.normalized,
      score: boundedScore,
      finishedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, entryPath);
  }
}

export async function fetchPlayerOwnRank(params: {
  dateKey: string;
  uid: string;
}): Promise<{ myEntry: LeaderboardEntry | null; higherScoreCount: number | null }> {
  const { dateKey, uid } = params;
  if (!db) {
    return { myEntry: null, higherScoreCount: null };
  }
  const entryPath = `leaderboard/${dateKey}/entries/${uid}`;
  const listPath = `leaderboard/${dateKey}/entries`;

  let myEntry: LeaderboardEntry | null = null;
  try {
    const snap = await getDoc(doc(db, 'leaderboard', dateKey, 'entries', uid));
    if (!snap.exists()) {
      return { myEntry: null, higherScoreCount: null };
    }
    const data = snap.data();
    myEntry = {
      userId: snap.id,
      name: String(data.name || ''),
      score: clampDailyScore(Number(data.score || 0)),
      finishedAtMs: parseTimestampMs(data.finishedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, entryPath);
  }

  try {
    const entriesRef = collection(db, 'leaderboard', dateKey, 'entries');
    const higherQuery = query(entriesRef, where('score', '>', myEntry.score));
    const countSnap = await getCountFromServer(higherQuery);
    return {
      myEntry,
      higherScoreCount: countSnap.data().count,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, listPath);
  }
}

export type LeaderboardConnectionStatus = 'loading' | 'live' | 'offline';

export function subscribeToDailyLeaderboard(params: {
  dateKey: string;
  onData: (rows: LeaderboardEntry[], connectionStatus: 'live' | 'offline') => void;
  onConnectionChange: (status: LeaderboardConnectionStatus) => void;
}): () => void {
  const { dateKey, onData, onConnectionChange } = params;
  if (!db) {
    onConnectionChange('offline');
    return () => {};
  }
  const collectionPath = `leaderboard/${dateKey}/entries`;
  const entriesRef = collection(db, 'leaderboard', dateKey, 'entries');

  let activeUnsub: (() => void) | null = null;
  let disposed = false;
  let hasReceivedData = false;

  const attachListener = (useCompoundOrder: boolean) => {
    const q = useCompoundOrder
      ? query(entriesRef, orderBy('score', 'desc'), orderBy('finishedAt', 'asc'), limit(10))
      : query(entriesRef, orderBy('score', 'desc'), limit(25));

    activeUnsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (disposed) return;
        hasReceivedData = true;
        const rawRows: LeaderboardEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            userId: d.id,
            name: String(data.name || ''),
            score: clampDailyScore(Number(data.score || 0)),
            finishedAtMs: parseTimestampMs(data.finishedAt),
          };
        });
        const sortedTop10 = sortLeaderboardEntries(rawRows).slice(0, 10);
        const isOfflineCache =
          typeof navigator !== 'undefined' && !navigator.onLine
            ? true
            : snapshot.metadata.fromCache && snapshot.docs.length === 0 && !snapshot.metadata.hasPendingWrites;

        onData(sortedTop10, isOfflineCache ? 'offline' : 'live');
      },
      (err) => {
        if (disposed) return;
        if (
          useCompoundOrder &&
          err &&
          typeof err === 'object' &&
          'code' in err &&
          (err as { code?: string }).code === 'failed-precondition'
        ) {
          console.warn('[Leaderboard] Composite index pending; switching to single-field order fallback.');
          if (activeUnsub) activeUnsub();
          attachListener(false);
          return;
        }

        if (hasReceivedData) {
          onConnectionChange('offline');
        }
        try {
          handleFirestoreError(err, OperationType.LIST, collectionPath);
        } catch {
          onConnectionChange('offline');
        }
      }
    );
  };

  onConnectionChange('loading');
  attachListener(true);

  const onOnline = () => {
    if (!disposed && hasReceivedData) {
      onConnectionChange('live');
    }
  };
  const onOffline = () => {
    if (!disposed) {
      onConnectionChange('offline');
    }
  };
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  return () => {
    disposed = true;
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    if (activeUnsub) activeUnsub();
  };
}

// ============================================================================
// Private Friends Leaderboard Rooms (Max 50 members, 1 active room per player)
// ============================================================================

export type FriendRoomErrorCode =
  | 'unavailable'
  | 'invalid_code'
  | 'not_found'
  | 'room_full'
  | 'already_in_room'
  | 'name_required';

function buildSafeName(rawName: string | null): string {
  const candidate = rawName ? rawName.trim() : '';
  const validated = validateDisplayName(candidate);
  if (validated.valid) return validated.normalized;
  return 'Chronicle_Guest';
}

export async function createFriendRoom(params: {
  uid: string | null;
  playerName: string | null;
  todayDateKey: string;
  todayScore?: number | null;
}): Promise<string> {
  const { uid, playerName, todayDateKey, todayScore } = params;
  if (!db || !uid) {
    throw new Error('unavailable');
  }
  const cleanName = buildSafeName(playerName);
  const initialScore =
    typeof todayScore === 'number' && Number.isFinite(todayScore)
      ? clampDailyScore(todayScore)
      : 0;
  const initialDateKey =
    typeof todayScore === 'number' && Number.isFinite(todayScore) ? todayDateKey : '';

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const roomRef = doc(db, 'rooms', code);
    const memberRef = doc(db, 'rooms', code, 'members', uid);
    const playerRef = doc(db, 'players', uid);

    try {
      await runTransaction(db, async (tx) => {
        const [roomSnap, playerSnap] = await Promise.all([tx.get(roomRef), tx.get(playerRef)]);
        if (roomSnap.exists()) {
          throw new Error('collision');
        }
        const existingRoom =
          playerSnap.exists() && typeof playerSnap.data().currentRoomCode === 'string'
            ? playerSnap.data().currentRoomCode
            : '';
        if (existingRoom && existingRoom !== code) {
          throw new Error('already_in_room');
        }

        tx.set(roomRef, {
          code,
          ownerId: uid,
          memberCount: 1,
          createdAt: serverTimestamp(),
        });

        tx.set(memberRef, {
          name: cleanName,
          score: initialScore,
          scoreDateKey: initialDateKey,
          finishedAt: serverTimestamp(),
          joinedAt: serverTimestamp(),
        });

        if (playerSnap.exists()) {
          tx.update(playerRef, {
            currentRoomCode: code,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(playerRef, {
            name: cleanName,
            renamedDateKey: '',
            currentRoomCode: code,
            updatedAt: serverTimestamp(),
          });
        }
      });

      return code;
    } catch (err) {
      const msg = (err as Error)?.message;
      if (msg === 'collision') continue;
      if (msg === 'already_in_room') throw err;
      handleFirestoreError(err, OperationType.CREATE, `rooms/${code}`);
    }
  }

  throw new Error('unavailable');
}

export async function joinFriendRoom(params: {
  uid: string | null;
  roomCode: string;
  playerName: string | null;
  todayDateKey: string;
  todayScore?: number | null;
}): Promise<string> {
  const { uid, roomCode, playerName, todayDateKey, todayScore } = params;
  const normalized = normalizeRoomCode(roomCode);
  if (!isValidRoomCode(normalized)) {
    throw new Error('invalid_code');
  }
  if (!db || !uid) {
    throw new Error('unavailable');
  }

  const cleanName = buildSafeName(playerName);
  const initialScore =
    typeof todayScore === 'number' && Number.isFinite(todayScore)
      ? clampDailyScore(todayScore)
      : 0;
  const initialDateKey =
    typeof todayScore === 'number' && Number.isFinite(todayScore) ? todayDateKey : '';

  const roomRef = doc(db, 'rooms', normalized);
  const memberRef = doc(db, 'rooms', normalized, 'members', uid);
  const playerRef = doc(db, 'players', uid);

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, memberSnap, playerSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(memberRef),
        tx.get(playerRef),
      ]);

      if (!roomSnap.exists()) {
        throw new Error('not_found');
      }

      const existingRoom =
        playerSnap.exists() && typeof playerSnap.data().currentRoomCode === 'string'
          ? playerSnap.data().currentRoomCode
          : '';
      if (existingRoom && existingRoom !== normalized) {
        throw new Error('already_in_room');
      }

      // Already a member of this exact room — idempotent join
      if (memberSnap.exists()) {
        if (playerSnap.exists() && existingRoom !== normalized) {
          tx.update(playerRef, {
            currentRoomCode: normalized,
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      const memberCount = Number(roomSnap.data().memberCount || 0);
      if (memberCount >= MAX_ROOM_MEMBERS) {
        throw new Error('room_full');
      }

      tx.update(roomRef, {
        memberCount: memberCount + 1,
      });

      tx.set(memberRef, {
        name: cleanName,
        score: initialScore,
        scoreDateKey: initialDateKey,
        finishedAt: serverTimestamp(),
        joinedAt: serverTimestamp(),
      });

      if (playerSnap.exists()) {
        tx.update(playerRef, {
          currentRoomCode: normalized,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(playerRef, {
          name: cleanName,
          renamedDateKey: '',
          currentRoomCode: normalized,
          updatedAt: serverTimestamp(),
        });
      }
    });

    return normalized;
  } catch (err) {
    const msg = (err as Error)?.message;
    if (msg === 'not_found' || msg === 'room_full' || msg === 'already_in_room') {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${normalized}`);
  }
}

export async function leaveFriendRoom(params: {
  uid: string | null;
  roomCode: string;
}): Promise<void> {
  const { uid, roomCode } = params;
  const normalized = normalizeRoomCode(roomCode);
  if (!db || !uid || !isValidRoomCode(normalized)) return;

  const roomRef = doc(db, 'rooms', normalized);
  const memberRef = doc(db, 'rooms', normalized, 'members', uid);
  const playerRef = doc(db, 'players', uid);

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, memberSnap, playerSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(memberRef),
        tx.get(playerRef),
      ]);

      if (playerSnap.exists()) {
        tx.update(playerRef, {
          currentRoomCode: '',
          updatedAt: serverTimestamp(),
        });
      }

      if (memberSnap.exists()) {
        tx.delete(memberRef);
      }

      if (roomSnap.exists() && memberSnap.exists()) {
        const count = Number(roomSnap.data().memberCount || 1);
        if (count <= 1) {
          tx.delete(roomRef);
        } else {
          tx.update(roomRef, {
            memberCount: count - 1,
          });
        }
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `rooms/${normalized}/members/${uid}`);
  }
}

export async function submitRoomDailyScore(params: {
  uid: string | null;
  roomCode: string;
  dateKey: string;
  name: string;
  score: number;
}): Promise<void> {
  const { uid, roomCode, dateKey, name, score } = params;
  const normalized = normalizeRoomCode(roomCode);
  if (!db || !uid || !isValidRoomCode(normalized)) return;

  const cleanName = buildSafeName(name);
  const boundedScore = clampDailyScore(score);
  const memberRef = doc(db, 'rooms', normalized, 'members', uid);

  try {
    await runTransaction(db, async (tx) => {
      const memberSnap = await tx.get(memberRef);
      if (!memberSnap.exists()) return;
      const prev = memberSnap.data();
      // Only update today's room score if not already submitted today
      if (prev.scoreDateKey === dateKey) return;
      tx.update(memberRef, {
        name: cleanName,
        score: boundedScore,
        scoreDateKey: dateKey,
        finishedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${normalized}/members/${uid}`);
  }
}

export function subscribeToFriendRoom(params: {
  roomCode: string;
  uid: string | null;
  todayDateKey: string;
  onData: (payload: {
    entries: LeaderboardEntry[];
    memberCount: number;
    status: 'live' | 'offline';
  }) => void;
  onConnectionChange: (status: LeaderboardConnectionStatus) => void;
  onRoomMissing?: () => void;
}): () => void {
  const { roomCode, uid, todayDateKey, onData, onConnectionChange, onRoomMissing } = params;
  const normalized = normalizeRoomCode(roomCode);
  if (!db || !uid || !isValidRoomCode(normalized)) {
    onConnectionChange('offline');
    return () => {};
  }

  let disposed = false;
  let unsubRoom: (() => void) | null = null;
  let unsubMembers: (() => void) | null = null;
  let latestMemberCount = 1;
  let latestRows: LeaderboardEntry[] = [];

  onConnectionChange('loading');

  const emit = (status: 'live' | 'offline') => {
    if (disposed) return;
    onData({
      entries: sortLeaderboardEntries(latestRows),
      memberCount: Math.max(latestMemberCount, latestRows.length),
      status,
    });
  };

  // Verify membership before opening collection list listener so rules never reject cleanly
  getDoc(doc(db, 'rooms', normalized, 'members', uid))
    .then((memberSnap) => {
      if (disposed) return;
      if (!memberSnap.exists() || !db) {
        onRoomMissing?.();
        onConnectionChange('offline');
        return;
      }

      unsubRoom = onSnapshot(
        doc(db, 'rooms', normalized),
        (roomSnap) => {
          if (disposed) return;
          if (!roomSnap.exists()) {
            onRoomMissing?.();
            return;
          }
          latestMemberCount = Number(roomSnap.data().memberCount || 1);
          emit(navigator.onLine ? 'live' : 'offline');
        },
        () => {
          if (!disposed) onConnectionChange('offline');
        }
      );

      unsubMembers = onSnapshot(
        collection(db, 'rooms', normalized, 'members'),
        (snap) => {
          if (disposed) return;
          latestRows = snap.docs
            .map((d) => {
              const data = d.data();
              const isToday = data.scoreDateKey === todayDateKey;
              return {
                userId: d.id,
                name: String(data.name || ''),
                score: isToday ? clampDailyScore(Number(data.score || 0)) : 0,
                finishedAtMs: isToday ? parseTimestampMs(data.finishedAt) : Number.MAX_SAFE_INTEGER,
                hasPlayedToday: isToday,
              };
            })
            .filter((row) => row.hasPlayedToday || row.userId === uid)
            .map(({ userId, name, score, finishedAtMs }) => ({
              userId,
              name,
              score,
              finishedAtMs,
            }));

          latestMemberCount = Math.max(latestMemberCount, snap.docs.length);
          const isOffline =
            typeof navigator !== 'undefined' && !navigator.onLine
              ? true
              : snap.metadata.fromCache && snap.docs.length === 0;
          emit(isOffline ? 'offline' : 'live');
        },
        () => {
          if (!disposed) onConnectionChange('offline');
        }
      );
    })
    .catch(() => {
      if (!disposed) onConnectionChange('offline');
    });

  return () => {
    disposed = true;
    if (unsubRoom) unsubRoom();
    if (unsubMembers) unsubMembers();
  };
}

// ============================================================================
// Monarch Card Cloud Sync & Daily Per-Question Rarity Counters
// ============================================================================

export async function syncUnlockedKingsToFirestore(
  uid: string | null,
  unlockedIds: readonly string[]
): Promise<void> {
  if (!db || !uid || unlockedIds.length === 0) return;
  const playerRef = doc(db, 'players', uid);
  try {
    const snap = await getDoc(playerRef);
    if (!snap.exists()) return;
    const existingIds = Array.isArray(snap.data().unlockedKingIds)
      ? snap.data().unlockedKingIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    const merged = Array.from(new Set([...existingIds, ...unlockedIds]));
    if (merged.length <= existingIds.length) return;
    const batch = writeBatch(db);
    batch.update(playerRef, {
      unlockedKingIds: merged.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-blocking sync; localStorage always retains the player's card progress
  }
}

export async function recordAndFetchQuestionRarity(params: {
  dateKey: string;
  questionId: string;
  isCorrect: boolean;
}): Promise<QuestionRarityStat | null> {
  const { dateKey, questionId, isCorrect } = params;
  if (!db || !auth?.currentUser) return null;

  const statRef = doc(db, 'questionStats', dateKey, 'questions', questionId);
  try {
    const updatedStat = await runTransaction(db, async (tx) => {
      const snap = await tx.get(statRef);
      if (!snap.exists()) {
        const nextAttempts = 1;
        const nextCorrect = isCorrect ? 1 : 0;
        tx.set(statRef, {
          attempts: nextAttempts,
          correctCount: nextCorrect,
          updatedAt: serverTimestamp(),
        });
        return { attempts: nextAttempts, correctCount: nextCorrect };
      }

      const prev = snap.data();
      const nextAttempts = Math.max(1, Number(prev.attempts || 0) + 1);
      const nextCorrect = Math.max(
        0,
        Math.min(nextAttempts, Number(prev.correctCount || 0) + (isCorrect ? 1 : 0))
      );
      tx.update(statRef, {
        attempts: nextAttempts,
        correctCount: nextCorrect,
        updatedAt: serverTimestamp(),
      });
      return { attempts: nextAttempts, correctCount: nextCorrect };
    });

    return updatedStat;
  } catch {
    // Gracefully hide rarity line if offline or past-date archive replay (which isn't today's dateKey)
    return null;
  }
}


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
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  canRenameToday,
  clampDailyScore,
  LeaderboardEntry,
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
  let active = true;
  let signedInAttempted = false;

  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    if (!active) return;
    if (user) {
      onUpdate({ ready: true, user, authAvailable: true });
      return;
    }

    if (!signedInAttempted) {
      signedInAttempted = true;
      try {
        const cred = await signInAnonymously(auth);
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
  exists: boolean;
}> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) {
      return { name: null, renamedDateKey: '', exists: false };
    }
    const data = snap.data();
    return {
      name: typeof data.name === 'string' ? data.name : null,
      renamedDateKey: typeof data.renamedDateKey === 'string' ? data.renamedDateKey : '',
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

  if (!uid) return cleanName;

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
}): Promise<string> {
  const { uid, newName, todayDateKey, currentRenamedDateKey } = params;
  const validation = validateDisplayName(newName);
  if (!validation.valid) {
    throw new Error(validation.error || 'invalid_chars');
  }
  if (!canRenameToday(currentRenamedDateKey, todayDateKey)) {
    throw new Error('rename_limit_reached');
  }

  const cleanName = validation.normalized;
  saveLocalPlayerName(cleanName, todayDateKey);

  if (!uid) return cleanName;

  const playerPath = `players/${uid}`;
  try {
    const playerRef = doc(db, 'players', uid);
    const entryRef = doc(db, 'leaderboard', todayDateKey, 'entries', uid);
    const [playerSnap, entrySnap] = await Promise.all([getDoc(playerRef), getDoc(entryRef)]);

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
        // Fallback smoothly if composite index (score DESC, finishedAt ASC) is not yet built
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
          // Keep last rows visible in UI and mark connection offline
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

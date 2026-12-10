# Security Specification & Payload-First Verification (Sakartvelo Time-Travel)

## 1. Data Invariants
1. **Auth Identity Binding**: Every write to `/leaderboard/{dateKey}/entries/{userId}` or `/players/{userId}` requires `request.auth != null && request.auth.uid == userId`.
2. **Today-Only Date Lock (Georgia UTC+4)**: Score entries may only be created or renamed on the active Georgia-time date computed server-side from `request.time + duration.time(4, 0, 0, 0)`.
3. **Once-Per-Day Score Submission**: `/leaderboard/{dateKey}/entries/{userId}` allows `create` strictly once per `dateKey` (`score` immutable thereafter; `finishedAt == request.time`).
4. **Score Bounds & Strict Keys**: `score` must be an integer `>= 0 && <= 13000`; `name` must be `3..16` chars matching Georgian/Latin/digits/punctuation; exact key allowlists prevent ghost fields.
5. **Once-Per-Day Rename Lock**: `/players/{userId}` allows setting initial `name` on creation (`renamedDateKey == ""`) and at most one rename per Georgia `dateKey` (`existing().renamedDateKey != georgiaTodayKey() && incoming().renamedDateKey == georgiaTodayKey()`).
6. **Public Leaderboard Read / Private Player Profile**: Everyone can read leaderboard entries (`name`, `score`, `finishedAt` contain no PII). Only the owning UID may read or write `/players/{userId}`.

## 2. "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: `auth == null` writing to `/leaderboard/2026-12-10/entries/userA` -> DENIED.
2. **Identity Spoofing**: `auth.uid == 'userA'` creating `/leaderboard/2026-12-10/entries/userB` -> DENIED.
3. **Yesterday / Tomorrow Injection**: `auth.uid == 'userA'` writing to `/leaderboard/2026-12-01/entries/userA` or `2099-01-01` -> DENIED.
4. **Over-Max Score Cheat**: `score: 99999` (`> 13000`) -> DENIED.
5. **Negative / Float Score Cheat**: `score: -10` or `score: 5000.5` (`!(score is int)`) -> DENIED.
6. **Timestamp Spoofing**: `finishedAt: "2020-01-01T00:00:00Z"` (`!= request.time`) -> DENIED.
7. **Shadow / Ghost Field Injection**: `{ name: "თამარ", score: 5000, finishedAt: serverTimestamp(), isAdmin: true }` -> DENIED (`hasOnly`).
8. **Score Tamper via Update**: Updating `score` or `finishedAt` on an existing daily entry -> DENIED.
9. **Short / Long / Script-Poisoned Name**: `name: "ab"` (`< 3`), `name: "A".repeat(40)` (`> 16`), or `name: "<script>"` -> DENIED.
10. **Path ID Poisoning**: Document ID > 128 chars or containing invalid symbols -> DENIED (`isValidId`).
11. **Second Rename Same Day**: Updating `/players/userA` when `existing().renamedDateKey == georgiaTodayKey()` -> DENIED.
12. **Entry Deletion / Cross-User Profile Read**: Deleting any leaderboard entry or reading `/players/otherUid` -> DENIED.
13. **Non-Member Room Read**: Non-member querying `/rooms/ABC123/members` -> DENIED.
14. **Over-Capacity Room Join (>50)**: Incrementing `memberCount` past `50` -> DENIED.
15. **Multi-Room Membership**: Joining a second room while `currentRoomCode` is set -> blocked by atomic profile binding.
16. **Question Stat Overwrite**: Writing `attempts != existing().attempts + 1` or `attempts == 50` on create -> DENIED.


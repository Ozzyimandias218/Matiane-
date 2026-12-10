# საქართველოს ისტორია / Sakartvelo Time-Travel

Bilingual (`ქართ / EN`) daily Georgian history chronicle game with pixel-art horizontal travel, Georgian OmniVoice voice narration, and a real-time Firebase Firestore daily leaderboard.

## Environment Variables

Configure secrets and runtime settings in `.env` or AI Studio Secrets (see `.env.example`):

- `HF_TOKEN` — Server-side Hugging Face token for `/api/tts` (`OMNIVOICE_SPACE`, fallback `HF_FALLBACK_MODEL="facebook/mms-tts-kat"`).
- `VITE_FIREBASE_*` — Optional environment variable overrides for Firebase Web configuration (falls back to the provisioned `firebase-applet-config.json`).

## Firebase Setup Notes

1. **Anonymous Authentication**: Enable **Anonymous** sign-in in the Firebase Console (`Authentication → Sign-in method → Anonymous`) so players receive a persistent UID with zero email, password, or PII.
2. **Firestore Composite Index**: The top-10 query orders by `score DESC, finishedAt ASC` under `leaderboard/{YYYY-MM-DD}/entries`. Deploy `firestore.indexes.json` via Firebase CLI (`firebase deploy --only firestore:indexes`) or click the index creation link logged by Firestore if needed.

## Vercel Deployment

- The project ships with `vercel.json` and `/api/health.ts` + `/api/tts.ts` serverless endpoints.
- Set `HF_TOKEN` (and optional `OMNIVOICE_SPACE` / `HF_FALLBACK_MODEL`) in Vercel Project Environment Variables for Georgian voice generation; if `firebase-applet-config.json` is omitted from git, also set `VITE_FIREBASE_*` variables in Vercel.

## Anti-Cheat Note

Client-side scores submitted from the browser can be modified or forged by a determined attacker even with Firestore Security Rules enforcing numeric bounds (`0..13000`), once-per-day creation, and `finishedAt == request.time`. For stronger competitive integrity in production, validate and calculate the score server-side in a trusted **Firebase Cloud Function** (HTTPS callable or Firestore trigger) that receives the player's question answers and verified timestamps and computes the authoritative score directly against the daily seed.

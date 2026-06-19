# Message At-Rest Encryption

Satisfies the TVCD "Secure Communication — Encrypted messaging between patients
and doctors for privacy and confidentiality" requirement for **at rest** PHI, in
addition to the TLS-in-transit that Supabase already provides.

## What is encrypted

The `messages.content` column (chat bodies + notification text). Attachments are
not in this column — they live in the private `chat-attachments` Storage bucket
and are served via short-lived signed URLs.

## How it works

- **Algorithm:** AES-256-GCM (authenticated encryption) — `libs/encryption.ts`.
- **Key:** server-only env var `MESSAGE_ENCRYPTION_KEY`. It is hashed to a 32-byte
  key with SHA-256, so any sufficiently random secret string works. The key is
  **never** shipped to the browser or mobile app.
- **Envelope:** stored as `enc:v1:<iv>:<tag>:<ciphertext>` (each base64).
- **Server-only access:** because the key is server-side, all reads/writes of
  message content go through server code:
  - Server writers encrypt inline: `libs/notify.ts`, `app/api/insurance/*`.
  - Browser + mobile clients use the gateway route **`app/api/messages`**
    (`POST` encrypts + inserts, `GET` fetches + decrypts). Auth is the user's
    cookie session (web) or `Authorization: Bearer <access_token>` (mobile) — RLS
    is always enforced as the user, never the service role.
  - Server components decrypt inline after fetching: `app/cases/[id]/page.tsx`,
    `app/dashboard/page.tsx`.
- **Realtime:** Supabase Realtime still streams `messages` INSERTs, but the
  payload is ciphertext, so the chat clients treat the event as a "something
  changed" signal and re-fetch the decrypted thread through `GET /api/messages`.

## Env-gated rollout ("prep everything but creds")

`MESSAGE_ENCRYPTION_KEY` is **optional**. When unset:

- `encryptMessage()` is a passthrough — new rows are stored as plaintext.
- `decryptMessage()` only transforms values carrying the `enc:v1:` marker, so it
  returns legacy/plaintext rows unchanged.

This means the app works today without the key, and encryption activates the
moment the key is provisioned. **Pre-existing plaintext rows remain readable
forever** (they have no marker); only rows written after the key is set are
encrypted. There is no migration/backfill step required, though you may
optionally re-write old rows through the server to encrypt them.

> ⚠️ Once the key is set in production, **do not lose or rotate it without a
> re-encryption migration** — ciphertext written under the old key becomes
> unreadable (decrypt returns a placeholder, it does not throw).

## To activate

1. Generate a key:
   ```bash
   openssl rand -base64 48
   ```
2. Set it in the server environment (Vercel project env / `.env.local`):
   ```env
   MESSAGE_ENCRYPTION_KEY=<the generated secret>
   ```
   Do **not** prefix with `NEXT_PUBLIC_` — it must stay server-side.
3. **Mobile:** so the app reads/writes through the encrypting gateway, set the
   API base URL in the mobile env (e.g. `apps/mobile/.env`):
   ```env
   EXPO_PUBLIC_API_URL=https://<your-deployed-web-app>
   ```
   Until this is set the mobile app talks to Supabase directly, which only yields
   readable content while encryption is disabled. Once the web key is set, the
   mobile app **must** have `EXPO_PUBLIC_API_URL` pointed at the deployed web app.

## Verify

- Unit: `npx jest tests/encryption.test.ts` (round-trip, IV uniqueness, legacy
  passthrough, tamper handling).
- End-to-end: with `MESSAGE_ENCRYPTION_KEY` set, send a chat message, then run a
  direct DB read — `select content from messages order by created_at desc limit 1`
  — and confirm the stored value starts with `enc:v1:`. The chat UI should still
  display the decrypted text.

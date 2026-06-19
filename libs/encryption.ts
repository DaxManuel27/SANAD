import crypto from "crypto";

/**
 * At-rest encryption for PHI stored in `messages.content` (TVCD "Secure
 * Communication: Encrypted messaging … for privacy and confidentiality").
 *
 * Design notes:
 * - AES-256-GCM (authenticated) with a server-held key. The key NEVER reaches
 *   the browser/mobile client, so every write/read of message content must go
 *   through server code (API routes or server components). See app/api/messages.
 * - Env-gated: if `MESSAGE_ENCRYPTION_KEY` is unset the helpers are a no-op
 *   passthrough. This keeps dev and existing plaintext rows working until the
 *   key is provisioned ("prep everything but creds"). Once the key is set, new
 *   writes are encrypted; legacy plaintext rows remain readable because
 *   `decrypt()` only transforms values carrying the ciphertext marker.
 * - The key value can be any sufficiently-random secret string; it is hashed to
 *   a 32-byte AES key via SHA-256, so operators don't have to produce exact
 *   key lengths. Use `openssl rand -base64 48` to generate one.
 */

const MARKER = "enc:v1:";
const ALGO = "aes-256-gcm";

let cachedKey: Buffer | null | undefined;

function getKey(): Buffer | null {
  if (cachedKey !== undefined) return cachedKey;
  const raw = process.env.MESSAGE_ENCRYPTION_KEY;
  cachedKey = raw && raw.trim() ? crypto.createHash("sha256").update(raw.trim()).digest() : null;
  return cachedKey;
}

/** True when a key is configured and encryption is active for new writes. */
export function isEncryptionEnabled(): boolean {
  return getKey() !== null;
}

/** True when the given stored value is an encrypted ciphertext envelope. */
export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(MARKER);
}

/**
 * Encrypt a plaintext message body for storage. Returns the value unchanged
 * (passthrough) when no key is configured or when the input is empty.
 */
export function encryptMessage(plaintext: string | null | undefined): string {
  const text = plaintext ?? "";
  const key = getKey();
  if (!key || text === "") return text;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return (
    MARKER +
    [iv, tag, ciphertext].map((b) => b.toString("base64")).join(":")
  );
}

/**
 * Decrypt a stored message body. Legacy/plaintext values (no ciphertext marker)
 * are returned as-is so the table can hold a mix of encrypted and pre-encryption
 * rows. If a value is encrypted but no key is configured, a placeholder is
 * returned rather than throwing.
 */
export function decryptMessage(value: string | null | undefined): string {
  if (value == null) return "";
  if (!isEncrypted(value)) return value; // legacy plaintext passthrough
  const key = getKey();
  if (!key) return "[encrypted message — decryption key unavailable]";
  try {
    // Strip the marker first — it contains colons, so split the remainder only.
    const [ivB64, tagB64, dataB64] = value.slice(MARKER.length).split(":");
    const iv = Buffer.from(ivB64, "base64");
    const tag = Buffer.from(tagB64, "base64");
    const data = Buffer.from(dataB64, "base64");
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch (err) {
    console.error("decryptMessage failed:", (err as Error)?.message);
    return "[encrypted message — could not be decrypted]";
  }
}

/** Decrypt the `content` field of a row (or array of rows) in place. */
export function decryptContentField<T extends { content?: string | null }>(rows: T[]): T[] {
  for (const row of rows) {
    if (typeof row.content === "string") row.content = decryptMessage(row.content);
  }
  return rows;
}

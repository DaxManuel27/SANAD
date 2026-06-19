// At-rest message encryption (libs/encryption.ts). The module caches the key on
// first use, so each scenario re-imports a fresh module after setting env.

const KEY = "test-secret-please-change-0123456789";

async function freshModule() {
  let mod!: typeof import("@/libs/encryption");
  await jest.isolateModulesAsync(async () => {
    mod = await import("@/libs/encryption");
  });
  return mod;
}

describe("message encryption", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...OLD_ENV };
    delete process.env.MESSAGE_ENCRYPTION_KEY;
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  describe("when no key is configured (passthrough)", () => {
    it("stores plaintext unchanged and reports disabled", async () => {
      const { encryptMessage, decryptMessage, isEncryptionEnabled, isEncrypted } =
        await freshModule();
      expect(isEncryptionEnabled()).toBe(false);
      const out = encryptMessage("hello world");
      expect(out).toBe("hello world");
      expect(isEncrypted(out)).toBe(false);
      expect(decryptMessage(out)).toBe("hello world");
    });
  });

  describe("when a key is configured", () => {
    beforeEach(() => {
      process.env.MESSAGE_ENCRYPTION_KEY = KEY;
    });

    it("round-trips a message and marks it encrypted", async () => {
      const { encryptMessage, decryptMessage, isEncryptionEnabled, isEncrypted } =
        await freshModule();
      expect(isEncryptionEnabled()).toBe(true);
      const secret = "Patient BP 180/110 — escalate";
      const ct = encryptMessage(secret);
      expect(ct.startsWith("enc:v1:")).toBe(true);
      expect(isEncrypted(ct)).toBe(true);
      expect(ct).not.toContain(secret);
      expect(decryptMessage(ct)).toBe(secret);
    });

    it("uses a unique IV per call (ciphertexts differ)", async () => {
      const { encryptMessage } = await freshModule();
      expect(encryptMessage("same")).not.toBe(encryptMessage("same"));
    });

    it("leaves empty strings empty", async () => {
      const { encryptMessage, decryptMessage } = await freshModule();
      expect(encryptMessage("")).toBe("");
      expect(decryptMessage("")).toBe("");
    });

    it("passes through legacy plaintext rows on decrypt", async () => {
      const { decryptMessage } = await freshModule();
      expect(decryptMessage("old plaintext message")).toBe("old plaintext message");
    });

    it("returns a placeholder for tampered ciphertext rather than throwing", async () => {
      const { encryptMessage, decryptMessage } = await freshModule();
      const ct = encryptMessage("authentic");
      const tampered = ct.slice(0, -4) + "AAAA";
      expect(() => decryptMessage(tampered)).not.toThrow();
      expect(decryptMessage(tampered)).toContain("could not be decrypted");
    });

    it("decryptContentField decrypts rows in place", async () => {
      const { encryptMessage, decryptContentField } = await freshModule();
      const rows = [{ content: encryptMessage("a") }, { content: encryptMessage("b") }];
      decryptContentField(rows);
      expect(rows.map((r) => r.content)).toEqual(["a", "b"]);
    });
  });

  describe("ciphertext written with a key cannot be read without it", () => {
    it("returns a placeholder when the key is absent", async () => {
      process.env.MESSAGE_ENCRYPTION_KEY = KEY;
      const withKey = await freshModule();
      const ct = withKey.encryptMessage("classified");

      delete process.env.MESSAGE_ENCRYPTION_KEY;
      const withoutKey = await freshModule();
      expect(withoutKey.decryptMessage(ct)).toContain("decryption key unavailable");
    });
  });
});

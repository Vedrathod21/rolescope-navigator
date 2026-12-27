/**
 * ROLESCOPE NAVIGATOR — Encrypted Local Evidence Vault (AES-256-GCM)
 * Encrypts raw evidence binaries at rest under data/vault/<id>.enc.
 * Key source: process.env.EVIDENCE_VAULT_KEY (64 hex chars / 32 bytes).
 * When unset, an ephemeral in-memory 256-bit key is generated (never written to disk).
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const SAFE_VAULT_ID_RE = /^[a-f0-9-]{8,64}$/i;

export type VaultKeyMode = "env" | "ephemeral_memory";

function loadVaultKey(): { key: Buffer; mode: VaultKeyMode } {
  const raw = process.env.EVIDENCE_VAULT_KEY?.trim() ?? "";
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return { key: Buffer.from(raw, "hex"), mode: "env" };
  }
  return { key: crypto.randomBytes(32), mode: "ephemeral_memory" };
}

export class EncryptedEvidenceVault {
  private readonly baseDir: string;
  private readonly key: Buffer;
  private readonly keyMode: VaultKeyMode;

  constructor(vaultDir: string) {
    this.baseDir = path.resolve(vaultDir);
    const loaded = loadVaultKey();
    this.key = loaded.key;
    this.keyMode = loaded.mode;
  }

  public getKeyMode(): VaultKeyMode {
    return this.keyMode;
  }

  private resolveBlobPath(vaultId: string): string {
    if (!SAFE_VAULT_ID_RE.test(vaultId)) {
      throw new Error("INVALID_VAULT_ID");
    }
    const target = path.resolve(this.baseDir, `${vaultId}.enc`);
    if (!target.startsWith(`${this.baseDir}${path.sep}`)) {
      throw new Error("PATH_TRAVERSAL_BLOCKED");
    }
    return target;
  }

  /**
   * Stores plaintext buffer encrypted with AES-256-GCM as:
   * [12-byte random IV][16-byte GCM auth tag][ciphertext]
   */
  public storeEncrypted(plaintext: Buffer): {
    vault_id: string;
    sha256: string;
    encrypted_bytes: number;
  } {
    fs.mkdirSync(this.baseDir, { recursive: true });
    const vaultId = crypto.randomUUID();
    const targetPath = this.resolveBlobPath(vaultId);

    const sha256 = crypto.createHash("sha256").update(plaintext).digest("hex");
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const payload = Buffer.concat([iv, authTag, ciphertext]);

    const tmpPath = `${targetPath}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, payload, { mode: 0o600 });
    fs.renameSync(tmpPath, targetPath);

    return {
      vault_id: vaultId,
      sha256,
      encrypted_bytes: payload.length,
    };
  }

  /**
   * Reads and decrypts a stored AES-256-GCM blob, verifying authenticity tag.
   */
  public readDecrypted(vaultId: string): Buffer {
    const targetPath = this.resolveBlobPath(vaultId);
    if (!fs.existsSync(targetPath)) {
      throw new Error("BLOB_NOT_FOUND");
    }
    const payload = fs.readFileSync(targetPath);
    if (payload.length < IV_LENGTH + AUTH_TAG_LENGTH) {
      throw new Error("BLOB_CORRUPT");
    }
    const iv = payload.subarray(0, IV_LENGTH);
    const authTag = payload.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const ciphertext = payload.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

    const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }

  public deleteBlob(vaultId: string): boolean {
    try {
      const targetPath = this.resolveBlobPath(vaultId);
      if (!fs.existsSync(targetPath)) return false;
      fs.unlinkSync(targetPath);
      return true;
    } catch {
      return false;
    }
  }
}

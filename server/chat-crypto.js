import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function keys() {
  const id = process.env.CHAT_ENCRYPTION_KEY_ID || "v1";
  const values = {
    ...JSON.parse(process.env.CHAT_DECRYPTION_KEYS || "{}"),
    [id]: process.env.CHAT_ENCRYPTION_KEY,
  };
  const result = {};
  for (const [name, value] of Object.entries(values)) {
    if (!value) continue;
    const key = Buffer.from(value, "base64");
    if (key.length !== 32)
      throw Error("Chat encryption keys must be 32-byte base64 values");
    result[name] = key;
  }
  if (!result[id]) throw Error("Chat encryption key is not configured");
  return { id, result };
}
export function validateChatKeys() {
  keys();
}
export function encryptMessages(owner, messages) {
  const { id, result } = keys();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", result[id], iv);
  cipher.setAAD(Buffer.from(`acadly:conversation:v1:${String(owner)}`));
  const content = Buffer.concat([
    cipher.update(JSON.stringify(messages), "utf8"),
    cipher.final(),
  ]);
  return {
    version: 1,
    keyId: id,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: content.toString("base64"),
  };
}
export function decryptMessages(owner, encrypted) {
  if (!encrypted || (!encrypted.ciphertext && !encrypted.version)) return [];
  const { result } = keys();
  if (encrypted.version !== 1 || !result[encrypted.keyId])
    throw Error("Conversation decryption key is unavailable");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    result[encrypted.keyId],
    Buffer.from(encrypted.iv, "base64"),
  );
  decipher.setAAD(Buffer.from(`acadly:conversation:v1:${String(owner)}`));
  decipher.setAuthTag(Buffer.from(encrypted.tag, "base64"));
  return JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
      decipher.final(),
    ]).toString("utf8"),
  );
}

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import {
  buildIdempotencyKey,
  decryptSecret,
  encryptSecret,
  generateOpaqueToken,
  parseEncryptionKey,
  safeEquals,
} from "../src/crypto.js";

const HEX_KEY = randomBytes(32).toString("hex");
const B64_KEY = randomBytes(32).toString("base64");

test("encryptSecret and decryptSecret roundtrip with hex and base64 keys", () => {
  const secret = "oauth_token_super_secret_123";
  const envHex = encryptSecret(secret, HEX_KEY);
  assert.equal(envHex.startsWith("v1:"), true);
  assert.notEqual(envHex.includes(secret), true);
  assert.equal(decryptSecret(envHex, HEX_KEY), secret);

  const envB64 = encryptSecret(secret, B64_KEY);
  assert.equal(decryptSecret(envB64, B64_KEY), secret);
});

test("encryptSecret produces unique IV envelopes for identical plaintexts", () => {
  const first = encryptSecret("same-value", HEX_KEY);
  const second = encryptSecret("same-value", HEX_KEY);
  assert.notEqual(first, second);
});

test("decryptSecret rejects tampered ciphertext or wrong key", () => {
  const env = encryptSecret("token-abc", HEX_KEY);
  const wrongKey = randomBytes(32).toString("hex");
  assert.throws(() => decryptSecret(env, wrongKey));

  const tampered = env.slice(0, -2) + (env.endsWith("AA") ? "BB" : "AA");
  assert.throws(() => decryptSecret(tampered, HEX_KEY));
});

test("parseEncryptionKey rejects short or non-canonical keys", () => {
  assert.throws(() => parseEncryptionKey("short-key"));
  assert.throws(() => parseEncryptionKey("a".repeat(63)));
});

test("buildIdempotencyKey is deterministic per workspace/target/revision", () => {
  const k1 = buildIdempotencyKey("ws-1", "pt-1", 1);
  const k2 = buildIdempotencyKey("ws-1", "pt-1", 1);
  const k3 = buildIdempotencyKey("ws-1", "pt-1", 2);
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
  assert.equal(k1.length, 32);
});

test("generateOpaqueToken and safeEquals work properly", () => {
  const t1 = generateOpaqueToken(32);
  const t2 = generateOpaqueToken(32);
  assert.notEqual(t1, t2);
  assert.equal(safeEquals(t1, t1), true);
  assert.equal(safeEquals(t1, t2), false);
  assert.equal(safeEquals("abc", "abcd"), false);
});

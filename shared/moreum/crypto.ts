/**
 * Cross-platform vault token derivation and authenticated encryption.
 * Uses pure-JS SHA-256 + HMAC-SHA256 + CTR-HMAC (v2) so it works identically
 * across iOS, Android, Expo Go, Web (including non-HTTPS preview), and Node tests.
 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const padLen = ((55 - (data.length % 64)) + 64) % 64;
  const padded = new Uint8Array(data.length + 1 + padLen + 8);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padded.length - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) =>
    outView.setUint32(idx * 4, val, false),
  );
  return out;
}

function hmacSha256(key: Uint8Array, msg: Uint8Array): Uint8Array {
  const blockKey = new Uint8Array(64);
  blockKey.set(key.length > 64 ? sha256Bytes(key) : key);
  const oPad = new Uint8Array(64);
  const iPad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    oPad[i] = blockKey[i] ^ 0x5c;
    iPad[i] = blockKey[i] ^ 0x36;
  }
  const inner = new Uint8Array(64 + msg.length);
  inner.set(iPad);
  inner.set(msg, 64);
  const innerHash = sha256Bytes(inner);
  const outer = new Uint8Array(64 + 32);
  outer.set(oPad);
  outer.set(innerHash, 64);
  return sha256Bytes(outer);
}

function utf8Encode(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function utf8Decode(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const B64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < bytes.length ? B64_CHARS[b2 & 63] : "=";
  }
  return out;
}

function fromBase64(str: string): Uint8Array {
  const clean = str.replace(/[^A-Za-z0-9+/=]/g, "");
  const pad = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((clean.length * 3) / 4 - pad);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = B64_CHARS.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === "=" ? 0 : B64_CHARS.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === "=" ? 0 : B64_CHARS.indexOf(clean[i + 3]);
    out[p++] = (c0 << 2) | (c1 >> 4);
    if (p < out.length) out[p++] = ((c1 & 15) << 4) | (c2 >> 2);
    if (p < out.length) out[p++] = ((c2 & 3) << 6) | c3;
  }
  return out;
}

function randomBytes(len: number): Uint8Array {
  const out = new Uint8Array(len);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(out);
  } else {
    for (let i = 0; i < len; i++) out[i] = Math.floor(Math.random() * 256);
  }
  return out;
}

/**
 * Derive a 64-char hex bearer token from the user's 28-char vault key.
 * Server stores SHA-256(token), never knowing the user's raw key.
 */
export function deriveVaultToken(key: string): string {
  return toHex(hmacSha256(utf8Encode("moreum-v2-token"), utf8Encode(key)));
}

function deriveKeys(key: string): { encKey: Uint8Array; macKey: Uint8Array } {
  const raw = utf8Encode(key);
  return {
    encKey: hmacSha256(utf8Encode("moreum-v2-enc"), raw),
    macKey: hmacSha256(utf8Encode("moreum-v2-mac"), raw),
  };
}

function xorKeystream(
  data: Uint8Array,
  encKey: Uint8Array,
  iv: Uint8Array,
): Uint8Array {
  const out = new Uint8Array(data.length);
  const blockInput = new Uint8Array(iv.length + 4);
  blockInput.set(iv);
  const view = new DataView(blockInput.buffer);

  for (let offset = 0, counter = 0; offset < data.length; offset += 32, counter++) {
    view.setUint32(iv.length, counter, false);
    const stream = hmacSha256(encKey, blockInput);
    const end = Math.min(offset + 32, data.length);
    for (let i = offset; i < end; i++) {
      out[i] = data[i] ^ stream[i - offset];
    }
  }
  return out;
}

export function sealVaultData(key: string, payload: unknown): string {
  const { encKey, macKey } = deriveKeys(key);
  const iv = randomBytes(12);
  const plain = utf8Encode(JSON.stringify(payload));
  const cipher = xorKeystream(plain, encKey, iv);
  const macInput = new Uint8Array(iv.length + cipher.length);
  macInput.set(iv);
  macInput.set(cipher, iv.length);
  const tag = hmacSha256(macKey, macInput);
  return `v2.${toBase64(iv)}.${toBase64(cipher)}.${toBase64(tag)}`;
}

export function openVaultData<T = unknown>(key: string, blob: string): T {
  const parts = blob.split(".");
  if (parts.length !== 4 || parts[0] !== "v2") {
    throw new Error("지원하지 않는 보관함 형식이에요.");
  }
  const iv = fromBase64(parts[1]);
  const cipher = fromBase64(parts[2]);
  const tag = fromBase64(parts[3]);
  const { encKey, macKey } = deriveKeys(key);

  const macInput = new Uint8Array(iv.length + cipher.length);
  macInput.set(iv);
  macInput.set(cipher, iv.length);
  const expectedTag = hmacSha256(macKey, macInput);

  let diff = expectedTag.length ^ tag.length;
  for (let i = 0; i < Math.min(expectedTag.length, tag.length); i++) {
    diff |= expectedTag[i] ^ tag[i];
  }
  if (diff !== 0) {
    throw new Error("열쇠가 맞지 않거나 보관함이 손상되었어요.");
  }

  const plain = xorKeystream(cipher, encKey, iv);
  return JSON.parse(utf8Decode(plain)) as T;
}

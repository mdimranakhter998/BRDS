
import forge from 'node-forge/lib/forge';
import 'node-forge/lib/util';
import 'node-forge/lib/random';
import 'node-forge/lib/aes';
import 'node-forge/lib/hmac';
import 'node-forge/lib/sha256';
import 'node-forge/lib/pem';
import 'node-forge/lib/asn1';
import 'node-forge/lib/rsa';

const KEY_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

interface EncryptedPayload {
  iv: string;
  value: string;
  mac: string;
  ts: string;
}

// Generate Session Key
export function generateSessionKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  return Array.from(
    bytes,
    b => KEY_CHARS[b % KEY_CHARS.length]
  ).join('');
}

// RSA Encryption
export function rsaEncrypt(
  plainText: string,
  publicKeyPem: string
): string {

  const der = forge.pem.decode(publicKeyPem)[0].body;

  const publicKey = forge.pki.publicKeyFromAsn1(
    forge.asn1.fromDer(der)
  ) as forge.pki.rsa.PublicKey;

  const encrypted = publicKey.encrypt(
    forge.util.encodeUtf8(plainText),
    'RSAES-PKCS1-V1_5'
  );

  return forge.util.encode64(encrypted);
}

// AES Encryption
export function aesEncrypt(
  plainText: string,
  key: string
): string {

  const keyBytes = forge.util.encodeUtf8(key);
  const iv = forge.random.getBytesSync(16);

  const cipher = forge.cipher.createCipher(
    'AES-CBC',
    keyBytes
  );

  cipher.start({ iv });

  cipher.update(
    forge.util.createBuffer(
      forge.util.encodeUtf8(plainText)
    )
  );

  cipher.finish();

  const ivB64 = forge.util.encode64(iv);

  const value = toUrlSafe(
    forge.util.encode64(cipher.output.getBytes())
  );

  const payload: EncryptedPayload = {
    iv: ivB64,
    value,
    mac: hmacHex(ivB64 + value, keyBytes),
    ts: utcTimestamp()
  };

  return toUrlSafe(
    forge.util.encode64(
      forge.util.encodeUtf8(JSON.stringify(payload))
    )
  );
}

// AES Decryption - Object, Array and String Support
export function aesDecrypt<T = any>(
  cipherText: string,
  key: string
): T {

  const keyBytes = forge.util.encodeUtf8(key);

  const payload = JSON.parse(
    forge.util.decodeUtf8(
      fromUrlSafe(cipherText)
    )
  ) as EncryptedPayload;

  const expectedMac = hmacHex(
    payload.iv + payload.value,
    keyBytes
  );

  if (expectedMac !== payload.mac) {
    throw new Error('Response integrity check failed');
  }

  const decipher = forge.cipher.createDecipher(
    'AES-CBC',
    keyBytes
  );

  decipher.start({
    iv: forge.util.decode64(payload.iv)
  });

  decipher.update(
    forge.util.createBuffer(
      fromUrlSafe(payload.value)
    )
  );

  if (!decipher.finish()) {
    throw new Error('Unable to decrypt response');
  }

  const decryptedText = forge.util.decodeUtf8(
    decipher.output.getBytes()
  );

  // Automatically return Object, Array, Number or String
  try {
    return JSON.parse(decryptedText) as T;
  } catch {
    return decryptedText as T;
  }
}

// HMAC SHA256
function hmacHex(
  data: string,
  keyBytes: string
): string {

  const hmac = forge.hmac.create();

  hmac.start('sha256', keyBytes);
  hmac.update(forge.util.encodeUtf8(data));

  return hmac.digest().toHex();
}

// URL Safe Base64
function toUrlSafe(b64: string): string {
  return b64
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromUrlSafe(s: string): string {

  const b64 = s
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  return forge.util.decode64(
    b64.padEnd(
      Math.ceil(b64.length / 4) * 4,
      '='
    )
  );
}

// UTC Timestamp
function utcTimestamp(): string {

  const d = new Date();

  const p = (n: number) =>
    String(n).padStart(2, '0');

  return `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

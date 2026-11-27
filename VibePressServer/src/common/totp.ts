import { createHmac, randomBytes } from 'crypto';

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buf: Buffer): string {
  let bits = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    out += BASE32_CHARS[parseInt(bits.slice(i, i + 5), 2)];
  }
  const rem = bits.length % 5;
  if (rem > 0) {
    out += BASE32_CHARS[parseInt(bits.slice(-rem).padEnd(5, '0'), 2)];
  }
  return out;
}

function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = BASE32_CHARS.indexOf(ch);
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export interface TotpOptions {
  digits?: number;
  step?: number;
  algorithm?: 'sha1' | 'sha256' | 'sha512';
}

const DEFAULTS: Required<TotpOptions> = { digits: 6, step: 60, algorithm: 'sha1' };

export function hotp(secret: Buffer, counter: number, opts: Required<TotpOptions>): string {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac(opts.algorithm, secret).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const code = binary % Math.pow(10, opts.digits);
  return String(code).padStart(opts.digits, '0');
}

export function generateTotp(secretBase32: string, opts: TotpOptions = {}): string {
  const options = { ...DEFAULTS, ...opts };
  const secret = base32Decode(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / options.step);
  return hotp(secret, counter, options);
}

export function verifyTotp(token: string, secretBase32: string, opts: TotpOptions & { window?: number } = {}): boolean {
  const options = { ...DEFAULTS, window: 1, ...opts };
  const secret = base32Decode(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / options.step);
  for (let i = -options.window; i <= options.window; i++) {
    if (hotp(secret, counter + i, options) === token) return true;
  }
  return false;
}

export function generateSecret(length = 20): string {
  return base32Encode(randomBytes(length));
}
const crypto = require('crypto');

const SECRET_SETTING_KEYS = [
  'facebookPageToken',
  'instagramAccessToken',
  'tiktokToken',
  'zaloToken',
  'shopeePartnerKey',
  'telegramBotToken',
  'geminiApiKey',
  'smtpPass'
];

const ENC_PREFIX = 'enc:v1:';

function getEncryptionKey() {
  const secret = process.env.AUTOBIZ_ENCRYPTION_KEY || process.env.AUTOBIZ_AUTH_SECRET || 'autobiz_aes256_local_dev_key_2026';
  return crypto.createHash('sha256').update(String(secret), 'utf8').digest();
}

function encryptSecret(plain) {
  if (plain === undefined || plain === null) return '';
  const str = String(plain);
  if (!str) return '';
  if (str.startsWith(ENC_PREFIX)) return str;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(val) {
  if (val === undefined || val === null) return '';
  const str = String(val);
  if (!str) return '';
  if (!str.startsWith(ENC_PREFIX)) return str;
  try {
    const parts = str.slice(ENC_PREFIX.length).split(':');
    if (parts.length !== 3) return '';
    const [ivHex, tagHex, encHex] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encHex, 'hex')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

function maskSecret(plain) {
  const str = decryptSecret(plain);
  if (!str) return '';
  if (str.length <= 6) return '••••••';
  return `••••${str.slice(-4)}`;
}

function isMaskedValue(val) {
  return typeof val === 'string' && val.startsWith('••••');
}

module.exports = {
  SECRET_SETTING_KEYS,
  ENC_PREFIX,
  encryptSecret,
  decryptSecret,
  maskSecret,
  isMaskedValue
};

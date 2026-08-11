import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

function loadEnvFile() {
  try {
    const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
    if (!fs.existsSync(envPath)) return;
    const text = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch (err) {
    console.warn('[config] Failed to load .env:', err.message);
  }
}

loadEnvFile();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const devSessionSecret = 'neko-dev-only-session-secret';
const sessionSecret = process.env.SESSION_SECRET || (isProd ? null : devSessionSecret);

if (!sessionSecret) {
  throw new Error('[config] SESSION_SECRET is required in production');
}

if (!isProd && !process.env.SESSION_SECRET) {
  console.warn('[security] SESSION_SECRET not set; using insecure development default. Set SESSION_SECRET before deploying.');
}

const corsOriginEnv = process.env.CORS_ORIGIN;
let corsOrigin;
if (!corsOriginEnv || corsOriginEnv === 'true') {
  corsOrigin = isProd ? false : true;
  if (isProd) {
    console.warn('[security] CORS_ORIGIN not set; credentialed cross-origin requests are disabled.');
  }
} else if (corsOriginEnv === 'false') {
  corsOrigin = false;
} else {
  corsOrigin = corsOriginEnv.split(',').map((s) => s.trim()).filter(Boolean);
}

export const config = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT || 3000),
  sessionSecret,
  sessionMaxAgeMs: Number(process.env.SESSION_MAX_AGE_MS || 24 * 60 * 60 * 1000),
  corsOrigin,
  jsonBodyLimit: process.env.JSON_BODY_LIMIT || '100kb',
  admin: {
    defaultUsername: process.env.ADMIN_USERNAME || 'admin',
    defaultPassword: process.env.ADMIN_PASSWORD || null,
    minPasswordLength: Number(process.env.ADMIN_MIN_PASSWORD_LENGTH || 8),
  },
  rateLimit: {
    loginWindowMs: Number(process.env.LOGIN_RATE_WINDOW_MS || 15 * 60 * 1000),
    loginMaxAttempts: Number(process.env.LOGIN_RATE_MAX || 10),
    friendApplyWindowMs: Number(process.env.FRIEND_APPLY_RATE_WINDOW_MS || 60 * 60 * 1000),
    friendApplyMaxAttempts: Number(process.env.FRIEND_APPLY_RATE_MAX || 5),
  },
};

export function createInitialAdminPassword() {
  if (config.admin.defaultPassword) {
    return {
      password: config.admin.defaultPassword,
      generated: false,
      fromEnv: true,
    };
  }

  if (config.isProd) {
    const password = crypto.randomBytes(9).toString('base64url');
    return { password, generated: true, fromEnv: false };
  }

  return { password: 'admin123', generated: false, fromEnv: false };
}

export default config;

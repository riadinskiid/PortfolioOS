import { createHmac, timingSafeEqual, randomBytes, scryptSync } from 'crypto';
import { AppError } from './errors.js';

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET environment variable is required in production');
}
const SECRET   = process.env.JWT_SECRET || 'dev-only-insecure-secret-do-not-use-in-prod';
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

/* ── JWT-like token (HMAC-SHA256) ──────────────────────────────────── */
export function createToken(payload) {
  const data    = JSON.stringify({ ...payload, exp: Date.now() + TOKEN_TTL });
  const encoded = Buffer.from(data).toString('base64url');
  const sig     = createHmac('sha256', SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token) {
  try {
    const dot = token.lastIndexOf('.');
    if (dot < 0) return null;
    const encoded  = token.slice(0, dot);
    const sig      = token.slice(dot + 1);
    const expected = createHmac('sha256', SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig,      'base64url');
    const b = Buffer.from(expected, 'base64url');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString());
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

/* ── Password hashing (scrypt — built into Node.js, production-grade) ─ */
export async function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export async function checkPassword(plain, stored) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const check = scryptSync(plain, salt, 64).toString('hex');
  // Constant-time compare
  const a = Buffer.from(check, 'hex');
  const b = Buffer.from(hash,  'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/* ── Email verification token (single-use) ────────────────────────── */
export function createVerifyToken() {
  return randomBytes(32).toString('hex');
}

/* ── Middleware ────────────────────────────────────────────────────── */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError('Требуется авторизация', 401));
  const payload = verifyToken(token);
  if (!payload) return next(new AppError('Токен недействителен или истёк', 401));
  req.user = payload;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    requireAuth(req, res, (err) => {
      if (err) return next(err);
      if (!roles.includes(req.user.role)) return next(new AppError('Недостаточно прав', 403));
      next();
    });
  };
}

const WRITE_ROLES  = ['admin', 'portfolio_owner', 'product_owner', 'task_creator'];
const MANAGE_ROLES = ['admin', 'portfolio_owner', 'product_owner'];
export const ADMIN_ROLES  = ['admin', 'portfolio_owner'];

export function requireWrite(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (!WRITE_ROLES.includes(req.user.role)) return next(new AppError('Только для создания/редактирования', 403));
    next();
  });
}

export function requireManage(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (!MANAGE_ROLES.includes(req.user.role)) return next(new AppError('Недостаточно прав для управления', 403));
    next();
  });
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (!ADMIN_ROLES.includes(req.user.role)) return next(new AppError('Только для администраторов', 403));
    next();
  });
}

/* ── Simple in-memory rate limiter (no Redis needed) ──────────────── */
const _limits = new Map();
export function rateLimit(key, maxReqs, windowMs) {
  const now = Date.now();
  const entry = _limits.get(key) || { count: 0, reset: now + windowMs };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + windowMs; }
  entry.count++;
  _limits.set(key, entry);
  if (entry.count > maxReqs) {
    const wait = Math.ceil((entry.reset - now) / 1000);
    throw new AppError(`Слишком много попыток. Подождите ${wait} сек.`, 429);
  }
}
// Cleanup every 10 minutes
setInterval(() => { const now = Date.now(); _limits.forEach((v,k) => { if (v.reset < now) _limits.delete(k); }); }, 600_000);

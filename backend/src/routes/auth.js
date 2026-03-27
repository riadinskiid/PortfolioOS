import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { createToken, hashPassword, checkPassword, requireAuth, createVerifyToken, rateLimit } from '../middleware/auth.js';
import { sendVerifyEmail, sendPasswordReset } from '../utils/email.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };

/* ── POST /api/auth/register ───────────────────────────────────────── */
router.post('/register',
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Пароль минимум 8 символов'),
  body('name').trim().notEmpty().withMessage('Укажите имя'),
  ok,
  async (req,res,next) => {
    try {
      rateLimit(`reg:${req.ip}`, 5, 60_000); // 5 registrations per minute per IP
      const db = getDb();

      // Check if registration is open
      const regOpen = db.prepare("SELECT value FROM settings WHERE key='registration_open'").get();
      if (regOpen?.value !== '1') return next(new AppError('Регистрация временно закрыта. Обратитесь к администратору.', 403));

      const { email, password, name } = req.body;
      if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return next(new AppError('Email уже зарегистрирован', 409));

      const hash  = await hashPassword(password);
      const token = createVerifyToken();
      const exp   = new Date(Date.now() + 24*60*60*1000).toISOString();

      db.prepare(`INSERT INTO users (email,password_hash,name,role,active,email_verified,verify_token,verify_expires) VALUES (?,?,?,?,0,0,?,?)`)
        .run(email, hash, name, 'viewer', token, exp);

      await sendVerifyEmail(email, token);

      res.status(201).json({ data: { message: 'Аккаунт создан. Проверьте email для подтверждения.' } });
    } catch(e) { next(e); }
  }
);

/* ── GET /api/auth/verify-email?token=... ─────────────────────────── */
router.get('/verify-email', async (req,res,next) => {
  try {
    const db = getDb();
    const { token } = req.query;
    if (!token) return next(new AppError('Токен не указан', 400));
    const user = db.prepare('SELECT * FROM users WHERE verify_token=?').get(token);
    if (!user || !user.verify_expires || new Date(user.verify_expires) <= new Date()) {
      return next(new AppError('Ссылка недействительна или истекла', 400));
    }
    db.prepare("UPDATE users SET email_verified=1, active=1, verify_token=NULL, verify_expires=NULL WHERE id=?").run(user.id);
    res.json({ data: { message: 'Email подтверждён. Теперь вы можете войти.' } });
  } catch(e) { next(e); }
});

/* ── POST /api/auth/login ──────────────────────────────────────────── */
router.post('/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  ok,
  async (req,res,next) => {
    try {
      rateLimit(`login:${req.ip}`, 10, 60_000); // 10 attempts/min per IP
      const db = getDb();
      const user = db.prepare('SELECT * FROM users WHERE email=?').get(req.body.email);

      if (!user || !(await checkPassword(req.body.password, user.password_hash))) {
        return next(new AppError('Неверный email или пароль', 401));
      }
      if (!user.email_verified) return next(new AppError('Подтвердите email перед входом', 403));
      if (!user.active) return next(new AppError('Аккаунт деактивирован', 403));

      try {
        db.prepare('UPDATE users SET last_login=? WHERE id=?').run(new Date().toISOString(), user.id);
      } catch (_) {
        /* ignore DB quirks; login must still succeed */
      }
      const token = createToken({ id:user.id, email:user.email, role:user.role, name:user.name });
      res.json({ data: { token, user: { id:user.id, email:user.email, name:user.name, role:user.role } } });
    } catch(e) { next(e); }
  }
);

/* ── POST /api/auth/forgot-password ───────────────────────────────── */
router.post('/forgot-password',
  body('email').isEmail().normalizeEmail(),
  ok,
  async (req,res,next) => {
    try {
      rateLimit(`reset:${req.ip}`, 3, 300_000); // 3 per 5 min
      const db = getDb();
      const user = db.prepare('SELECT * FROM users WHERE email=? AND active=1').get(req.body.email);
      // Always return success to prevent email enumeration
      if (user) {
        const token = createVerifyToken();
        const exp   = new Date(Date.now() + 60*60*1000).toISOString(); // 1 hour
        db.prepare('UPDATE users SET reset_token=?, reset_expires=? WHERE id=?').run(token, exp, user.id);
        await sendPasswordReset(user.email, token);
      }
      res.json({ data: { message: 'Если аккаунт существует, на email отправлена ссылка для сброса пароля.' } });
    } catch(e) { next(e); }
  }
);

/* ── POST /api/auth/reset-password ────────────────────────────────── */
router.post('/reset-password',
  body('token').notEmpty(),
  body('password').isLength({ min: 8 }),
  ok,
  async (req,res,next) => {
    try {
      const db = getDb();
      const user = db.prepare('SELECT * FROM users WHERE reset_token=?').get(req.body.token);
      if (!user || !user.reset_expires || new Date(user.reset_expires) <= new Date()) {
        return next(new AppError('Ссылка недействительна или истекла', 400));
      }
      const hash = await hashPassword(req.body.password);
      db.prepare('UPDATE users SET password_hash=?, reset_token=NULL, reset_expires=NULL WHERE id=?').run(hash, user.id);
      res.json({ data: { message: 'Пароль успешно изменён. Войдите с новым паролем.' } });
    } catch(e) { next(e); }
  }
);

/* ── GET /api/auth/me ──────────────────────────────────────────────── */
router.get('/me', requireAuth, (req,res) => {
  const user = getDb().prepare('SELECT id,email,name,role,created_at,last_login FROM users WHERE id=?').get(req.user.id);
  res.json({ data: user });
});

export default router;

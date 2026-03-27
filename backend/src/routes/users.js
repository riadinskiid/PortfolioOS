import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { hashPassword, requireRole } from '../middleware/auth.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };

const ROLES = ['admin','portfolio_owner','product_owner','task_creator','viewer'];

// Only admin can manage users
router.use(requireRole('admin'));

router.get('/', (_req,res) => {
  const users = getDb().prepare('SELECT id,email,name,role,active,created_at,last_login FROM users ORDER BY role,name').all();
  res.json({ data: users });
});

router.post('/',
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('name').trim().notEmpty(),
  body('role').isIn(ROLES),
  ok,
  async (req,res,next) => {
    const db = getDb();
    if (db.prepare('SELECT id FROM users WHERE email=?').get(req.body.email)) return next(new AppError('Email уже занят',409));
    const hash = await hashPassword(req.body.password);
    const r = db.prepare('INSERT INTO users (email,password_hash,name,role) VALUES (?,?,?,?)').run(req.body.email, hash, req.body.name, req.body.role);
    const user = db.prepare('SELECT id,email,name,role,active,created_at FROM users WHERE id=?').get(r.lastInsertRowid);
    res.status(201).json({ data: user });
  }
);

router.patch('/:id',
  param('id').isInt(),
  body('name').optional().trim().notEmpty(),
  body('role').optional().isIn(ROLES),
  body('active').optional().isBoolean(),
  body('password').optional().isLength({ min: 6 }),
  ok,
  async (req,res,next) => {
    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
    if (!user) return next(new AppError('User not found',404));
    const updates = {};
    if (req.body.name)    updates.name = req.body.name;
    if (req.body.role)    updates.role = req.body.role;
    if (req.body.active !== undefined) updates.active = req.body.active ? 1 : 0;
    if (req.body.password) updates.password_hash = await hashPassword(req.body.password);
    if (!Object.keys(updates).length) return res.json({ data: user });
    const cols = Object.keys(updates).map(k=>`${k}=?`).join(', ');
    db.prepare(`UPDATE users SET ${cols} WHERE id=?`).run(...Object.values(updates), req.params.id);
    res.json({ data: db.prepare('SELECT id,email,name,role,active FROM users WHERE id=?').get(req.params.id) });
  }
);

router.delete('/:id', param('id').isInt(), ok, (req,res,next) => {
  const db = getDb();
  if (String(req.params.id) === String(req.user?.id)) return next(new AppError('Нельзя удалить себя',400));
  if (!db.prepare('SELECT id FROM users WHERE id=?').get(req.params.id)) return next(new AppError('User not found',404));
  db.prepare('UPDATE users SET active=0 WHERE id=?').run(req.params.id);
  res.json({ data: { deactivated: true } });
});

export default router;

import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { requireManage } from '../middleware/auth.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };

// GET all pending approvals
router.get('/', (req,res) => {
  const db=getDb();
  const rows=db.prepare(`
    SELECT a.*, t.name as task_name, t.type as task_type, t.score, p.name as product_name, p.color as product_color
    FROM approvals a
    JOIN tasks t ON t.id=a.task_id
    JOIN products p ON p.id=a.product_id
    WHERE a.status='pending'
    ORDER BY t.score DESC
  `).all();
  res.json({data:rows});
});

// PATCH approve or reject (product_owner and above)
router.patch('/:id', requireManage,
  param('id').isInt(),
  body('action').isIn(['approved','rejected']),
  body('note').optional().isString(),
  ok,
  (req,res,next) => {
    const db=getDb();
    const a=db.prepare('SELECT * FROM approvals WHERE id=?').get(req.params.id);
    if(!a) return next(new AppError('Approval not found',404));
    if(a.status!=='pending') return next(new AppError('Already resolved',400));
    db.prepare('UPDATE approvals SET status=?,note=?,resolved_at=? WHERE id=?').run(
      req.body.action,
      req.body.note || '',
      new Date().toISOString(),
      req.params.id
    );
    // Update task status
    const newStatus=req.body.action==='approved'?'backlog':'archived';
    db.prepare('UPDATE tasks SET status=?, updated_at=? WHERE id=?').run(newStatus, new Date().toISOString(), a.task_id);
    res.json({data:{...a, status:req.body.action}});
  }
);

export default router;

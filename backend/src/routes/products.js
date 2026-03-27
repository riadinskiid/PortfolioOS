import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { requireManage } from '../middleware/auth.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };
const COLORS=['#6366f1','#22c55e','#38bdf8','#f59e0b','#f97316','#ef4444','#a78bfa','#ec4899','#14b8a6'];
const CRITS=['very-high','high','medium','low'];

router.get('/', (_req,res) => {
  const products=getDb().prepare(`
    SELECT p.*,
      COUNT(CASE WHEN t.type='product' AND t.status!='archived' THEN 1 END) as task_count_product,
      COUNT(CASE WHEN t.type='tech'    AND t.status!='archived' THEN 1 END) as task_count_tech,
      COUNT(CASE WHEN t.type='risk'    AND t.status!='archived' THEN 1 END) as task_count_risk,
      MAX(CASE WHEN t.type='product' AND t.status!='archived' THEN t.score END) as top_score,
      MAX(CASE WHEN t.type='risk'    AND t.status!='archived' THEN t.score END) as top_risk_score
    FROM products p LEFT JOIN tasks t ON t.product_id=p.id
    WHERE p.archived=0 GROUP BY p.id ORDER BY p.sort_order, p.created_at
  `).all();
  res.json({data:products});
});

router.get('/:id', param('id').isInt(), ok, (req,res,next) => {
  const p=getDb().prepare('SELECT * FROM products WHERE id=? AND archived=0').get(req.params.id);
  if(!p) return next(new AppError('Product not found',404));
  res.json({data:p});
});

router.post('/', requireManage,
  body('name').trim().notEmpty().isLength({max:80}),
  body('description').optional().isString().isLength({max:500}),
  body('criticality').optional().isIn(CRITS),
  body('owner').optional().isString().isLength({max:100}),
  body('roadmap_owner').optional().isString().isLength({max:100}),
  body('color').optional().isString(),
  ok,
  (req,res) => {
    const db=getDb();
    const {name,description='',criticality='medium',owner='',roadmap_owner='',color}=req.body;
    const usedColors=db.prepare('SELECT color FROM products WHERE archived=0').all().map(r=>r.color);
    const chosenColor=color||COLORS.find(c=>!usedColors.includes(c))||COLORS[0];
    const icon=name.slice(0,2).toUpperCase();
    const maxOrder=db.prepare('SELECT MAX(sort_order) as m FROM products').get().m??-1;
    const r=db.prepare(`INSERT INTO products (name,description,icon,color,criticality,owner,roadmap_owner,sort_order) VALUES (?,?,?,?,?,?,?,?)`).run(name,description,icon,chosenColor,criticality,owner,roadmap_owner,maxOrder+1);
    res.status(201).json({data:db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid)});
  }
);

router.patch('/:id', requireManage,
  param('id').isInt(),
  body('name').optional().trim().notEmpty().isLength({max:80}),
  body('description').optional().isString().isLength({max:500}),
  body('criticality').optional().isIn(CRITS),
  body('owner').optional().isString().isLength({max:100}),
  body('roadmap_owner').optional().isString().isLength({max:100}),
  body('color').optional().isString(),
  ok,
  (req,res,next) => {
    const db=getDb();
    const p=db.prepare('SELECT * FROM products WHERE id=? AND archived=0').get(req.params.id);
    if(!p) return next(new AppError('Product not found',404));
    const fields=['name','description','criticality','owner','roadmap_owner','color'];
    const updates=Object.fromEntries(fields.filter(f=>req.body[f]!==undefined).map(f=>[f,req.body[f]]));
    if(updates.name) updates.icon=updates.name.slice(0,2).toUpperCase();
    if(!Object.keys(updates).length) return res.json({data:p});
    updates.updated_at = new Date().toISOString();
    const cols=Object.keys(updates).map(k=>`${k}=?`).join(', ');
    db.prepare(`UPDATE products SET ${cols} WHERE id=?`).run(...Object.values(updates),req.params.id);
    res.json({data:db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)});
  }
);

router.delete('/:id', requireManage, param('id').isInt(), ok, (req,res,next) => {
  const db=getDb();
  if(!db.prepare('SELECT id FROM products WHERE id=? AND archived=0').get(req.params.id)) return next(new AppError('Product not found',404));
  db.prepare('UPDATE products SET archived=1, updated_at=? WHERE id=?').run(new Date().toISOString(), req.params.id);
  res.json({data:{archived:true}});
});

export default router;

import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { requireManage } from '../middleware/auth.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };

// GET all releases (optionally filter by product)
router.get('/', (req,res) => {
  const db=getDb();
  let sql=`SELECT r.*, p.name as product_name, p.color as product_color,
    COUNT(rt.id) as task_count,
    SUM(CASE WHEN t.status='done' THEN 1 ELSE 0 END) as done_count
    FROM releases r
    JOIN products p ON p.id=r.product_id
    LEFT JOIN release_tasks rt ON rt.release_id=r.id
    LEFT JOIN tasks t ON t.id=rt.task_id
    WHERE p.archived=0`;
  const args=[];
  if(req.query.product_id){sql+=' AND r.product_id=?';args.push(req.query.product_id);}
  sql+=' GROUP BY r.id ORDER BY r.quarter, r.product_id';
  res.json({data:db.prepare(sql).all(...args)});
});

// GET single release with tasks
router.get('/:id', param('id').isInt(), ok, (req,res,next) => {
  const db=getDb();
  const r=db.prepare('SELECT * FROM releases WHERE id=?').get(req.params.id);
  if(!r) return next(new AppError('Release not found',404));
  const tasks=db.prepare(`
    SELECT t.*, rt.added_at FROM tasks t
    JOIN release_tasks rt ON rt.task_id=t.id
    WHERE rt.release_id=? ORDER BY t.score DESC
  `).all(req.params.id);
  res.json({data:{...r, tasks}});
});

// POST create release (product_owner and above)
router.post('/', requireManage,
  body('product_id').isInt(), body('name').trim().notEmpty(),
  body('quarter').trim().notEmpty(), body('capacity').optional().isFloat({min:1}),
  ok,
  (req,res) => {
    const db=getDb();
    const capRow=db.prepare("SELECT value FROM settings WHERE key='quarter_capacity'").get();
    const capacity=req.body.capacity||parseFloat(capRow?.value||'60');
    const r=db.prepare(`INSERT INTO releases (product_id,name,quarter,capacity) VALUES (?,?,?,?)`).run(req.body.product_id,req.body.name,req.body.quarter,capacity);
    res.status(201).json({data:db.prepare('SELECT * FROM releases WHERE id=?').get(r.lastInsertRowid)});
  }
);

// POST add task to release (product_owner and above)
router.post('/:id/tasks', requireManage, param('id').isInt(), body('task_id').isInt(), ok, (req,res,next) => {
  const db=getDb();
  const rel=db.prepare('SELECT * FROM releases WHERE id=?').get(req.params.id);
  if(!rel) return next(new AppError('Release not found',404));
  const task=db.prepare('SELECT * FROM tasks WHERE id=?').get(req.body.task_id);
  if(!task) return next(new AppError('Task not found',404));
  // Check capacity
  const loadRow=db.prepare(`SELECT COALESCE(SUM(CASE t.type WHEN 'risk' THEN t.risk_effort WHEN 'tech' THEN t.tech_effort ELSE t.effort END),0) as load FROM release_tasks rt JOIN tasks t ON t.id=rt.task_id WHERE rt.release_id=?`).get(req.params.id);
  const taskEff=task.type==='risk'?task.risk_effort:task.type==='tech'?task.tech_effort:task.effort;
  if((loadRow.load+taskEff)>rel.capacity) return next(new AppError(`Превышена ёмкость релиза (${rel.capacity} чел-дней)`,400));
  try {
    db.prepare('INSERT INTO release_tasks (release_id,task_id) VALUES (?,?)').run(req.params.id,req.body.task_id);
  } catch(e) { return next(new AppError('Задача уже в релизе',409)); }
  res.status(201).json({data:{release_id:req.params.id,task_id:req.body.task_id}});
});

// DELETE remove task from release (product_owner and above)
router.delete('/:id/tasks/:taskId', requireManage, param('id').isInt(), param('taskId').isInt(), ok, (req,res,next) => {
  const db=getDb();
  const r=db.prepare('SELECT id FROM release_tasks WHERE release_id=? AND task_id=?').get(req.params.id,req.params.taskId);
  if(!r) return next(new AppError('Task not in release',404));
  db.prepare('DELETE FROM release_tasks WHERE release_id=? AND task_id=?').run(req.params.id,req.params.taskId);
  res.json({data:{removed:true}});
});

export default router;

import { Router } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { requireWrite, requireManage } from '../middleware/auth.js';

const router = Router({ mergeParams: true });
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };

const TYPES=['product','tech','risk'];
const STATUSES=['backlog','in-progress','done','archived','pending_approval'];

function getProduct(id){ return getDb().prepare('SELECT id FROM products WHERE id=? AND archived=0').get(id); }

function logHistory(db, taskId, changedBy, field, from, to) {
  db.prepare(`INSERT INTO task_history (task_id,changed_by,field,value_from,value_to) VALUES (?,?,?,?,?)`).run(taskId, changedBy||'system', field, String(from??''), String(to??''));
}

function checkApproval(db, task, productId) {
  const row = db.prepare("SELECT value FROM settings WHERE key='rice_high_threshold'").get();
  const threshold = parseFloat(row?.value||'50');
  if ((task.score||0) >= threshold) {
    const existing = db.prepare("SELECT id FROM approvals WHERE task_id=? AND status='pending'").get(task.id);
    if (!existing) {
      db.prepare(`INSERT INTO approvals (task_id,product_id,requested_by,status) VALUES (?,?,?,?)`).run(task.id, productId, 'system', 'pending');
      db.prepare("UPDATE tasks SET status='pending_approval', updated_at=? WHERE id=?").run(new Date().toISOString(), task.id);
    }
    return true;
  }
  return false;
}

// GET tasks
router.get('/', param('productId').isInt(), query('type').optional().isIn(TYPES), query('status').optional().isIn(STATUSES), ok, (req,res,next) => {
  if (!getProduct(req.params.productId)) return next(new AppError('Product not found',404));
  let sql='SELECT * FROM tasks WHERE product_id=?'; const args=[req.params.productId];
  if(req.query.type){sql+=' AND type=?';args.push(req.query.type);}
  if(req.query.status){sql+=' AND status=?';args.push(req.query.status);}
  else{sql+=" AND status!='archived'";}
  sql+=' ORDER BY score DESC, created_at';
  res.json({data:getDb().prepare(sql).all(...args)});
});

// GET single task with history
router.get('/:id', param('productId').isInt(), param('id').isInt(), ok, (req,res,next) => {
  const db=getDb();
  const t=db.prepare('SELECT * FROM tasks WHERE id=? AND product_id=?').get(req.params.id,req.params.productId);
  if(!t) return next(new AppError('Task not found',404));
  const history=db.prepare('SELECT * FROM task_history WHERE task_id=? ORDER BY created_at DESC LIMIT 50').all(t.id);
  const approval=db.prepare("SELECT * FROM approvals WHERE task_id=? ORDER BY created_at DESC LIMIT 1").get(t.id);
  res.json({data:{...t,history,approval:approval||null}});
});

// POST create task (task_creator and above)
router.post('/', requireWrite, param('productId').isInt(),
  body('type').isIn(TYPES), body('name').trim().notEmpty().isLength({max:200}),
  body('description').optional().isString(),
  body('confidence').optional().isFloat({min:0,max:100}),
  body('money').optional().isFloat({min:0}), body('audience').optional().isFloat({min:0}),
  body('reputation').optional().isIn([0.5,1,1.5,2]), body('impact').optional().isIn([0.25,1,2,3]),
  body('effort').optional().isFloat({min:0.1}),
  body('frequency').optional().isFloat({min:0}), body('applications').optional().isFloat({min:0}),
  body('tech_confidence').optional().isIn([1,2,3]), body('tech_impact').optional().isIn([1,2,3]),
  body('product_score').optional().isFloat({min:0}), body('tech_effort').optional().isFloat({min:0.1}),
  body('damage').optional().isIn([1,2,3,10]),
  body('risk_confidence').optional().isIn([0.5,1,3]),
  body('risk_effort').optional().isFloat({min:0.1}),
  body('time_to_trigger').optional().isFloat({min:0.1}),
  body('urgency_coeff').optional().isFloat({min:0.1,max:5}),
  ok,
  (req,res,next) => {
    if(!getProduct(req.params.productId)) return next(new AppError('Product not found',404));
    const db=getDb();
    const D={confidence:50,money:0,audience:0,reputation:1,impact:1,effort:1,frequency:0,applications:0,tech_confidence:1,tech_impact:1,product_score:0,tech_effort:1,damage:1,risk_confidence:1,risk_effort:1,time_to_trigger:12,urgency_coeff:1,description:'',status:'backlog'};
    const data={...D,...req.body,product_id:req.params.productId};
    const r=db.prepare(`INSERT INTO tasks (product_id,type,name,description,status,confidence,money,audience,reputation,impact,effort,frequency,applications,tech_confidence,tech_impact,product_score,tech_effort,damage,risk_confidence,risk_effort,time_to_trigger,urgency_coeff) VALUES (@product_id,@type,@name,@description,@status,@confidence,@money,@audience,@reputation,@impact,@effort,@frequency,@applications,@tech_confidence,@tech_impact,@product_score,@tech_effort,@damage,@risk_confidence,@risk_effort,@time_to_trigger,@urgency_coeff)`).run(data);
    const task=db.prepare('SELECT * FROM tasks WHERE id=?').get(r.lastInsertRowid);
    checkApproval(db, task, req.params.productId);
    const updated=db.prepare('SELECT * FROM tasks WHERE id=?').get(r.lastInsertRowid);
    res.status(201).json({data:updated, needs_approval: updated.status==='pending_approval'});
  }
);

// PATCH update task — with history logging (task_creator and above)
router.patch('/:id', requireWrite, param('productId').isInt(), param('id').isInt(),
  body('name').optional().trim().notEmpty(), body('description').optional().isString(),
  body('status').optional().isIn(STATUSES),
  body('confidence').optional().isFloat({min:0,max:100}),
  body('money').optional().isFloat({min:0}), body('audience').optional().isFloat({min:0}),
  body('reputation').optional().isIn([0.5,1,1.5,2]), body('impact').optional().isIn([0.25,1,2,3]),
  body('effort').optional().isFloat({min:0.1}),
  body('frequency').optional().isFloat({min:0}), body('applications').optional().isFloat({min:0}),
  body('tech_confidence').optional().isIn([1,2,3]), body('tech_impact').optional().isIn([1,2,3]),
  body('product_score').optional().isFloat({min:0}), body('tech_effort').optional().isFloat({min:0.1}),
  body('damage').optional().isIn([1,2,3,10]),
  body('risk_confidence').optional().isIn([0.5,1,3]),
  body('risk_effort').optional().isFloat({min:0.1}),
  body('time_to_trigger').optional().isFloat({min:0.1}),
  body('urgency_coeff').optional().isFloat({min:0.1,max:5}),
  ok,
  (req,res,next) => {
    const db=getDb();
    const old=db.prepare('SELECT * FROM tasks WHERE id=? AND product_id=?').get(req.params.id,req.params.productId);
    if(!old) return next(new AppError('Task not found',404));
    const allowed=['name','description','status','confidence','money','audience','reputation','impact','effort','frequency','applications','tech_confidence','tech_impact','product_score','tech_effort','damage','risk_confidence','risk_effort','time_to_trigger','urgency_coeff','actual_effort','completed_at'];
    const updates=Object.fromEntries(allowed.filter(f=>req.body[f]!==undefined).map(f=>[f,req.body[f]]));
    if(!Object.keys(updates).length) return res.json({data:old});

    if (updates.status === 'done' && old.status !== 'done' && !updates.completed_at && !old.completed_at) {
      updates.completed_at = new Date().toISOString();
    }

    const changedBy=req.body.changed_by||'user';
    const riceFields=['confidence','money','audience','reputation','impact','effort','frequency','applications','tech_confidence','tech_impact','tech_effort','damage','risk_confidence','risk_effort','time_to_trigger','urgency_coeff'];
    let hasRiceChange=false;
    riceFields.forEach(f => {
      if(updates[f]!==undefined && String(updates[f])!==String(old[f])) {
        logHistory(db, old.id, changedBy, f, old[f], updates[f]);
        hasRiceChange=true;
      }
    });
    if(updates.name && updates.name!==old.name) logHistory(db,old.id,changedBy,'name',old.name,updates.name);

    if(hasRiceChange) updates.manual_override=1;
    updates.updated_at = new Date().toISOString();

    const cols=Object.keys(updates).map(k=>`${k}=?`).join(', ');
    db.prepare(`UPDATE tasks SET ${cols} WHERE id=?`).run(...Object.values(updates),req.params.id);
    const updated=db.prepare('SELECT * FROM tasks WHERE id=?').get(req.params.id);
    checkApproval(db, updated, req.params.productId);
    res.json({data:db.prepare('SELECT * FROM tasks WHERE id=?').get(req.params.id)});
  }
);

// DELETE (archive) — product_owner and above
router.delete('/:id', requireManage, param('productId').isInt(), param('id').isInt(), ok, (req,res,next) => {
  const db=getDb();
  if(!db.prepare('SELECT id FROM tasks WHERE id=? AND product_id=?').get(req.params.id,req.params.productId)) return next(new AppError('Task not found',404));
  db.prepare("UPDATE tasks SET status='archived', updated_at=? WHERE id=?").run(new Date().toISOString(), req.params.id);
  res.json({data:{archived:true}});
});

// GET task history
router.get('/:id/history', param('productId').isInt(), param('id').isInt(), ok, (req,res,next) => {
  const db=getDb();
  if(!db.prepare('SELECT id FROM tasks WHERE id=? AND product_id=?').get(req.params.id,req.params.productId)) return next(new AppError('Task not found',404));
  res.json({data:db.prepare('SELECT * FROM task_history WHERE task_id=? ORDER BY created_at DESC').all(req.params.id)});
});

export default router;

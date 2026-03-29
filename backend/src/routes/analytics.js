import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { AppError } from '../middleware/errors.js';
import { requireWrite, requireAdmin } from '../middleware/auth.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };
const STATUSES=['backlog','in-progress','done','archived','pending_approval'];

router.get('/analytics', (_req, res) => {
  const db = getDb();
  const products = db.prepare("SELECT COUNT(*) as count FROM products WHERE archived=0").get();
  const taskCounts = db.prepare(`
    SELECT type, COUNT(*) as count FROM tasks t
    JOIN products p ON p.id=t.product_id
    WHERE p.archived=0 AND t.status != 'archived' GROUP BY type
  `).all();
  const byProduct = db.prepare(`
    SELECT p.id, p.name, p.color, p.criticality,
      COUNT(CASE WHEN t.type='product' AND t.status!='archived' THEN 1 END) as cnt_product,
      COUNT(CASE WHEN t.type='tech'    AND t.status!='archived' THEN 1 END) as cnt_tech,
      COUNT(CASE WHEN t.type='risk'    AND t.status!='archived' THEN 1 END) as cnt_risk,
      MAX(CASE WHEN t.type='product' AND t.status!='archived' THEN t.score END) as top_product_score,
      MAX(CASE WHEN t.type='risk'    AND t.status!='archived' THEN t.score END) as top_risk_score
    FROM products p LEFT JOIN tasks t ON t.product_id=p.id
    WHERE p.archived=0 GROUP BY p.id ORDER BY p.sort_order
  `).all();
  const criticalRisks = db.prepare(`
    SELECT t.*, p.name as product_name, p.color as product_color
    FROM tasks t JOIN products p ON p.id=t.product_id
    WHERE p.archived=0 AND t.type='risk' AND t.status!='archived' AND t.score > 3
    ORDER BY t.score DESC LIMIT 10
  `).all();
  const topTasks = db.prepare(`
    SELECT t.*, p.name as product_name, p.color as product_color
    FROM tasks t JOIN products p ON p.id=t.product_id
    WHERE p.archived=0 AND t.type='product' AND t.status='backlog'
    ORDER BY t.score DESC LIMIT 5
  `).all();
  res.json({ data: {
    summary: { product_count: products.count, task_counts: Object.fromEntries(taskCounts.map(r=>[r.type,r.count])) },
    by_product: byProduct, critical_risks: criticalRisks, top_tasks: topTasks
  }});
});

// ── Quarter Adjustments CRUD ────────────────────────────────────────
router.get('/quarter-adjustments', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM quarter_adjustments ORDER BY quarter, label').all();
  res.json({ data: rows });
});

router.post('/quarter-adjustments', requireAdmin, (req, res, next) => {
  const db = getDb();
  const { quarter, label, days_off } = req.body;
  if (!quarter || !label || days_off == null) {
    return next(new AppError('quarter, label, days_off required', 422));
  }
  const r = db.prepare('INSERT OR REPLACE INTO quarter_adjustments (quarter, label, days_off) VALUES (?, ?, ?)').run(quarter, label, +days_off);
  const row = db.prepare('SELECT * FROM quarter_adjustments WHERE id=?').get(r.lastInsertRowid);
  res.status(201).json({ data: row });
});

router.delete('/quarter-adjustments/:id', requireAdmin, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM quarter_adjustments WHERE id=?').run(req.params.id);
  res.json({ data: { deleted: true } });
});

// ── Roadmap ────────────────────────────────────────────────────────
router.get('/roadmap', (req, res) => {
  const db = getDb();
  const capRow = db.prepare("SELECT value FROM settings WHERE key='quarter_capacity'").get();
  const CAPACITY = parseInt(capRow?.value || '60', 10);

  const now = new Date();
  const year = now.getFullYear();
  const currentQ = Math.floor(now.getMonth() / 3);
  const quarters = [];
  for (let i = 0; i < 4; i++) {
    const qi = (currentQ + i) % 4;
    const yr = year + Math.floor((currentQ + i) / 4);
    quarters.push(`Q${qi + 1} ${yr}`);
  }

  const adjustments = db.prepare('SELECT * FROM quarter_adjustments').all();
  const adjByQuarter = {};
  for (const a of adjustments) {
    if (!adjByQuarter[a.quarter]) adjByQuarter[a.quarter] = [];
    adjByQuarter[a.quarter].push(a);
  }

  const tasks = db.prepare(`
    SELECT t.*,
      p.name as product_name, p.color as product_color,
      CASE t.type WHEN 'risk' THEN t.risk_effort WHEN 'tech' THEN t.tech_effort ELSE t.effort END as task_effort
    FROM tasks t LEFT JOIN products p ON p.id=t.product_id
    WHERE (p.archived=0 OR t.product_id IS NULL) AND t.status='backlog'
    ORDER BY
      CASE WHEN t.type='risk' AND t.score > 5 THEN 0 ELSE 1 END,
      t.score DESC
  `).all();

  const plan = quarters.map(q => {
    const qAdj = adjByQuarter[q] || [];
    const totalOff = qAdj.reduce((s, a) => s + a.days_off, 0);
    const netCap = Math.max(0, CAPACITY - totalOff);
    return { quarter: q, tasks: [], load: 0, gross_capacity: CAPACITY, net_capacity: netCap, adjustments: qAdj };
  });

  tasks.forEach(task => {
    const eff = task.task_effort || 5;
    for (const slot of plan) {
      if (slot.load + eff <= slot.net_capacity) { slot.tasks.push(task); slot.load += eff; break; }
    }
  });

  res.json({ data: { quarters: plan, capacity_per_quarter: CAPACITY } });
});

router.get('/analytics/calibration', (_req, res) => {
  const db = getDb();
  const tasks = db.prepare(`
    SELECT t.type, t.effort, t.tech_effort, t.risk_effort, t.actual_effort,
           t.completed_at, p.name as product_name
    FROM tasks t LEFT JOIN products p ON p.id=t.product_id
    WHERE t.status='done' AND t.actual_effort IS NOT NULL AND t.actual_effort > 0
  `).all();

  const byQuarter = {};
  const byProduct = {};
  let totalPlanned = 0, totalActual = 0;

  for (const t of tasks) {
    const planned = t.type === 'tech' ? t.tech_effort : t.type === 'risk' ? t.risk_effort : t.effort;
    if (!planned || planned <= 0) continue;
    const actual = t.actual_effort;
    const ratio = actual / planned;

    totalPlanned += planned;
    totalActual += actual;

    let quarter = 'Unknown';
    if (t.completed_at) {
      const d = new Date(t.completed_at);
      if (!isNaN(d.getTime())) {
        const q = Math.floor(d.getMonth() / 3) + 1;
        quarter = `Q${q} ${d.getFullYear()}`;
      }
    }

    if (!byQuarter[quarter]) byQuarter[quarter] = { planned: 0, actual: 0, count: 0 };
    byQuarter[quarter].planned += planned;
    byQuarter[quarter].actual += actual;
    byQuarter[quarter].count += 1;

    const pn = t.product_name || 'Без продукта';
    if (!byProduct[pn]) byProduct[pn] = { planned: 0, actual: 0, count: 0 };
    byProduct[pn].planned += planned;
    byProduct[pn].actual += actual;
    byProduct[pn].count += 1;
  }

  const quarterStats = Object.entries(byQuarter)
    .map(([quarter, s]) => ({ quarter, ...s, ratio: +(s.actual / s.planned).toFixed(2) }))
    .sort((a, b) => a.quarter.localeCompare(b.quarter));

  const productStats = Object.entries(byProduct)
    .map(([product, s]) => ({ product, ...s, ratio: +(s.actual / s.planned).toFixed(2) }));

  const avgRatio = totalPlanned > 0 ? +(totalActual / totalPlanned).toFixed(2) : null;

  res.json({
    data: {
      overall: { planned: totalPlanned, actual: totalActual, ratio: avgRatio, task_count: tasks.length },
      by_quarter: quarterStats,
      by_product: productStats,
    }
  });
});

router.get('/roadmap/justification', (_req, res) => {
  const db = getDb();
  const capRow = db.prepare("SELECT value FROM settings WHERE key='quarter_capacity'").get();
  const CAPACITY = parseInt(capRow?.value || '60', 10);

  const now = new Date();
  const year = now.getFullYear();
  const currentQ = Math.floor(now.getMonth() / 3);
  const quarters = [];
  for (let i = 0; i < 4; i++) {
    const qi = (currentQ + i) % 4;
    const yr = year + Math.floor((currentQ + i) / 4);
    quarters.push(`Q${qi + 1} ${yr}`);
  }

  const adjustments = db.prepare('SELECT * FROM quarter_adjustments').all();
  const adjByQuarter = {};
  for (const a of adjustments) {
    if (!adjByQuarter[a.quarter]) adjByQuarter[a.quarter] = [];
    adjByQuarter[a.quarter].push(a);
  }

  const tasks = db.prepare(`
    SELECT t.*,
      p.name as product_name, p.color as product_color,
      CASE t.type WHEN 'risk' THEN t.risk_effort WHEN 'tech' THEN t.tech_effort ELSE t.effort END as task_effort
    FROM tasks t LEFT JOIN products p ON p.id=t.product_id
    WHERE (p.archived=0 OR t.product_id IS NULL) AND t.status='backlog'
    ORDER BY
      CASE WHEN t.type='risk' AND t.score > 5 THEN 0 ELSE 1 END,
      t.score DESC
  `).all();

  const links = db.prepare(
    "SELECT source_task_id, target_task_id, link_type FROM task_links WHERE link_type IN ('blocks','is_blocked_by')"
  ).all();
  const blocksMap = {};
  for (const l of links) {
    if (l.link_type === 'blocks') {
      if (!blocksMap[l.source_task_id]) blocksMap[l.source_task_id] = [];
      blocksMap[l.source_task_id].push(l.target_task_id);
    }
  }
  const taskById = {};
  for (const t of tasks) taskById[t.id] = t;

  const damageLabels = { 1: 'низкий', 2: 'средний', 3: 'высокий', 10: 'критический' };
  const riskConfLabels = { 0.5: 'маловероятно', 1: 'вероятно', 3: 'почти наверняка' };

  function buildJustification(t) {
    const blockedTasks = (blocksMap[t.id] || []).map(id => taskById[id]).filter(Boolean);
    let text = '';
    if (t.type === 'product') {
      text = `Принесёт +${t.money}М руб/мес при охвате ${t.audience}K MAU, трудозатраты ${t.effort} чел-дней (уверенность ${t.confidence}%)`;
    } else if (t.type === 'tech') {
      text = `Ускорит ${t.applications} сервисов, частота изменений ${t.frequency} PR/полгода, трудозатраты ${t.tech_effort} чел-дней`;
    } else if (t.type === 'risk') {
      const dLabel = damageLabels[t.damage] || t.damage;
      const cLabel = riskConfLabels[t.risk_confidence] || t.risk_confidence;
      text = `Урон: ${dLabel}, вероятность: ${cLabel}, сработает через ~${t.time_to_trigger} мес, устранение ${t.risk_effort} чел-дней`;
      if (t.score > 5) text += ' [КРИТИЧЕСКИЙ — вне очереди]';
    }
    if (blockedTasks.length > 0) {
      const names = blockedTasks.map(bt => bt.name).join(', ');
      text += `. Разблокирует: ${names}`;
    }
    return text;
  }

  const plan = quarters.map(q => {
    const qAdj = adjByQuarter[q] || [];
    const totalOff = qAdj.reduce((s, a) => s + a.days_off, 0);
    const netCap = Math.max(0, CAPACITY - totalOff);
    return { quarter: q, tasks: [], load: 0, net_capacity: netCap };
  });

  const assignedIds = new Set();
  tasks.forEach(task => {
    const eff = task.task_effort || 5;
    for (const slot of plan) {
      if (slot.load + eff <= slot.net_capacity) {
        slot.tasks.push({
          id: task.id,
          name: task.name,
          type: task.type,
          score: task.score,
          effort: eff,
          product_name: task.product_name,
          jira_key: task.jira_key,
          justification: buildJustification(task),
          reason: 'included',
        });
        slot.load += eff;
        assignedIds.add(task.id);
        break;
      }
    }
  });

  const deferred = tasks
    .filter(t => !assignedIds.has(t.id))
    .slice(0, 5)
    .map(t => ({
      id: t.id,
      name: t.name,
      type: t.type,
      score: t.score,
      effort: t.task_effort || 5,
      product_name: t.product_name,
      jira_key: t.jira_key,
      justification: buildJustification(t),
      reason: (t.score || 0) < 1 ? 'Низкий RICE Score' : 'Не хватило ёмкости',
    }));

  res.json({ data: { quarters: plan, deferred } });
});

router.get('/unified', (_req, res) => {
  const db = getDb();
  const tasks = db.prepare(`
    SELECT t.*, p.name as product_name, p.color as product_color
    FROM tasks t LEFT JOIN products p ON p.id=t.product_id
    WHERE (p.archived=0 OR t.product_id IS NULL) AND t.status='backlog'
  `).all();

  // Build blocker graph from task_links
  const links = db.prepare(
    "SELECT source_task_id, target_task_id, link_type FROM task_links WHERE link_type IN ('blocks','is_blocked_by','relates_to')"
  ).all();

  const blocksMap = {};    // task_id -> [ids of tasks it blocks]
  const blockedByMap = {}; // task_id -> [ids of tasks blocking it]
  const relatesMap = {};   // task_id -> [ids of related tasks]
  for (const l of links) {
    if (l.link_type === 'blocks') {
      if (!blocksMap[l.source_task_id]) blocksMap[l.source_task_id] = [];
      blocksMap[l.source_task_id].push(l.target_task_id);
    } else if (l.link_type === 'is_blocked_by') {
      if (!blockedByMap[l.source_task_id]) blockedByMap[l.source_task_id] = [];
      blockedByMap[l.source_task_id].push(l.target_task_id);
    } else {
      if (!relatesMap[l.source_task_id]) relatesMap[l.source_task_id] = [];
      relatesMap[l.source_task_id].push(l.target_task_id);
    }
  }

  // Compute base score: use jira_rice_score when manual_override=0 and score=0
  function baseScore(t) {
    if (t.manual_override && t.score) return t.score;
    if (t.jira_rice_score != null && (!t.score || t.score === 0)) return t.jira_rice_score;
    return t.score || 0;
  }

  const taskById = {};
  for (const t of tasks) { taskById[t.id] = t; }

  // Compute effective score with blocker inheritance
  for (const t of tasks) {
    const own = baseScore(t);
    let boost = 0;
    const blocked = blocksMap[t.id];
    if (blocked) {
      for (const bid of blocked) {
        const bt = taskById[bid];
        if (!bt) continue;
        const bs = baseScore(bt);
        if (bs > own) boost += bs;
      }
    }
    t.effective_score = own + boost;
    t.base_score = own;
    t.blocker_boost = boost;
    t.blocks = blocksMap[t.id] || [];
    t.blocked_by = blockedByMap[t.id] || [];
    t.relates_to = relatesMap[t.id] || [];
  }

  // Sort each type by effective_score DESC, then interleave 5:2:1
  const byType = { product: [], tech: [], risk: [] };
  tasks.forEach(t => byType[t.type]?.push(t));
  for (const key of Object.keys(byType)) {
    byType[key].sort((a, b) => b.effective_score - a.effective_score);
  }

  const merged = [];
  let pi=0, ti=0, ri=0;
  while (pi<byType.product.length||ti<byType.tech.length||ri<byType.risk.length) {
    for (let k=0;k<5&&pi<byType.product.length;k++,pi++) merged.push(byType.product[pi]);
    for (let k=0;k<2&&ti<byType.tech.length;k++,ti++) merged.push(byType.tech[ti]);
    if (ri<byType.risk.length) merged.push(byType.risk[ri++]);
  }
  res.json({ data: merged });
});

// PATCH /api/tasks/:id — update any task by ID (for unified queue editing)
router.patch('/tasks/:id', requireWrite,
  param('id').isInt(),
  body('name').optional().trim().notEmpty().isLength({max:200}),
  body('description').optional().isString(),
  body('status').optional().isIn(STATUSES),
  body('product_id').optional().isInt(),
  body('confidence').optional().isFloat({min:0,max:100}),
  body('money').optional().isFloat({min:0}),
  body('audience').optional().isFloat({min:0}),
  body('reputation').optional().isIn([0.5,1,1.5,2]),
  body('impact').optional().isIn([0.25,1,2,3]),
  body('effort').optional().isFloat({min:0.1}),
  body('frequency').optional().isFloat({min:0}),
  body('applications').optional().isFloat({min:0}),
  body('tech_confidence').optional().isIn([1,2,3]),
  body('tech_impact').optional().isIn([1,2,3]),
  body('product_score').optional().isFloat({min:0}),
  body('tech_effort').optional().isFloat({min:0.1}),
  body('damage').optional().isIn([1,2,3,10]),
  body('risk_confidence').optional().isIn([0.5,1,3]),
  body('risk_effort').optional().isFloat({min:0.1}),
  body('time_to_trigger').optional().isFloat({min:0.1}),
  body('urgency_coeff').optional().isFloat({min:0.1,max:5}),
  body('actual_effort').optional().isFloat({min:0}),
  ok,
  (req, res, next) => {
  const db = getDb();
  const old = db.prepare('SELECT * FROM tasks WHERE id=?').get(req.params.id);
  if (!old) return next(new AppError('Task not found', 404));

  const allowed = [
    'name','description','status','type','product_id',
    'confidence','money','audience','reputation','impact','effort',
    'frequency','applications','tech_confidence','tech_impact','product_score','tech_effort',
    'damage','risk_confidence','risk_effort','time_to_trigger','urgency_coeff',
    'actual_effort','completed_at',
  ];
  const updates = Object.fromEntries(allowed.filter(f => req.body[f] !== undefined).map(f => [f, req.body[f]]));
  if (!Object.keys(updates).length) return res.json({ data: old });

  if (updates.status === 'done' && old.status !== 'done' && !updates.completed_at && !old.completed_at) {
    updates.completed_at = new Date().toISOString();
  }

  const riceFields = [
    'confidence','money','audience','reputation','impact','effort',
    'frequency','applications','tech_confidence','tech_impact','tech_effort',
    'damage','risk_confidence','risk_effort','time_to_trigger','urgency_coeff',
  ];
  let hasRiceChange = false;
  const changedBy = req.body.changed_by || 'user';
  riceFields.forEach(f => {
    if (updates[f] !== undefined && String(updates[f]) !== String(old[f])) {
      db.prepare('INSERT INTO task_history (task_id,changed_by,field,value_from,value_to) VALUES (?,?,?,?,?)')
        .run(old.id, changedBy, f, String(old[f] ?? ''), String(updates[f] ?? ''));
      hasRiceChange = true;
    }
  });
  if (updates.name && updates.name !== old.name) {
    db.prepare('INSERT INTO task_history (task_id,changed_by,field,value_from,value_to) VALUES (?,?,?,?,?)')
      .run(old.id, changedBy, 'name', old.name, updates.name);
  }

  if (hasRiceChange) updates.manual_override = 1;
  updates.updated_at = new Date().toISOString();

  const cols = Object.keys(updates).map(k => `${k}=?`).join(', ');
  db.prepare(`UPDATE tasks SET ${cols} WHERE id=?`).run(...Object.values(updates), req.params.id);
  const updated = db.prepare('SELECT * FROM tasks WHERE id=?').get(req.params.id);
  res.json({ data: updated });
});

// GET /api/tasks/:id — get any task by ID
router.get('/tasks/:id', (req, res, next) => {
  const db = getDb();
  const t = db.prepare('SELECT t.*, p.name as product_name, p.color as product_color FROM tasks t LEFT JOIN products p ON p.id=t.product_id WHERE t.id=?').get(req.params.id);
  if (!t) return next(new AppError('Task not found', 404));
  const history = db.prepare('SELECT * FROM task_history WHERE task_id=? ORDER BY created_at DESC LIMIT 50').all(t.id);
  res.json({ data: { ...t, history } });
});

export default router;

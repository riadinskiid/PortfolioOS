import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { getDb } from '../db/database.js';
import { requireAdmin, ADMIN_ROLES } from '../middleware/auth.js';

const router = Router();
const ok = (req,res,next) => { const e=validationResult(req); if(!e.isEmpty()) return res.status(422).json({error:{message:'Validation failed',details:e.array()}}); next(); };

const SECRET_KEYS = new Set(['jira_token', 'coderadar_token']);

router.get('/', (req,res) => {
  const rows=getDb().prepare('SELECT key,value FROM settings').all();
  const isAdmin = ADMIN_ROLES.includes(req.user?.role);
  const data = Object.fromEntries(rows.map(r => {
    if (!isAdmin && SECRET_KEYS.has(r.key) && r.value) return [r.key, '••••••••'];
    return [r.key, r.value];
  }));
  res.json({data});
});

router.patch('/', requireAdmin,
  body('quarter_capacity').optional().isInt({min:1,max:500}),
  body('rice_high_threshold').optional().isFloat({min:0}),
  body('current_role').optional().isIn(['portfolio_owner','product_owner','task_creator','viewer']),
  body('coderadar_url').optional().isString(),
  body('coderadar_token').optional().isString(),
  body('jira_url').optional().isString(),
  body('jira_email').optional().isString(),
  body('jira_token').optional().isString(),
  body('jira_auth_type').optional().isIn(['basic','pat']),
  body('jira_project_key').optional().isString(),
  body('jira_field_lat').optional().isString(),
  body('jira_field_rice').optional().isString(),
  body('jira_type_mapping').optional().isString(),
  ok,
  (req,res) => {
    const db=getDb();
    const allowed=[
      'quarter_capacity','rice_high_threshold','current_role',
      'coderadar_url','coderadar_token',
      'jira_url','jira_email','jira_token','jira_auth_type',
      'jira_project_key','jira_field_lat','jira_field_rice','jira_type_mapping',
    ];
    allowed.forEach(key => {
      if(req.body[key]!==undefined) db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(key,String(req.body[key]));
    });
    const rows=db.prepare('SELECT key,value FROM settings').all();
    res.json({data:Object.fromEntries(rows.map(r=>[r.key,r.value]))});
  }
);

export default router;

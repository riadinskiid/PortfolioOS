import { Router } from 'express';
import { getDb } from '../db/database.js';
import { requireAdmin } from '../middleware/auth.js';
import { testConnection, fetchIssues, pushRiceScore } from '../services/jira.js';

const router = Router();

function getJiraConfig(db) {
  const rows = db.prepare("SELECT key, value FROM settings WHERE key LIKE 'jira_%'").all();
  const cfg = Object.fromEntries(rows.map(r => [r.key.replace('jira_', ''), r.value]));
  return cfg;
}

function buildConfig(cfg) {
  return { url: cfg.url, email: cfg.email, token: cfg.token, auth_type: cfg.auth_type || 'basic' };
}

// POST /api/jira/test — verify connection
router.post('/test', requireAdmin, async (req, res) => {
  try {
    const db = getDb();
    const cfg = getJiraConfig(db);
    if (!cfg.url || !cfg.token) {
      return res.status(400).json({ error: { message: 'JIRA URL и Token должны быть настроены' } });
    }
    const result = await testConnection(buildConfig(cfg));
    res.json({ data: result });
  } catch (e) {
    res.status(502).json({ error: { message: `Ошибка подключения к JIRA: ${e.message}` } });
  }
});

// POST /api/jira/import — import issues from JIRA project
router.post('/import', requireAdmin, async (req, res) => {
  try {
    const db = getDb();
    const cfg = getJiraConfig(db);
    if (!cfg.url || !cfg.token) {
      return res.status(400).json({ error: { message: 'JIRA URL и Token должны быть настроены' } });
    }
    const projectKey = cfg.project_key;
    if (!projectKey) {
      return res.status(400).json({ error: { message: 'JIRA Project Key не настроен' } });
    }

    const fieldIds = { lat: cfg.field_lat || null, rice: cfg.field_rice || null };
    let typeMapping = {};
    try { typeMapping = JSON.parse(cfg.type_mapping || '{}'); } catch { /* empty */ }

    const issues = await fetchIssues(buildConfig(cfg), projectKey, fieldIds);

    const products = db.prepare("SELECT id, name FROM products WHERE archived=0").all();
    const productByName = {};
    for (const p of products) {
      productByName[p.name.toLowerCase()] = p.id;
    }

    const stats = { created: 0, updated: 0, skipped: 0, errors: [] };
    const keyToTaskId = {};

    // First pass: load existing JIRA tasks for mapping
    const existingJira = db.prepare("SELECT id, jira_key FROM tasks WHERE jira_key IS NOT NULL").all();
    for (const row of existingJira) {
      keyToTaskId[row.jira_key] = row.id;
    }

    const insertStmt = db.prepare(`INSERT INTO tasks
      (product_id, type, name, description, status, quarter,
       jira_key, jira_issue_type, jira_fix_version, jira_lat, jira_rice_score, jira_url, jira_project_key)
      VALUES (?, ?, ?, ?, 'backlog', ?, ?, ?, ?, ?, ?, ?, ?)`);

    const updateStmt = db.prepare(`UPDATE tasks SET
      product_id=?, type=?, name=?, description=?, quarter=?,
      jira_issue_type=?, jira_fix_version=?, jira_lat=?, jira_rice_score=?, jira_url=?, jira_project_key=?,
      updated_at=?
      WHERE jira_key=? AND manual_override=0`);

    for (const issue of issues) {
      try {
        const portfolioType = typeMapping[issue.issueType] || 'product';
        const component = issue.components[0];
        let productId = null;
        if (component) {
          productId = productByName[component.toLowerCase()] || null;
        }
        const quarter = issue.fixVersion || null;

        if (keyToTaskId[issue.key]) {
          updateStmt.run(
            productId, portfolioType, issue.summary, issue.description, quarter,
            issue.issueType, issue.fixVersion, issue.lat, issue.riceScore, issue.url, issue.projectKey,
            new Date().toISOString(), issue.key
          );
          stats.updated++;
        } else {
          const r = insertStmt.run(
            productId, portfolioType, issue.summary, issue.description, quarter,
            issue.key, issue.issueType, issue.fixVersion, issue.lat, issue.riceScore, issue.url, issue.projectKey
          );
          keyToTaskId[issue.key] = Number(r.lastInsertRowid);
          stats.created++;
        }
      } catch (e) {
        stats.errors.push(`${issue.key}: ${e.message}`);
        stats.skipped++;
      }
    }

    // Second pass: create task links
    const linkInsertStmt = db.prepare(`INSERT OR IGNORE INTO task_links
      (source_task_id, target_task_id, link_type, jira_link_id)
      VALUES (?, ?, ?, ?)`);

    let linksCreated = 0;
    for (const issue of issues) {
      const sourceId = keyToTaskId[issue.key];
      if (!sourceId) continue;
      for (const link of issue.links) {
        const targetId = keyToTaskId[link.key];
        if (!targetId) continue;
        try {
          linkInsertStmt.run(sourceId, targetId, link.type, `${issue.key}-${link.key}`);
          linksCreated++;
        } catch { /* duplicate or other constraint */ }
      }
    }

    res.json({
      data: {
        ...stats,
        links_created: linksCreated,
        total_issues: issues.length,
      }
    });
  } catch (e) {
    res.status(502).json({ error: { message: `Ошибка импорта из JIRA: ${e.message}` } });
  }
});

// POST /api/jira/export-scores — push RICE scores back to JIRA
router.post('/export-scores', requireAdmin, async (req, res) => {
  try {
    const db = getDb();
    const cfg = getJiraConfig(db);
    if (!cfg.url || !cfg.token) {
      return res.status(400).json({ error: { message: 'JIRA URL и Token должны быть настроены' } });
    }
    const riceFieldId = cfg.field_rice;
    if (!riceFieldId) {
      return res.status(400).json({ error: { message: 'ID поля RICE Score в JIRA не настроен' } });
    }

    const tasks = db.prepare(`
      SELECT t.id, t.jira_key, t.score, t.jira_rice_score, t.manual_override
      FROM tasks t WHERE t.jira_key IS NOT NULL AND t.status != 'archived'
    `).all();

    // Compute effective scores with blocker boost (same as unified queue)
    const links = db.prepare("SELECT source_task_id, target_task_id, link_type FROM task_links WHERE link_type='blocks'").all();
    const blocksMap = {};
    for (const l of links) {
      if (!blocksMap[l.source_task_id]) blocksMap[l.source_task_id] = [];
      blocksMap[l.source_task_id].push(l.target_task_id);
    }
    const taskScoreMap = {};
    for (const t of tasks) {
      taskScoreMap[t.id] = t.manual_override ? (t.score || 0) : (t.jira_rice_score ?? t.score ?? 0);
    }

    const stats = { updated: 0, failed: 0, skipped: 0 };
    for (const task of tasks) {
      let effectiveScore = taskScoreMap[task.id] || 0;
      const blocked = blocksMap[task.id];
      if (blocked) {
        for (const bid of blocked) {
          const bs = taskScoreMap[bid] || 0;
          if (bs > (taskScoreMap[task.id] || 0)) effectiveScore += bs;
        }
      }
      if (effectiveScore === 0) { stats.skipped++; continue; }
      try {
        await pushRiceScore(buildConfig(cfg), task.jira_key, effectiveScore, riceFieldId);
        stats.updated++;
      } catch (e) {
        stats.failed++;
      }
    }
    res.json({ data: stats });
  } catch (e) {
    res.status(502).json({ error: { message: `Ошибка экспорта в JIRA: ${e.message}` } });
  }
});

export default router;

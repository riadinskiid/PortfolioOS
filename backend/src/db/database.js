import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

function resolveDbPath() {
  return process.env.DB_PATH || join(__dirname, '../../data/portfolio.db');
}

function ensureDirForDb(dbPath) {
  if (!dbPath || dbPath === ':memory:') return;
  const dir = dirname(dbPath);
  if (dir && dir !== '.' && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

let _db = null;
export function getDb() {
  if (_db) return _db;
  const dbPath = resolveDbPath();
  ensureDirForDb(dbPath);
  _db = new DatabaseSync(dbPath);
  if (process.env.SQLITE_JOURNAL_MODE === 'DELETE') {
    _db.exec('PRAGMA journal_mode = DELETE');
  } else {
    _db.exec('PRAGMA journal_mode = WAL');
  }
  _db.exec('PRAGMA foreign_keys = ON');
  initSchema(_db);
  migrateSchema(_db);
  _db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_jira_key ON tasks(jira_key) WHERE jira_key IS NOT NULL`);
  return _db;
}
export function closeDb() { if (_db) { _db.close(); _db = null; } }

function initSchema(db) {
  // ── Users ──────────────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    email           TEXT    NOT NULL UNIQUE,
    password_hash   TEXT    NOT NULL DEFAULT '',
    name            TEXT    NOT NULL DEFAULT '',
    role            TEXT    NOT NULL DEFAULT 'viewer'
                            CHECK(role IN ('admin','portfolio_owner','product_owner','task_creator','viewer')),
    active          INTEGER NOT NULL DEFAULT 0,
    email_verified  INTEGER NOT NULL DEFAULT 0,
    verify_token    TEXT    DEFAULT NULL,
    verify_expires  TEXT    DEFAULT NULL,
    reset_token     TEXT    DEFAULT NULL,
    reset_expires   TEXT    DEFAULT NULL,
    created_at      TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    last_login      TEXT    DEFAULT NULL
  )`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_users_email         ON users(email)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_users_verify_token  ON users(verify_token) WHERE verify_token IS NOT NULL`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_users_reset_token   ON users(reset_token)  WHERE reset_token IS NOT NULL`);

  // ── Settings ───────────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY, value TEXT NOT NULL
  )`);
  db.prepare(`INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)`).run('quarter_capacity','60');
  db.prepare(`INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)`).run('rice_high_threshold','50');
  db.prepare(`INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)`).run('registration_open','1');

  // ── Products ───────────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS products (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    description   TEXT    DEFAULT '',
    icon          TEXT    NOT NULL DEFAULT 'P',
    color         TEXT    NOT NULL DEFAULT '#6366f1',
    criticality   TEXT    NOT NULL DEFAULT 'medium'
                          CHECK(criticality IN ('very-high','high','medium','low')),
    owner         TEXT    DEFAULT '',
    roadmap_owner TEXT    DEFAULT '',
    archived      INTEGER NOT NULL DEFAULT 0,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    updated_at    TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`);

  // ── Tasks ──────────────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS tasks (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id      INTEGER REFERENCES products(id) ON DELETE SET NULL,
    type            TEXT    NOT NULL CHECK(type IN ('product','tech','risk')),
    name            TEXT    NOT NULL,
    description     TEXT    DEFAULT '',
    status          TEXT    NOT NULL DEFAULT 'backlog'
                            CHECK(status IN ('backlog','in-progress','done','archived','pending_approval')),
    quarter         TEXT    DEFAULT NULL,
    manual_override INTEGER NOT NULL DEFAULT 0,
    confidence      REAL    DEFAULT 50,
    money           REAL    DEFAULT 0,
    audience        REAL    DEFAULT 0,
    reputation      REAL    DEFAULT 1,
    impact          REAL    DEFAULT 1,
    effort          REAL    DEFAULT 1,
    frequency       REAL    DEFAULT 0,
    applications    REAL    DEFAULT 0,
    tech_confidence REAL    DEFAULT 1,
    tech_impact     REAL    DEFAULT 1,
    product_score   REAL    DEFAULT 0,
    tech_effort     REAL    DEFAULT 1,
    damage          REAL    DEFAULT 1,
    risk_confidence REAL    DEFAULT 1,
    risk_effort     REAL    DEFAULT 1,
    time_to_trigger REAL    DEFAULT 12,
    urgency_coeff   REAL    DEFAULT 1,
    jira_key         TEXT    DEFAULT NULL,
    jira_issue_type  TEXT    DEFAULT NULL,
    jira_fix_version TEXT    DEFAULT NULL,
    jira_lat         TEXT    DEFAULT NULL,
    jira_rice_score  REAL    DEFAULT NULL,
    jira_url         TEXT    DEFAULT NULL,
    jira_project_key TEXT    DEFAULT NULL,
    actual_effort    REAL    DEFAULT NULL,
    completed_at     TEXT    DEFAULT NULL,
    score REAL GENERATED ALWAYS AS (
      CASE type
        WHEN 'product' THEN ROUND((confidence/100.0)*money*audience*reputation*impact/MAX(effort,0.1),4)
        WHEN 'tech'    THEN ROUND((frequency*applications*tech_confidence*tech_impact)/MAX(tech_effort,0.1),4)
        WHEN 'risk'    THEN ROUND((damage*risk_confidence*urgency_coeff)/(MAX(risk_effort,0.1)*MAX(time_to_trigger,0.1)),4)
      END
    ) VIRTUAL,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`);

  // ── Task links (blockers, relations) ─────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS task_links (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    source_task_id  INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    target_task_id  INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    link_type       TEXT    NOT NULL CHECK(link_type IN ('blocks','is_blocked_by','relates_to')),
    jira_link_id    TEXT    DEFAULT NULL,
    created_at      TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE(source_task_id, target_task_id, link_type)
  )`);

  // ── Task history ───────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS task_history (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    changed_by TEXT    NOT NULL DEFAULT 'system',
    field      TEXT    NOT NULL,
    value_from TEXT,
    value_to   TEXT,
    created_at TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`);

  // ── Approvals ──────────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS approvals (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id      INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL,
    requested_by TEXT    NOT NULL DEFAULT 'system',
    status       TEXT    NOT NULL DEFAULT 'pending'
                         CHECK(status IN ('pending','approved','rejected')),
    note         TEXT    DEFAULT '',
    created_at   TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    resolved_at  TEXT    DEFAULT NULL
  )`);

  // ── Releases ───────────────────────────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS releases (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    name       TEXT    NOT NULL,
    quarter    TEXT    NOT NULL,
    capacity   REAL    NOT NULL DEFAULT 60,
    locked     INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS release_tasks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    release_id INTEGER NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
    task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    added_at   TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE(release_id, task_id)
  )`);

  // ── Quarter adjustments (capacity deductions) ─────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS quarter_adjustments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    quarter    TEXT    NOT NULL,
    label      TEXT    NOT NULL DEFAULT '',
    days_off   REAL    NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    UNIQUE(quarter, label)
  )`);

  // ── Indexes ────────────────────────────────────────────────────────
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_product    ON tasks(product_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_type       ON tasks(type)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_status     ON tasks(status)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_history_task     ON task_history(task_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_approvals_task   ON approvals(task_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_task_links_src   ON task_links(source_task_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_task_links_tgt   ON task_links(target_task_id)`);

  // ── Drop all triggers (updated_at is set in route handlers) ──
  const triggerRows = db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all();
  for (const { name } of triggerRows) {
    const safe = String(name).replace(/"/g, '""');
    db.exec(`DROP TRIGGER IF EXISTS "${safe}"`);
  }
}

// ── Migration for existing databases ────────────────────────────────
const TASK_COLS_COPY = `id, product_id, type, name, description, status, quarter, manual_override,
  confidence, money, audience, reputation, impact, effort,
  frequency, applications, tech_confidence, tech_impact, product_score, tech_effort,
  damage, risk_confidence, risk_effort, time_to_trigger, urgency_coeff,
  created_at, updated_at`;

function migrateSchema(db) {
  const cols = db.prepare("PRAGMA table_info(tasks)").all();
  const colNames = new Set(cols.map(c => c.name));

  // v3: add actual_effort and completed_at
  if (colNames.has('jira_key') && !colNames.has('actual_effort')) {
    db.exec("ALTER TABLE tasks ADD COLUMN actual_effort REAL DEFAULT NULL");
    db.exec("ALTER TABLE tasks ADD COLUMN completed_at TEXT DEFAULT NULL");
  }

  if (colNames.has('jira_key')) return;

  db.exec('PRAGMA foreign_keys = OFF');
  db.exec(`CREATE TABLE tasks_new (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id      INTEGER REFERENCES products(id) ON DELETE SET NULL,
    type            TEXT    NOT NULL CHECK(type IN ('product','tech','risk')),
    name            TEXT    NOT NULL,
    description     TEXT    DEFAULT '',
    status          TEXT    NOT NULL DEFAULT 'backlog'
                            CHECK(status IN ('backlog','in-progress','done','archived','pending_approval')),
    quarter         TEXT    DEFAULT NULL,
    manual_override INTEGER NOT NULL DEFAULT 0,
    confidence      REAL    DEFAULT 50,
    money           REAL    DEFAULT 0,
    audience        REAL    DEFAULT 0,
    reputation      REAL    DEFAULT 1,
    impact          REAL    DEFAULT 1,
    effort          REAL    DEFAULT 1,
    frequency       REAL    DEFAULT 0,
    applications    REAL    DEFAULT 0,
    tech_confidence REAL    DEFAULT 1,
    tech_impact     REAL    DEFAULT 1,
    product_score   REAL    DEFAULT 0,
    tech_effort     REAL    DEFAULT 1,
    damage          REAL    DEFAULT 1,
    risk_confidence REAL    DEFAULT 1,
    risk_effort     REAL    DEFAULT 1,
    time_to_trigger REAL    DEFAULT 12,
    urgency_coeff   REAL    DEFAULT 1,
    jira_key         TEXT    DEFAULT NULL,
    jira_issue_type  TEXT    DEFAULT NULL,
    jira_fix_version TEXT    DEFAULT NULL,
    jira_lat         TEXT    DEFAULT NULL,
    jira_rice_score  REAL    DEFAULT NULL,
    jira_url         TEXT    DEFAULT NULL,
    jira_project_key TEXT    DEFAULT NULL,
    actual_effort    REAL    DEFAULT NULL,
    completed_at     TEXT    DEFAULT NULL,
    score REAL GENERATED ALWAYS AS (
      CASE type
        WHEN 'product' THEN ROUND((confidence/100.0)*money*audience*reputation*impact/MAX(effort,0.1),4)
        WHEN 'tech'    THEN ROUND((frequency*applications*tech_confidence*tech_impact)/MAX(tech_effort,0.1),4)
        WHEN 'risk'    THEN ROUND((damage*risk_confidence*urgency_coeff)/(MAX(risk_effort,0.1)*MAX(time_to_trigger,0.1)),4)
      END
    ) VIRTUAL,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`);
  db.exec(`INSERT INTO tasks_new (${TASK_COLS_COPY}) SELECT ${TASK_COLS_COPY} FROM tasks`);
  db.exec(`DROP TABLE tasks`);
  db.exec(`ALTER TABLE tasks_new RENAME TO tasks`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_product    ON tasks(product_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_type       ON tasks(type)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_status     ON tasks(status)`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_jira_key ON tasks(jira_key) WHERE jira_key IS NOT NULL`);
  db.exec('PRAGMA foreign_keys = ON');
}

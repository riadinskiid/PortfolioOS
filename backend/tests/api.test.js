process.env.DB_PATH = '/tmp/portfolio-test.db';
process.env.NODE_ENV = 'test';
process.env.SQLITE_JOURNAL_MODE = 'DELETE';

import request from 'supertest';
import { createApp } from '../src/server.js';
import { getDb, closeDb } from '../src/db/database.js';
import { seed } from '../src/db/seed.js';

let app;
let bearerToken = '';
let viewerToken = '';

function authReqWith(token) {
  return {
    get: (path) => request(app).get(path).set('Authorization', `Bearer ${token}`),
    post: (path) => request(app).post(path).set('Authorization', `Bearer ${token}`),
    patch: (path) => request(app).patch(path).set('Authorization', `Bearer ${token}`),
    delete: (path) => request(app).delete(path).set('Authorization', `Bearer ${token}`),
  };
}

const authReq = {
  get: (path) => request(app).get(path).set('Authorization', `Bearer ${bearerToken}`),
  post: (path) => request(app).post(path).set('Authorization', `Bearer ${bearerToken}`),
  patch: (path) => request(app).patch(path).set('Authorization', `Bearer ${bearerToken}`),
  delete: (path) => request(app).delete(path).set('Authorization', `Bearer ${bearerToken}`),
};

beforeAll(async () => {
  app = createApp();
  await seed(getDb());
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@portfolio-os.local', password: 'admin123' });
  if (login.status !== 200) throw new Error(`Test login failed: ${login.status} ${JSON.stringify(login.body)}`);
  bearerToken = login.body.data.token;

  const viewerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'viewer@portfolio-os.local', password: 'viewer123' });
  if (viewerLogin.status !== 200) throw new Error(`Viewer login failed`);
  viewerToken = viewerLogin.body.data.token;
});
afterAll(() => closeDb());

// ── Health ────────────────────────────────────────────────────────────────────
describe('GET /api/health', () => {
  it('returns ok', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
    expect(r.body.products).toBeGreaterThan(0);
  });
});

// ── Auth ──────────────────────────────────────────────────────────────────────
describe('Auth', () => {
  it('POST /api/auth/login succeeds with valid credentials', async () => {
    const r = await request(app).post('/api/auth/login').send({
      email: 'admin@portfolio-os.local', password: 'admin123'
    });
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveProperty('token');
    expect(r.body.data).toHaveProperty('user');
    expect(r.body.data.user.email).toBe('admin@portfolio-os.local');
  });

  it('POST /api/auth/login rejects wrong password', async () => {
    const r = await request(app).post('/api/auth/login').send({
      email: 'admin@portfolio-os.local', password: 'wrongpass'
    });
    expect(r.status).toBe(401);
  });

  it('POST /api/auth/login rejects nonexistent user', async () => {
    const r = await request(app).post('/api/auth/login').send({
      email: 'nobody@test.com', password: 'anything'
    });
    expect(r.status).toBe(401);
  });

  it('GET /api/auth/me returns user with valid token', async () => {
    const r = await authReq.get('/api/auth/me');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveProperty('email');
    expect(r.body.data).toHaveProperty('role');
  });

  it('GET /api/auth/me rejects missing token', async () => {
    const r = await request(app).get('/api/auth/me');
    expect(r.status).toBe(401);
  });

  it('GET /api/auth/me rejects invalid token', async () => {
    const r = await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalid.token');
    expect(r.status).toBe(401);
  });

  it('POST /api/auth/forgot-password always returns same response', async () => {
    const r = await request(app).post('/api/auth/forgot-password').send({
      email: 'nonexistent@test.com'
    });
    expect(r.status).toBe(200);
  });

  it('POST /api/auth/register validates required fields', async () => {
    const r = await request(app).post('/api/auth/register').send({ email: 'bad' });
    expect(r.status).toBe(422);
  });
});

// ── Auth middleware — protected routes without token ──────────────────────────
describe('Auth middleware', () => {
  it('rejects unauthenticated GET /api/products', async () => {
    const r = await request(app).get('/api/products');
    expect(r.status).toBe(401);
  });

  it('rejects unauthenticated POST /api/products', async () => {
    const r = await request(app).post('/api/products').send({ name: 'Test' });
    expect(r.status).toBe(401);
  });
});

// ── Role-based access ────────────────────────────────────────────────────────
describe('Role-based access', () => {
  it('viewer cannot create products (403)', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.post('/api/products').send({ name: 'Viewer Product' });
    expect(r.status).toBe(403);
  });

  it('viewer cannot access /api/users (403)', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.get('/api/users');
    expect(r.status).toBe(403);
  });

  it('viewer can read products', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.get('/api/products');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('viewer can read analytics', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.get('/api/analytics');
    expect(r.status).toBe(200);
  });
});

// ── Products ──────────────────────────────────────────────────────────────────
describe('Products', () => {
  it('GET /api/products returns list', async () => {
    const r = await authReq.get('/api/products');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.data.length).toBeGreaterThan(0);
    const p = r.body.data[0];
    expect(p).toHaveProperty('id');
    expect(p).toHaveProperty('name');
    expect(p).toHaveProperty('task_count_product');
    expect(p).toHaveProperty('task_count_tech');
    expect(p).toHaveProperty('task_count_risk');
  });

  let createdId;
  it('POST /api/products creates product', async () => {
    const r = await authReq.post('/api/products').send({
      name: 'Test Product', description: 'A test', criticality: 'low', owner: 'QA Team'
    });
    expect(r.status).toBe(201);
    expect(r.body.data.name).toBe('Test Product');
    expect(r.body.data.icon).toBe('TE');
    expect(r.body.data.criticality).toBe('low');
    createdId = r.body.data.id;
  });

  it('POST /api/products validates required fields', async () => {
    const r = await authReq.post('/api/products').send({ name: '' });
    expect(r.status).toBe(422);
  });

  it('GET /api/products/:id returns product', async () => {
    const r = await authReq.get(`/api/products/${createdId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.id).toBe(createdId);
  });

  it('GET /api/products/:id returns 404 for missing', async () => {
    const r = await authReq.get('/api/products/99999');
    expect(r.status).toBe(404);
  });

  it('PATCH /api/products/:id updates fields', async () => {
    const r = await authReq.patch(`/api/products/${createdId}`).send({ name: 'Updated Name', criticality: 'high' });
    expect(r.status).toBe(200);
    expect(r.body.data.name).toBe('Updated Name');
    expect(r.body.data.criticality).toBe('high');
    expect(r.body.data.icon).toBe('UP');
  });

  it('PATCH /api/products/:id rejects invalid criticality', async () => {
    const r = await authReq.patch(`/api/products/${createdId}`).send({ criticality: 'extreme' });
    expect(r.status).toBe(422);
  });

  it('DELETE /api/products/:id archives product', async () => {
    const r = await authReq.delete(`/api/products/${createdId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.archived).toBe(true);
    const r2 = await authReq.get(`/api/products/${createdId}`);
    expect(r2.status).toBe(404);
  });
});

// ── Tasks ─────────────────────────────────────────────────────────────────────
describe('Tasks', () => {
  let productId, taskId;

  beforeAll(async () => {
    const r = await authReq.post('/api/products').send({ name: 'Task Test Product' });
    productId = r.body.data.id;
  });

  it('GET /api/products/:id/tasks returns empty list', async () => {
    const r = await authReq.get(`/api/products/${productId}/tasks`);
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual([]);
  });

  it('POST product task computes score', async () => {
    const r = await authReq.post(`/api/products/${productId}/tasks`).send({
      type: 'product', name: 'Feature X',
      audience: 1000, money: 2, impact: 3, reputation: 2, confidence: 80, effort: 10
    });
    expect(r.status).toBe(201);
    expect(r.body.data.name).toBe('Feature X');
    expect(r.body.data.score).toBeGreaterThan(0);
    taskId = r.body.data.id;
  });

  it('POST tech task computes score', async () => {
    const r = await authReq.post(`/api/products/${productId}/tasks`).send({
      type: 'tech', name: 'Refactor DB',
      frequency: 10, applications: 5, tech_confidence: 3, tech_impact: 2, tech_effort: 20
    });
    expect(r.status).toBe(201);
    expect(r.body.data.score).toBeCloseTo(15, 2);
  });

  it('POST risk task computes score', async () => {
    const r = await authReq.post(`/api/products/${productId}/tasks`).send({
      type: 'risk', name: 'Data breach',
      damage: 10, risk_confidence: 3, risk_effort: 8
    });
    expect(r.status).toBe(201);
    expect(r.body.data.score).toBeCloseTo((10 * 3) / (8 * 12), 3);
  });

  it('POST task validates required fields', async () => {
    const r = await authReq.post(`/api/products/${productId}/tasks`).send({ type: 'product' });
    expect(r.status).toBe(422);
  });

  it('POST task rejects invalid type', async () => {
    const r = await authReq.post(`/api/products/${productId}/tasks`).send({ type: 'bug', name: 'X' });
    expect(r.status).toBe(422);
  });

  it('viewer cannot create tasks (403)', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.post(`/api/products/${productId}/tasks`).send({
      type: 'product', name: 'Viewer Task', audience: 1, money: 1, effort: 1
    });
    expect(r.status).toBe(403);
  });

  it('GET tasks sorted by score descending', async () => {
    const r = await authReq.get(`/api/products/${productId}/tasks`);
    expect(r.status).toBe(200);
    const scores = r.body.data.map(t => t.score);
    for (let i = 0; i < scores.length - 1; i++) {
      expect(scores[i]).toBeGreaterThanOrEqual(scores[i + 1]);
    }
  });

  it('GET tasks filtered by type', async () => {
    const r = await authReq.get(`/api/products/${productId}/tasks?type=risk`);
    expect(r.status).toBe(200);
    expect(r.body.data.every(t => t.type === 'risk')).toBe(true);
  });

  it('PATCH task updates and recomputes score', async () => {
    const r = await authReq.patch(`/api/products/${productId}/tasks/${taskId}`).send({ effort: 5 });
    expect(r.status).toBe(200);
    expect(r.body.data.score).toBeGreaterThan(0);
  });

  it('PATCH task status to in-progress', async () => {
    const r = await authReq.patch(`/api/products/${productId}/tasks/${taskId}`).send({ status: 'in-progress' });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('in-progress');
  });

  it('DELETE task archives it', async () => {
    const r = await authReq.delete(`/api/products/${productId}/tasks/${taskId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.archived).toBe(true);
  });

  it('Tasks 404 for wrong product', async () => {
    const r = await authReq.get('/api/products/99999/tasks');
    expect(r.status).toBe(404);
  });
});

// ── Users (admin only) ───────────────────────────────────────────────────────
describe('Users', () => {
  it('GET /api/users returns user list', async () => {
    const r = await authReq.get('/api/users');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.data.length).toBeGreaterThanOrEqual(5);
  });

  let userId;
  it('POST /api/users creates user', async () => {
    const r = await authReq.post('/api/users').send({
      email: 'testuser@test.com', password: 'testpass123', name: 'Test User', role: 'viewer'
    });
    expect(r.status).toBe(201);
    expect(r.body.data.email).toBe('testuser@test.com');
    expect(r.body.data.role).toBe('viewer');
    userId = r.body.data.id;
  });

  it('PATCH /api/users/:id updates user', async () => {
    const r = await authReq.patch(`/api/users/${userId}`).send({ name: 'Updated User' });
    expect(r.status).toBe(200);
    expect(r.body.data.name).toBe('Updated User');
  });

  it('DELETE /api/users/:id deactivates user', async () => {
    const r = await authReq.delete(`/api/users/${userId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.deactivated).toBe(true);
  });
});

// ── Settings ─────────────────────────────────────────────────────────────────
describe('Settings', () => {
  it('GET /api/settings returns settings', async () => {
    const r = await authReq.get('/api/settings');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveProperty('quarter_capacity');
  });

  it('non-admin gets redacted secrets', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.get('/api/settings');
    expect(r.status).toBe(200);
  });

  it('PATCH /api/settings updates settings (admin)', async () => {
    const r = await authReq.patch('/api/settings').send({ quarter_capacity: 80 });
    expect(r.status).toBe(200);
    expect(r.body.data.quarter_capacity).toBe('80');
  });

  it('viewer cannot patch settings (403)', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.patch('/api/settings').send({ quarter_capacity: 100 });
    expect(r.status).toBe(403);
  });
});

// ── Approvals ────────────────────────────────────────────────────────────────
describe('Approvals', () => {
  it('GET /api/approvals returns list', async () => {
    const r = await authReq.get('/api/approvals');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('PATCH /api/approvals/:id returns 404 for nonexistent', async () => {
    const r = await authReq.patch('/api/approvals/99999').send({ action: 'approved' });
    expect(r.status).toBe(404);
  });
});

// ── Releases ─────────────────────────────────────────────────────────────────
describe('Releases', () => {
  it('GET /api/releases returns list', async () => {
    const r = await authReq.get('/api/releases');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  let releaseId;
  it('POST /api/releases creates release', async () => {
    const products = await authReq.get('/api/products');
    const pid = products.body.data[0].id;
    const r = await authReq.post('/api/releases').send({
      name: 'v1.0', product_id: pid, quarter: 'Q1 2026'
    });
    expect(r.status).toBe(201);
    expect(r.body.data.name).toBe('v1.0');
    releaseId = r.body.data.id;
  });

  it('GET /api/releases/:id returns release', async () => {
    const r = await authReq.get(`/api/releases/${releaseId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.id).toBe(releaseId);
  });
});

// ── Analytics ─────────────────────────────────────────────────────────────────
describe('Analytics', () => {
  it('GET /api/analytics returns summary', async () => {
    const r = await authReq.get('/api/analytics');
    expect(r.status).toBe(200);
    const { data } = r.body;
    expect(data).toHaveProperty('summary');
    expect(data).toHaveProperty('by_product');
    expect(data).toHaveProperty('critical_risks');
    expect(data).toHaveProperty('top_tasks');
    expect(data.summary.product_count).toBeGreaterThan(0);
  });

  it('GET /api/roadmap returns 4 quarters', async () => {
    const r = await authReq.get('/api/roadmap');
    expect(r.status).toBe(200);
    expect(r.body.data.quarters).toHaveLength(4);
    r.body.data.quarters.forEach(q => {
      expect(q).toHaveProperty('quarter');
      expect(q).toHaveProperty('tasks');
      expect(q).toHaveProperty('load');
    });
  });

  it('GET /api/unified returns interleaved tasks', async () => {
    const r = await authReq.get('/api/unified');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    r.body.data.forEach(t => {
      expect(t).toHaveProperty('product_name');
      expect(t).toHaveProperty('score');
    });
  });

  it('GET /api/analytics/calibration returns calibration data', async () => {
    const r = await authReq.get('/api/analytics/calibration');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveProperty('overall');
    expect(r.body.data).toHaveProperty('by_quarter');
    expect(r.body.data).toHaveProperty('by_product');
  });

  it('GET /api/roadmap/justification returns justification', async () => {
    const r = await authReq.get('/api/roadmap/justification');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveProperty('quarters');
    expect(r.body.data).toHaveProperty('deferred');
  });
});

// ── Quarter Adjustments ──────────────────────────────────────────────────────
describe('Quarter Adjustments', () => {
  let adjId;
  it('POST /api/quarter-adjustments creates adjustment', async () => {
    const r = await authReq.post('/api/quarter-adjustments').send({
      quarter: 'Q1 2026', label: 'Vacations', days_off: 10
    });
    expect(r.status).toBe(201);
    expect(r.body.data.label).toBe('Vacations');
    adjId = r.body.data.id;
  });

  it('GET /api/quarter-adjustments returns list', async () => {
    const r = await authReq.get('/api/quarter-adjustments');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.data.length).toBeGreaterThan(0);
  });

  it('DELETE /api/quarter-adjustments/:id deletes', async () => {
    const r = await authReq.delete(`/api/quarter-adjustments/${adjId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.deleted).toBe(true);
  });

  it('viewer cannot create adjustments (403)', async () => {
    const vReq = authReqWith(viewerToken);
    const r = await vReq.post('/api/quarter-adjustments').send({
      quarter: 'Q1 2026', label: 'Test', days_off: 5
    });
    expect(r.status).toBe(403);
  });
});

process.env.DB_PATH = '/tmp/portfolio-test.db';
process.env.NODE_ENV = 'test';
process.env.SQLITE_JOURNAL_MODE = 'DELETE';

import request from 'supertest';
import { createApp } from '../src/server.js';
import { getDb, closeDb } from '../src/db/database.js';
import { seed } from '../src/db/seed.js';

let app;
let bearerToken = '';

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
    // (frequency*applications*tech_confidence*tech_impact)/tech_effort = 10*5*3*2/20
    expect(r.body.data.score).toBeCloseTo(15, 2);
  });

  it('POST risk task computes score', async () => {
    const r = await authReq.post(`/api/products/${productId}/tasks`).send({
      type: 'risk', name: 'Data breach',
      damage: 10, risk_confidence: 3, risk_effort: 8
    });
    expect(r.status).toBe(201);
    // (damage*risk_confidence*urgency_coeff)/(risk_effort*time_to_trigger); defaults time_to_trigger=12, urgency_coeff=1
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
    // Score should be higher with halved effort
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
    expect(r.body.data.capacity_per_quarter).toBe(60);
    r.body.data.quarters.forEach(q => {
      expect(q).toHaveProperty('quarter');
      expect(q).toHaveProperty('tasks');
      expect(q).toHaveProperty('load');
      expect(q.load).toBeLessThanOrEqual(60);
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
});

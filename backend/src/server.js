import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createServer } from 'http';

import authRouter      from './routes/auth.js';
import usersRouter     from './routes/users.js';
import productsRouter  from './routes/products.js';
import tasksRouter     from './routes/tasks.js';
import analyticsRouter from './routes/analytics.js';
import settingsRouter  from './routes/settings.js';
import releasesRouter  from './routes/releases.js';
import approvalsRouter from './routes/approvals.js';
import jiraRouter      from './routes/jira.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { requireAuth } from './middleware/auth.js';
import { getDb } from './db/database.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;

export function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(compression());
  const corsOrigin = process.env.CORS_ORIGIN || '*';
  app.use(cors({ origin: corsOrigin, exposedHeaders: ['Authorization'] }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
  app.use(express.json({ limit: '1mb' }));

  // Public
  app.get('/api/health', (_req,res) => {
    const { count } = getDb().prepare('SELECT COUNT(*) as count FROM products WHERE archived=0').get();
    res.json({ status:'ok', products:count, timestamp:new Date().toISOString() });
  });
  app.use('/api/auth', authRouter);

  // Protected — all other routes require auth
  app.use('/api', requireAuth);
  app.use('/api/users',     usersRouter);
  app.use('/api/products',  productsRouter);
  app.use('/api/products/:productId/tasks', tasksRouter);
  app.use('/api/releases',  releasesRouter);
  app.use('/api/approvals', approvalsRouter);
  app.use('/api/settings',  settingsRouter);
  app.use('/api/jira',      jiraRouter);
  app.use('/api', analyticsRouter);

  const frontendDist = join(__dirname, '../../frontend/dist');
  app.use(express.static(frontendDist));
  app.get('*', (_req,res) => {
    res.sendFile(join(frontendDist, 'index.html'), err => {
      if (err) res.json({ message: 'Portfolio OS API. Open http://localhost:5173' });
    });
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = createApp();
  createServer(app).listen(PORT, () => {
    console.log(`\n🚀 Portfolio OS  →  http://localhost:${PORT}`);
    console.log(`🔑 Demo: admin / admin123 · portfolio / portfolio1 · product / product1 · creator / creator1 · viewer / viewer123\n`);
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\nПорт ${PORT} занят. Остановите другой процесс (например: lsof -i :${PORT}) и запустите снова.\n`);
    }
    throw err;
  });
}

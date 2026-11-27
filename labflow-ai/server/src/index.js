import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { query } from './db.js';
import { authenticate } from './middleware/auth.js';
import auth from './routes/auth.js';
import inventory from './routes/inventory.js';
import requests from './routes/requests.js';
import ai from './routes/ai.js';
import dashboard from './routes/dashboard.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

// Express 4 does not catch async errors; wrap every handler.
const wrap = (router) => {
  router.stack.forEach((layer) => {
    if (layer.route) layer.route.stack.forEach((l) => {
      const fn = l.handle;
      if (fn.length < 4) l.handle = (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
    });
  });
  return router;
};

app.get('/health', async (_req, res) => res.json({ ok: true, dbTime: (await query('SELECT now()')).rows[0].now }));
app.use('/api/auth', wrap(auth));
app.use('/api/inventory', authenticate, wrap(inventory));
app.use('/api/requests', authenticate, wrap(requests));
app.use('/api/ai', authenticate, wrap(ai));
app.use('/api/dashboard', authenticate, wrap(dashboard));

app.use((err, _req, res, _next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Internal server error' });
});

app.listen(process.env.PORT || 4000, () => console.log(`LabFlow API on :${process.env.PORT || 4000}`));

import { Router } from 'express';
import { query, HttpError } from '../db.js';
import { parseRequest } from '../services/ai.js';

const r = Router();

// Returns a draft only. The user reviews/edits and confirms via POST /api/requests.
r.post('/parse-request', async (req, res) => {
  const text = (req.body?.text || '').trim();
  if (!text || text.length > 500) throw new HttpError(400, 'Text required (max 500 chars)');
  const { rows } = await query('SELECT id, name, unit FROM materials');
  res.json(await parseRequest(text, rows));
});

export default r;

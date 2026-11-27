import { Router } from 'express';
import { query, tx, audit, HttpError } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { needsReorder, suggestQuantity, priorityFor } from '../services/reorder.js';
import { explainPriority } from '../services/ai.js';

const r = Router();
const manager = requireRole('manager', 'admin');

const LIST_SQL = `
  SELECT pr.*, pr.quantity::float AS quantity, m.name AS material, m.unit, u.name AS requester,
         (pr.quantity * m.unit_price)::float AS est_cost
  FROM purchase_requests pr JOIN materials m ON m.id=pr.material_id JOIN users u ON u.id=pr.requested_by`;

r.get('/', async (req, res) => {
  const mine = req.user.role === 'employee';
  const { rows } = await query(`${LIST_SQL} ${mine ? 'WHERE pr.requested_by=$1' : ''} ORDER BY pr.created_at DESC`, mine ? [req.user.id] : []);
  res.json(rows);
});

r.post('/', async (req, res) => {
  const { materialId, quantity, neededBy, priority = 'medium', source = 'manual', aiReason } = req.body || {};
  if (!materialId || !(quantity > 0)) throw new HttpError(400, 'materialId and positive quantity required');
  if (!['low', 'medium', 'high'].includes(priority)) throw new HttpError(400, 'Invalid priority');
  if (!['manual', 'ai'].includes(source)) throw new HttpError(400, 'Invalid source');
  const row = await tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO purchase_requests (material_id,quantity,needed_by,priority,source,ai_reason,requested_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [materialId, quantity, neededBy || null, priority, source, aiReason || null, req.user.id]);
    await audit(c, req.user.id, 'request.create', 'purchase_request', rows[0].id, { materialId, quantity, source });
    return rows[0];
  });
  res.status(201).json(row);
});

// Rule engine finds shortages; AI only writes the explanation.
r.post('/auto-generate', manager, async (req, res) => {
  const { rows: mats } = await query(`
    SELECT m.*, COALESCE(SUM(b.quantity),0)::float AS available,
           MIN(b.expiry_date) FILTER (WHERE b.quantity>0) - CURRENT_DATE AS expiry_days
    FROM materials m LEFT JOIN inventory_batches b ON b.material_id=m.id
    WHERE NOT EXISTS (SELECT 1 FROM purchase_requests p WHERE p.material_id=m.id AND p.status IN ('pending','approved'))
    GROUP BY m.id`);
  const sys = (await query("SELECT id FROM users WHERE email='system@labflow.local'")).rows[0];
  const created = [];
  for (const m of mats.filter(needsReorder)) {
    const quantity = suggestQuantity(m);
    const priority = priorityFor(m);
    const reason = await explainPriority({ name: m.name, unit: m.unit, available: m.available, min_stock: +m.min_stock, quantity, priority, soonestExpiryDays: m.expiry_days });
    const row = await tx(async (c) => {
      const { rows } = await c.query(
        `INSERT INTO purchase_requests (material_id,quantity,priority,source,ai_reason,requested_by) VALUES ($1,$2,$3,'auto',$4,$5) RETURNING *`,
        [m.id, quantity, priority, reason, sys.id]);
      await audit(c, req.user.id, 'request.auto_generate', 'purchase_request', rows[0].id, { material: m.name, quantity });
      return rows[0];
    });
    created.push(row);
  }
  res.status(201).json({ created: created.length, requests: created });
});

async function decide(req, res, decision) {
  const id = +req.params.id;
  await tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM purchase_requests WHERE id=$1 FOR UPDATE', [id]);
    const pr = rows[0];
    if (!pr) throw new HttpError(404, 'Request not found');
    if (pr.requested_by === req.user.id) throw new HttpError(403, 'You cannot approve or reject your own request');
    if (pr.status !== 'pending') throw new HttpError(409, `Request is already ${pr.status}`);
    await c.query('UPDATE purchase_requests SET status=$1 WHERE id=$2', [decision, id]);
    await c.query('INSERT INTO approvals (request_id,approver_id,decision,comment) VALUES ($1,$2,$3,$4)', [id, req.user.id, decision, req.body?.comment || null]);
    await audit(c, req.user.id, `request.${decision}`, 'purchase_request', id, { comment: req.body?.comment });
  });
  res.json({ id, status: decision });
}
r.post('/:id/approve', manager, (req, res) => decide(req, res, 'approved'));
r.post('/:id/reject', manager, (req, res) => decide(req, res, 'rejected'));

// Receive goods: status + batch + stock movement + audit in ONE transaction.
r.post('/:id/receive', manager, async (req, res) => {
  const id = +req.params.id;
  const { batchNumber, expiryDate } = req.body || {};
  const batch = await tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM purchase_requests WHERE id=$1 FOR UPDATE', [id]);
    const pr = rows[0];
    if (!pr) throw new HttpError(404, 'Request not found');
    if (pr.status !== 'approved') throw new HttpError(409, 'Only approved requests can be received');
    const bn = batchNumber || `PR${id}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
    const ins = await c.query(
      `INSERT INTO inventory_batches (material_id,batch_number,quantity,expiry_date) VALUES ($1,$2,$3,$4) RETURNING *`,
      [pr.material_id, bn, pr.quantity, expiryDate || null]);
    await c.query(`INSERT INTO stock_movements (batch_id,change_qty,reason,request_id,user_id) VALUES ($1,$2,'received',$3,$4)`, [ins.rows[0].id, pr.quantity, id, req.user.id]);
    await c.query(`UPDATE purchase_requests SET status='received' WHERE id=$1`, [id]);
    await audit(c, req.user.id, 'request.receive', 'purchase_request', id, { batch: bn, quantity: +pr.quantity });
    return ins.rows[0];
  });
  res.json({ id, status: 'received', batch });
});

r.get('/audit/log', manager, async (_req, res) => {
  const { rows } = await query(
    `SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`);
  res.json(rows);
});

export default r;

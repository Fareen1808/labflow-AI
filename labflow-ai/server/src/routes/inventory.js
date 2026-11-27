import { Router } from 'express';
import { query, tx, audit, HttpError } from '../db.js';
import { requireRole } from '../middleware/auth.js';

const r = Router();
const manager = requireRole('manager', 'admin');

const MATERIALS_SQL = `
  SELECT m.*, COALESCE(SUM(b.quantity),0)::float AS available,
         MIN(b.expiry_date) FILTER (WHERE b.quantity > 0) AS next_expiry,
         (COALESCE(SUM(b.quantity),0) < m.min_stock) AS low_stock
  FROM materials m LEFT JOIN inventory_batches b ON b.material_id = m.id
  GROUP BY m.id ORDER BY m.name`;

r.get('/materials', async (_req, res) => {
  const { rows } = await query(MATERIALS_SQL);
  res.json(rows.map((m) => ({ ...m, min_stock: +m.min_stock, target_stock: +m.target_stock, unit_price: +m.unit_price })));
});

r.post('/materials', manager, async (req, res) => {
  const { name, category, unit, minStock, targetStock, unitPrice = 0 } = req.body || {};
  if (!name || !category || !unit || !(minStock >= 0) || !(targetStock >= minStock)) throw new HttpError(400, 'Invalid material');
  const row = await tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO materials (name,category,unit,min_stock,target_stock,unit_price) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [name, category, unit, minStock, targetStock, unitPrice]);
    await audit(c, req.user.id, 'material.create', 'material', rows[0].id, { name });
    return rows[0];
  });
  res.status(201).json(row);
});

r.get('/materials/:id/batches', async (req, res) => {
  const { rows } = await query(
    `SELECT *, quantity::float AS quantity FROM inventory_batches WHERE material_id=$1 ORDER BY expiry_date NULLS LAST`, [req.params.id]);
  res.json(rows);
});

// Receive stock manually (adjustment in). Batch + movement + audit succeed or fail together.
r.post('/materials/:id/batches', manager, async (req, res) => {
  const { batchNumber, quantity, expiryDate } = req.body || {};
  if (!batchNumber || !(quantity > 0)) throw new HttpError(400, 'batchNumber and positive quantity required');
  const batch = await tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO inventory_batches (material_id,batch_number,quantity,expiry_date) VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.params.id, batchNumber, quantity, expiryDate || null]);
    await c.query(`INSERT INTO stock_movements (batch_id,change_qty,reason,user_id) VALUES ($1,$2,'adjustment',$3)`, [rows[0].id, quantity, req.user.id]);
    await audit(c, req.user.id, 'batch.add', 'batch', rows[0].id, { batchNumber, quantity });
    return rows[0];
  });
  res.status(201).json(batch);
});

// Consume stock using FEFO: earliest-expiry batch first.
r.post('/materials/:id/consume', async (req, res) => {
  const qty = Number(req.body?.quantity);
  if (!(qty > 0)) throw new HttpError(400, 'Positive quantity required');
  const used = await tx(async (c) => {
    const { rows: batches } = await c.query(
      `SELECT * FROM inventory_batches WHERE material_id=$1 AND quantity>0 AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
       ORDER BY expiry_date NULLS LAST FOR UPDATE`, [req.params.id]);
    const total = batches.reduce((s, b) => s + Number(b.quantity), 0);
    if (total < qty) throw new HttpError(409, `Insufficient stock: only ${total} available`);
    let left = qty; const taken = [];
    for (const b of batches) {
      if (left <= 0) break;
      const take = Math.min(left, Number(b.quantity));
      await c.query('UPDATE inventory_batches SET quantity = quantity - $1 WHERE id=$2', [take, b.id]);
      await c.query(`INSERT INTO stock_movements (batch_id,change_qty,reason,user_id) VALUES ($1,$2,'consumed',$3)`, [b.id, -take, req.user.id]);
      taken.push({ batch: b.batch_number, quantity: take });
      left -= take;
    }
    await audit(c, req.user.id, 'stock.consume', 'material', +req.params.id, { quantity: qty, taken });
    return taken;
  });
  res.json({ consumed: used });
});

r.get('/alerts', async (_req, res) => {
  const low = await query(`SELECT * FROM (${MATERIALS_SQL}) x WHERE low_stock`);
  const expiring = await query(
    `SELECT b.id, b.batch_number, b.quantity::float AS quantity, b.expiry_date, m.name, m.unit,
            (b.expiry_date - CURRENT_DATE) AS days_left
     FROM inventory_batches b JOIN materials m ON m.id=b.material_id
     WHERE b.quantity>0 AND b.expiry_date IS NOT NULL AND b.expiry_date <= CURRENT_DATE + 30
     ORDER BY b.expiry_date`);
  const lowRows = low.rows.map((m) => ({ id: m.id, name: m.name, unit: m.unit, available: m.available, min_stock: +m.min_stock }));
  // FEFO hint: which batch of an expiring material to use first.
  res.json({ lowStock: lowRows, expiring: expiring.rows.map((b) => ({ ...b, hint: `Use batch ${b.batch_number} first` })) });
});

export default r;

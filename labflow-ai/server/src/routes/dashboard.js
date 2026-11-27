import { Router } from 'express';
import { query } from '../db.js';
import { dashboardInsight } from '../services/ai.js';

const r = Router();

r.get('/', async (_req, res) => {
  const [low, exp, pend, spend] = await Promise.all([
    query(`SELECT COUNT(*)::int n FROM (SELECT m.id FROM materials m LEFT JOIN inventory_batches b ON b.material_id=m.id
           GROUP BY m.id HAVING COALESCE(SUM(b.quantity),0) < MIN(m.min_stock)) x`),
    query(`SELECT COUNT(*)::int n FROM inventory_batches WHERE quantity>0 AND expiry_date IS NOT NULL AND expiry_date <= CURRENT_DATE+30`),
    query(`SELECT COUNT(*)::int n FROM purchase_requests WHERE status='pending'`),
    query(`SELECT to_char(date_trunc('month', pr.created_at),'YYYY-MM') AS month, SUM(pr.quantity*m.unit_price)::float AS total
           FROM purchase_requests pr JOIN materials m ON m.id=pr.material_id
           WHERE pr.status IN ('approved','received') GROUP BY 1 ORDER BY 1`),
  ]);
  const stats = { low: low.rows[0].n, expiring: exp.rows[0].n, pending: pend.rows[0].n };
  res.json({ ...stats, monthlySpend: spend.rows, insight: await dashboardInsight(stats) });
});

export default r;

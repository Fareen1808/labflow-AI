import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { Empty, Icon, PageHead, Panel, Pill, StockBar } from '../components/ui.jsx';
import { fmtDate, inr, user } from '../util.js';

const monthLabel = (m) => new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [al, setAl] = useState(null);
  const [mats, setMats] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/dashboard'), api('/inventory/alerts'), api('/inventory/materials')])
      .then(([dash, alerts, m]) => { setD(dash); setAl(alerts); setMats(m); })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="err">{error}</div>;
  if (!d) return <p className="muted">Loading…</p>;
  const low = mats.filter((m) => m.low_stock);
  const total = d.monthlySpend.reduce((s, r) => s + r.total, 0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHead title={`${greet}, ${user().name.split(' ')[0]}`} sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} />
      <div className="kpis">
        <div className="kpi"><div className="kpi-label">Below minimum stock</div><div className={`kpi-value ${d.low ? 'bad' : ''}`}>{d.low}</div><div className="kpi-note">materials to reorder</div></div>
        <div className="kpi"><div className="kpi-label">Expiring in 30 days</div><div className={`kpi-value ${d.expiring ? 'warn' : ''}`}>{d.expiring}</div><div className="kpi-note">batches</div></div>
        <div className="kpi"><div className="kpi-label">Awaiting approval</div><div className="kpi-value">{d.pending}</div><div className="kpi-note">purchase requests</div></div>
        <div className="kpi"><div className="kpi-label">Committed spend</div><div className="kpi-value">{inr(total)}</div><div className="kpi-note">approved + received</div></div>
      </div>
      <div className="callout"><Icon name="sparkle" /><div><b>Insight</b>{d.insight}</div></div>
      <div className="cols">
        <Panel title="Needs reordering" sub="Fill shows stock vs target; tick marks the minimum" flush>
          {low.length === 0 ? <Empty>All materials are above minimum.</Empty> : (
            <div className="table-wrap"><table><tbody>{low.map((m) => (
              <tr key={m.id}><td className="strong">{m.name}</td><td><StockBar available={m.available} min={m.min_stock} target={m.target_stock} unit={m.unit} /></td></tr>
            ))}</tbody></table></div>
          )}
        </Panel>
        <Panel title="Expiring soon" sub="Use these batches first (FEFO)" flush>
          {al.expiring.length === 0 ? <Empty>Nothing expires in the next 30 days.</Empty> : (
            <div className="table-wrap"><table><tbody>{al.expiring.map((b) => (
              <tr key={b.id}><td><div className="strong">{b.name}</div><div className="muted mono">{b.batch_number}</div></td>
                <td className="num">{b.quantity} {b.unit}</td><td className="muted">{fmtDate(b.expiry_date.slice(0, 10))}</td>
                <td className="right"><Pill tone={b.days_left <= 7 ? 'red' : 'amber'}>{b.days_left}d left</Pill></td></tr>
            ))}</tbody></table></div>
          )}
        </Panel>
      </div>
      <Panel title="Procurement spend by month" sub="Approved and received requests">
        {d.monthlySpend.length === 0 ? <Empty>No spend recorded yet.</Empty> : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={d.monthlySpend.map((r) => ({ ...r, label: monthLabel(r.month) }))} margin={{ left: -8, right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 12 }} tickFormatter={(v) => `₹${v / 1000}k`} />
              <Tooltip cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => [inr(v), 'Spend']} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }} />
              <Bar dataKey="total" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Panel>
    </>
  );
}

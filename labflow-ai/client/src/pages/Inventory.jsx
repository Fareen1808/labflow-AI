import { Fragment, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { Empty, Field, PageHead, Panel, Pill, StockBar } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { fmtDate, isManager } from '../util.js';

export default function Inventory() {
  const toast = useToast();
  const [mats, setMats] = useState([]);
  const [q, setQ] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [open, setOpen] = useState(null);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({ batchNumber: '', quantity: '', expiryDate: '' });
  const [use, setUse] = useState('');

  const load = () => api('/inventory/materials').then(setMats).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []);
  const loadBatches = (id) => api(`/inventory/materials/${id}/batches`).then(setBatches);

  const rows = useMemo(() => mats.filter((m) => (!onlyLow || m.low_stock) && m.name.toLowerCase().includes(q.toLowerCase())), [mats, q, onlyLow]);

  async function toggle(id) {
    if (open === id) return setOpen(null);
    setOpen(id); setUse(''); await loadBatches(id);
  }
  async function addBatch(e) {
    e.preventDefault();
    try {
      await api(`/inventory/materials/${open}/batches`, { method: 'POST', body: { ...form, quantity: +form.quantity } });
      setForm({ batchNumber: '', quantity: '', expiryDate: '' }); toast('Batch added'); loadBatches(open); load();
    } catch (err) { toast(err.message, 'error'); }
  }
  async function consume(e) {
    e.preventDefault();
    try {
      const r = await api(`/inventory/materials/${open}/consume`, { method: 'POST', body: { quantity: +use } });
      toast('Used ' + r.consumed.map((c) => `${c.quantity} from ${c.batch}`).join(', ') + ' (earliest expiry first)');
      setUse(''); loadBatches(open); load();
    } catch (err) { toast(err.message, 'error'); }
  }
  const daysTo = (d) => d && Math.ceil((new Date(d + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5);

  return (
    <>
      <PageHead title="Inventory" sub={`${mats.length} materials · select a row for batches and stock actions`} />
      <Panel flush>
        <div className="toolbar">
          <input className="input search" placeholder="Search materials" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className={`chip ${!onlyLow ? 'on' : ''}`} onClick={() => setOnlyLow(false)}>All</button>
          <button className={`chip ${onlyLow ? 'on' : ''}`} onClick={() => setOnlyLow(true)}>Low stock</button>
        </div>
        <div className="table-wrap"><table>
          <thead><tr><th>Material</th><th>Category</th><th>Stock level</th><th>Min</th><th>Next expiry</th><th>Status</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6}><Empty>No materials match.</Empty></td></tr>}
            {rows.map((m) => (
              <Fragment key={m.id}>
                <tr className="click" onClick={() => toggle(m.id)}>
                  <td className="strong">{m.name}</td><td className="muted">{m.category}</td>
                  <td><StockBar available={m.available} min={m.min_stock} target={m.target_stock} unit={m.unit} /></td>
                  <td className="num muted">{m.min_stock} {m.unit}</td><td className="muted">{fmtDate(m.next_expiry)}</td>
                  <td>{m.low_stock ? <Pill tone="red">Reorder</Pill> : <Pill tone="green">In stock</Pill>}</td>
                </tr>
                {open === m.id && (
                  <tr><td colSpan={6} style={{ padding: 0 }}>
                    <div className="detail"><div className="inner">
                      <div>
                        <h3>Batches (earliest expiry first)</h3>
                        <table><thead><tr><th>Batch</th><th>Quantity</th><th>Expiry</th></tr></thead><tbody>
                          {batches.map((b) => { const dl = daysTo(b.expiry_date); return (
                            <tr key={b.id}><td className="mono">{b.batch_number}</td><td className="num">{b.quantity} {m.unit}</td>
                              <td>{fmtDate(b.expiry_date)} {dl != null && dl <= 30 && <Pill tone={dl <= 7 ? 'red' : 'amber'}>{dl}d</Pill>}</td></tr>); })}
                        </tbody></table>
                      </div>
                      <div className="stack">
                        <form onSubmit={consume}>
                          <h3>Use stock</h3>
                          <div className="form-row"><Field label={`Quantity (${m.unit})`}><input className="input" type="number" step="any" min="0" value={use} onChange={(e) => setUse(e.target.value)} /></Field>
                            <button className="btn" disabled={!(+use > 0)}>Consume</button></div>
                        </form>
                        {isManager() && (
                          <form onSubmit={addBatch}>
                            <h3>Receive a batch</h3>
                            <div className="form-row">
                              <Field label="Batch no."><input className="input" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} /></Field>
                              <Field label="Quantity"><input className="input" type="number" step="any" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
                              <Field label="Expiry"><input className="input" type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
                              <button className="btn secondary" disabled={!form.batchNumber || !(+form.quantity > 0)}>Add batch</button>
                            </div>
                          </form>
                        )}
                      </div>
                    </div></div>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table></div>
      </Panel>
    </>
  );
}

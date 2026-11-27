import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, Field, Icon, PageHead, Panel, Pill, Priority, Status } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { fmtDate, num } from '../util.js';

const EXAMPLES = ['I need 20 litres of ethanol by Monday', 'Urgent: 3 kg yeast extract tomorrow'];

export default function Requests() {
  const toast = useToast();
  const [list, setList] = useState([]);
  const [mats, setMats] = useState([]);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api('/requests').then(setList).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); api('/inventory/materials').then(setMats); }, []);

  async function parse(e) {
    e.preventDefault(); setBusy(true);
    try { setDraft(await api('/ai/parse-request', { method: 'POST', body: { text } })); }
    catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  async function confirm() {
    try {
      await api('/requests', { method: 'POST', body: { materialId: +draft.materialId, quantity: +draft.quantity, neededBy: draft.neededBy || null, priority: draft.priority, source: 'ai' } });
      setDraft(null); setText(''); toast('Request submitted for approval'); load();
    } catch (err) { toast(err.message, 'error'); }
  }
  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });
  const unit = mats.find((m) => m.id === +draft?.materialId)?.unit;
  const incomplete = draft && (!draft.materialId || !(draft.quantity > 0));

  return (
    <>
      <PageHead title="Purchase requests" sub="Describe what you need; review the draft before it goes to a manager." />
      <Panel>
        <form className="composer" onSubmit={parse}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you need, and by when?" aria-label="Describe your purchase need" />
          <button className="btn" disabled={busy || !text.trim()}><Icon name="sparkle" size={16} />{busy ? 'Reading…' : 'Draft request'}</button>
        </form>
        {!draft && <p className="hint">Try: {EXAMPLES.map((x, i) => <button key={i} type="button" className="chip" style={{ marginRight: 6 }} onClick={() => setText(x)}>{x}</button>)}</p>}
        {draft && (
          <div className="draft">
            <div className="draft-head">Review draft <Pill tone={draft.engine !== 'regex' ? 'blue' : ''}>parsed by {draft.engine}</Pill></div>
            {incomplete && <p className="hint" style={{ marginBottom: 10, color: 'var(--amber)' }}>Some details could not be read. Please complete the missing fields.</p>}
            <div className="form-row">
              <Field label="Material"><select className="select" value={draft.materialId ?? ''} onChange={set('materialId')}><option value="">Select…</option>{mats.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
              <Field label={`Quantity${unit ? ` (${unit})` : ''}`}><input className="input" type="number" step="any" min="0" value={draft.quantity ?? ''} onChange={set('quantity')} /></Field>
              <Field label="Needed by"><input className="input" type="date" value={draft.neededBy ?? ''} onChange={set('neededBy')} /></Field>
              <Field label="Priority"><select className="select" value={draft.priority} onChange={set('priority')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></Field>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button className="btn" disabled={incomplete} onClick={confirm}>Submit request</button>
              <button className="btn secondary" onClick={() => setDraft(null)}>Discard</button>
            </div>
          </div>
        )}
      </Panel>
      <Panel title="All requests" sub={`${list.length} total`} flush>
        {list.length === 0 ? <Empty>No requests yet.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th>ID</th><th>Material</th><th>Quantity</th><th>Needed by</th><th>Priority</th><th>Status</th><th>Requested by</th><th>Reason</th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id}><td className="muted mono">#{r.id}</td><td className="strong">{r.material}</td><td className="num">{num(r.quantity)} {r.unit}</td>
                <td className="muted">{fmtDate(r.needed_by)}</td><td><Priority value={r.priority} /></td><td><Status value={r.status} /></td>
                <td>{r.requester}<div className="muted" style={{ fontSize: 12 }}>{r.source === 'manual' ? 'manual' : r.source === 'ai' ? 'AI drafted' : 'auto-generated'}</div></td>
                <td className="muted" style={{ minWidth: 280, maxWidth: 380 }}>{r.ai_reason || '—'}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </>
  );
}

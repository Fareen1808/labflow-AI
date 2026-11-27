import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, Icon, PageHead, Panel, Priority } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { fmtDate, inr, num, user } from '../util.js';

export default function Approvals() {
  const toast = useToast();
  const [list, setList] = useState([]);
  const me = user();
  const load = () => api('/requests').then(setList).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []);

  async function act(id, action, ok) {
    try { await api(`/requests/${id}/${action}`, { method: 'POST', body: {} }); toast(ok); load(); }
    catch (err) { toast(err.message, 'error'); }
  }
  async function autoGen() {
    try {
      const r = await api('/requests/auto-generate', { method: 'POST' });
      toast(r.created ? `Created ${r.created} request(s) for low-stock items` : 'No new shortages to order'); load();
    } catch (err) { toast(err.message, 'error'); }
  }
  const pending = list.filter((r) => r.status === 'pending');
  const approved = list.filter((r) => r.status === 'approved');

  return (
    <>
      <PageHead title="Approvals" sub="Review requests and confirm deliveries.">
        <button className="btn secondary" onClick={autoGen}><Icon name="bolt" size={16} />Generate reorder requests</button>
      </PageHead>
      <Panel title="Pending approval" sub={`${pending.length} waiting`} flush>
        {pending.length === 0 ? <Empty>Nothing waiting for review.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th>ID</th><th>Material</th><th>Quantity</th><th>Est. cost</th><th>Needed by</th><th>Priority</th><th>Requested by</th><th>Why</th><th /></tr></thead>
            <tbody>{pending.map((r) => (
              <tr key={r.id}><td className="muted mono">#{r.id}</td><td className="strong">{r.material}</td><td className="num">{num(r.quantity)} {r.unit}</td>
                <td className="num">{inr(r.est_cost)}</td><td className="muted">{fmtDate(r.needed_by)}</td><td><Priority value={r.priority} /></td><td>{r.requester}</td>
                <td className="muted" style={{ minWidth: 300, maxWidth: 380 }}>{r.ai_reason || '—'}</td>
                <td className="right" style={{ whiteSpace: 'nowrap' }}>
                  {r.requested_by === me.id ? <span className="muted">Your request</span> : <>
                    <button className="btn sm" onClick={() => act(r.id, 'approve', `Request #${r.id} approved`)}>Approve</button>{' '}
                    <button className="btn danger sm" onClick={() => act(r.id, 'reject', `Request #${r.id} rejected`)}>Reject</button></>}
                </td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
      <Panel title="Awaiting delivery" sub="Receiving adds a stock batch and records the movement" flush>
        {approved.length === 0 ? <Empty>No approved orders in transit.</Empty> : (
          <div className="table-wrap"><table><thead><tr><th>ID</th><th>Material</th><th>Quantity</th><th /></tr></thead><tbody>{approved.map((r) => (
            <tr key={r.id}><td className="muted mono">#{r.id}</td><td className="strong">{r.material}</td><td className="num">{num(r.quantity)} {r.unit}</td>
              <td className="right"><button className="btn secondary sm" onClick={() => act(r.id, 'receive', `Request #${r.id} received into stock`)}>Mark received</button></td></tr>
          ))}</tbody></table></div>
        )}
      </Panel>
    </>
  );
}

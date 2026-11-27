import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, PageHead, Panel, Pill } from '../components/ui.jsx';
import { fmtDateTime } from '../util.js';

const TONE = { approved: 'blue', rejected: 'red', receive: 'green', consume: 'amber' };
const tone = (a) => TONE[a.split('.')[1]] || '';
const detail = (d) => Object.entries(d || {}).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => `${k}: ${v}`).join(' · ');

export default function Audit() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/requests/audit/log').then(setRows).catch(() => {}); }, []);
  return (
    <>
      <PageHead title="Audit log" sub="Who changed what, and when. Latest 100 events." />
      <Panel flush>
        {rows.length === 0 ? <Empty>No activity recorded yet.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th>When</th><th>User</th><th>Action</th><th>Record</th><th>Details</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td className="muted num" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(r.created_at)}</td><td>{r.user_name}</td>
                <td><Pill tone={tone(r.action)}>{r.action}</Pill></td><td className="mono muted">{r.entity} #{r.entity_id}</td><td className="muted">{detail(r.details)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </>
  );
}

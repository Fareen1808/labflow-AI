import { useState } from 'react';
import { api } from '../api.js';
import { Icon, Field } from '../components/ui.jsx';

const DEMO = [['Employee', 'employee@labflow.test'], ['Manager', 'manager@labflow.test'], ['Admin', 'admin@labflow.test']];

export default function Login() {
  const [email, setEmail] = useState('employee@labflow.test');
  const [password, setPassword] = useState('labflow123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: { email, password } });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      location.href = '/';
    } catch (err) { setError(err.message); setBusy(false); }
  }
  return (
    <div className="auth">
      <div className="auth-art">
        <div className="logo"><span className="logo-mark" style={{ background: 'var(--ink-text)', color: 'var(--ink)' }}><Icon name="flask" size={16} /></span>LabFlow</div>
        <div>
          <h2>Know what's in the lab before you run out.</h2>
          <p>Inventory, expiry tracking and purchase approvals in one audited workflow.</p>
        </div>
        <ul>
          <li>Reorder levels computed from live batch stock</li>
          <li>Plain-English requests turned into structured drafts</li>
          <li>Every change attributed in the audit log</li>
        </ul>
      </div>
      <div className="auth-form">
        <form onSubmit={submit}>
          <div><h1>Sign in</h1><p className="muted">Use your lab account.</p></div>
          <Field label="Email"><input className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
          <Field label="Password"><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
          {error && <div className="err">{error}</div>}
          <button className="btn" disabled={busy} style={{ justifyContent: 'center', height: 38 }}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <div>
            <p className="muted" style={{ fontSize: 12.5, marginBottom: 6 }}>Demo accounts (password labflow123)</p>
            <div className="roles">{DEMO.map(([l, e]) => <button type="button" key={l} className="chip" onClick={() => setEmail(e)}>{l}</button>)}</div>
          </div>
        </form>
      </div>
    </div>
  );
}

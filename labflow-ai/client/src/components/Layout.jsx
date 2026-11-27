import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { user, isManager } from '../util.js';

const initials = (n) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');

export default function Layout() {
  const u = user();
  const nav = useNavigate();
  const link = (to, icon, label, end) => (
    <NavLink to={to} end={end} className="nav-link"><Icon name={icon} />{label}</NavLink>
  );
  return (
    <div className="shell">
      <aside className="side">
        <div className="logo"><span className="logo-mark"><Icon name="flask" size={16} /></span>LabFlow</div>
        <div className="nav-label">Workspace</div>
        {link('/', 'dashboard', 'Overview', true)}
        {link('/inventory', 'box', 'Inventory')}
        {link('/requests', 'list', 'Purchase requests')}
        {isManager() && <><div className="nav-label">Manage</div>{link('/approvals', 'check', 'Approvals')}{link('/audit', 'history', 'Audit log')}</>}
        <div className="me">
          <span className="avatar">{initials(u.name)}</span>
          <div className="me-text"><div className="me-name">{u.name}</div><div className="me-role">{u.role}</div></div>
          <button className="btn secondary sm" title="Sign out" onClick={() => { localStorage.clear(); nav('/login'); }}><Icon name="logout" size={14} /></button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}

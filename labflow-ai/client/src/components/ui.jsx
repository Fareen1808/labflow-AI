import Icon from './Icon.jsx';

const STATUS = { pending: 'amber', approved: 'blue', received: 'green', rejected: 'red' };
const PRIORITY = { high: 'red', medium: 'amber', low: '' };

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const Status = ({ value }) => <span className={`pill ${STATUS[value] || ''}`}>{cap(value)}</span>;
export const Priority = ({ value }) => <span className={`pill ${PRIORITY[value] || ''}`}>{cap(value)}</span>;
export const Pill = ({ tone = '', children }) => <span className={`pill ${tone}`}>{children}</span>;

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <div style={{ display: 'flex', gap: 8 }}>{children}</div>
    </div>
  );
}

export function Panel({ title, sub, action, children, flush }) {
  return (
    <section className="panel">
      {(title || action) && (
        <div className="panel-head">
          <div><h2>{title}</h2>{sub && <div className="sub">{sub}</div>}</div>
          {action}
        </div>
      )}
      {flush ? children : <div className="panel-body">{children}</div>}
    </section>
  );
}

export const Field = ({ label, children }) => (
  <div className="field"><label>{label}</label>{children}</div>
);

export const Empty = ({ children }) => <div className="empty">{children}</div>;

// Stock level bar: fill = available / target, tick = minimum threshold.
export function StockBar({ available, min, target, unit }) {
  const pct = Math.min(100, (available / target) * 100);
  const tick = Math.min(100, (min / target) * 100);
  const low = available < min;
  return (
    <div className="stock">
      <div className={`bar ${low ? 'low' : ''}`} title={`Minimum ${min} ${unit}`}>
        <i style={{ width: `${pct}%` }} /><s style={{ left: `${tick}%` }} />
      </div>
      <span className="num"><b className="strong" style={low ? { color: 'var(--red)' } : null}>{available}</b> <span className="muted">/ {target} {unit}</span></span>
    </div>
  );
}

export { Icon };

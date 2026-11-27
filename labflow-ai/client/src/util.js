export const user = () => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } };
export const isManager = () => user()?.role !== 'employee';
export const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—');
export const fmtDateTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const num = (n) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });

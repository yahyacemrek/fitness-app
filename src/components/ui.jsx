import { Link, NavLink } from 'react-router-dom';
import Icon from './Icon';
import { DAYS } from '../utils';

/** Sayfa iskeleti: başlık (+ üst satır, geri düğmesi, sağda işlem) ve içerik */
export function Page({ title, eyebrow, back, right, children }) {
  return (
    <div className="page">
      <header className="header">
        <div className="row" style={{ gap: 0, alignItems: 'flex-end' }}>
          {back && (
            <Link to={back} className="icon-btn back" aria-label="Geri">
              <Icon name="left" />
            </Link>
          )}
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h1>{title}</h1>
          </div>
        </div>
        {right}
      </header>
      {children}
    </div>
  );
}

/** Bölüm sekmeleri: [[yol, etiket], ...] (yollar bulunulan sayfaya göre) */
export function Segmented({ items }) {
  return (
    <nav className="segmented">
      {items.map(([to, label]) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Haftanın günleri şeridi. has(gün) → nokta, sub(gün) → alt satır */
export function DayPills({ value, onChange, has, sub }) {
  return (
    <div className="pills">
      {DAYS.map((d) => (
        <button
          key={d.key}
          type="button"
          className={'pill' + (d.key === value ? ' active' : '') + (has?.(d.key) ? ' has' : '')}
          onClick={() => onChange(d.key)}
        >
          {d.short}
          {sub && <small>{sub(d.key)}</small>}
        </button>
      ))}
    </div>
  );
}

/** İnce ilerleme çubuğu; hedef aşılınca turuncu. tone="blue": su gibi aşılması sorun olmayanlar */
export function Bar({ value, max, tone }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  const cls = tone ? ' ' + tone : max && value > max ? ' over' : '';
  return (
    <div className={'bar' + cls}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

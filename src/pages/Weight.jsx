import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Page } from '../components/ui';
import Icon from '../components/Icon';
import LineChart from '../components/LineChart';
import { COLORS } from '../chart';
import { today, addDays, formatDate, formatShort, num, round1, fmt, signed } from '../utils';

const RANGES = [
  [30, '1 ay'],
  [90, '3 ay'],
  [0, 'Tümü'],
];
const LIST_LIMIT = 15;

export default function Weight() {
  const { data, update } = useStore();
  const [date, setDate] = useState(today());
  const [kg, setKg] = useState('');
  const [range, setRange] = useState(90);
  const [showAll, setShowAll] = useState(false);

  const sorted = useMemo(() => [...data.weights].sort((a, b) => a.date.localeCompare(b.date)), [data.weights]);

  // Her nokta için son 7 günün (tarihe göre) ortalaması
  const points = useMemo(
    () =>
      sorted.map((w) => {
        const from = addDays(w.date, -6);
        const win = sorted.filter((x) => x.date >= from && x.date <= w.date);
        return { date: w.date, label: formatShort(w.date), kg: num(w.kg), avg: round1(win.reduce((t, x) => t + num(x.kg), 0) / win.length) };
      }),
    [sorted]
  );
  const from = range ? addDays(today(), -range) : '';
  const visible = points.filter((p) => p.date >= from);

  const first = sorted[0];
  const last = sorted.at(-1);
  const weekAgo = last ? sorted.filter((w) => w.date <= addDays(last.date, -7)).at(-1) : null;
  const existing = sorted.find((w) => w.date === date);

  const save = () => {
    const v = num(kg);
    if (!v) return;
    update((d) => ({ weights: [...d.weights.filter((w) => w.date !== date), { date, kg: v }] }));
    setKg('');
  };
  const remove = (d0) => {
    if (!confirm(`${formatDate(d0, { day: 'numeric', month: 'long' })} kaydı silinsin mi?`)) return;
    update((d) => ({ weights: d.weights.filter((w) => w.date !== d0) }));
  };

  const list = [...sorted].reverse();
  const shownList = showAll ? list : list.slice(0, LIST_LIMIT);

  return (
    <Page title="Kilo">
      {/* Bilgisayarda: solda giriş + özet + grafik, sağda kayıt listesi */}
      <div className="split main-left">
        <div className="col">
        <div className="card">
          <div className="fields3">
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} aria-label="Tarih" />
            <input
              inputMode="decimal"
              placeholder="kg"
              value={kg}
              onChange={(e) => setKg(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              aria-label="Kilo"
            />
            <button className="btn primary" onClick={save} disabled={!num(kg)}>
              Kaydet
            </button>
          </div>
          {existing && <div className="footnote">Bu tarihte {fmt(num(existing.kg))} kg kayıtlı; kaydedersen güncellenir.</div>}
        </div>

        <div className="grid3">
          <div className="stat">
            <div className="label">Güncel</div>
            <div className="value">{last ? `${fmt(num(last.kg))} kg` : '—'}</div>
          </div>
          <div className="stat">
            <div className="label">Son 7 gün</div>
            <div className="value">{last && weekAgo ? signed(num(last.kg) - num(weekAgo.kg)) : '—'}</div>
          </div>
          <div className="stat">
            <div className="label">Başlangıçtan</div>
            <div className="value">{first && last && first !== last ? signed(num(last.kg) - num(first.kg)) : '—'}</div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Grafik</span>
            <div className="segmented sm">
              {RANGES.map(([days, label]) => (
                <button key={days} type="button" className={range === days ? 'active' : undefined} onClick={() => setRange(days)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {visible.length < 2 ? (
            <div className="empty">Bu aralıkta grafik için en az 2 kayıt gerekiyor.</div>
          ) : (
            <LineChart
              data={visible}
              unit=" kg"
              series={[
                { key: 'kg', name: 'Kilo', color: COLORS.green },
                { key: 'avg', name: '7 gün ort.', color: COLORS.blue, dashed: true },
              ]}
            />
          )}
        </div>

        </div>

        <div className="col">
        <div className="card">
          <div className="card-title">
            <span>Kayıtlar</span>
            <span className="muted">{sorted.length}</span>
          </div>
          {list.length === 0 ? (
            <div className="empty">Henüz kilo kaydı yok.</div>
          ) : (
            <div className="list">
              {shownList.map((w, i) => {
                const prev = list[i + 1];
                return (
                  <div className="item" key={w.date}>
                    <div className="grow">
                      <div className="title num">{fmt(num(w.kg))} kg</div>
                      <div className="meta">{formatDate(w.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                    </div>
                    {prev && <span className="small muted num">{signed(num(w.kg) - num(prev.kg))}</span>}
                    <button className="icon-btn" onClick={() => remove(w.date)} aria-label="Sil">
                      <Icon name="trash" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {!showAll && list.length > LIST_LIMIT && (
            <button className="add-set" onClick={() => setShowAll(true)}>
              Tümünü göster ({list.length})
            </button>
          )}
        </div>
        </div>
      </div>
    </Page>
  );
}

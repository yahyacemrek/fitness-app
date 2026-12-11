import { useMemo, useState } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { useStore } from '../store';
import { Page, Segmented, Bar } from '../components/ui';
import Icon from '../components/Icon';
import LineChart from '../components/LineChart';
import { COLORS } from '../chart';
import { goalEta, goalProgress, MEASURES } from '../body';
import { toInput } from '../training';
import { today, addDays, formatDate, formatShort, num, round1, fmt, signed } from '../utils';

/* Vücut: kilo (hedef ve tahmini varış dahil) ve vücut ölçüleri */
export default function Body() {
  return (
    <Page title="Vücut">
      <Segmented
        items={[
          ['kilo', 'Kilo'],
          ['olculer', 'Ölçüler'],
        ]}
      />
      <Routes>
        <Route index element={<Navigate to="kilo" replace />} />
        <Route path="kilo" element={<WeightTab />} />
        <Route path="olculer" element={<MeasureTab />} />
        <Route path="*" element={<Navigate to="/vucut/kilo" replace />} />
      </Routes>
    </Page>
  );
}

/* ---------------- Kilo ---------------- */
const RANGES = [
  [30, '1 ay'],
  [90, '3 ay'],
  [0, 'Tümü'],
];
const LIST_LIMIT = 15;

function WeightTab() {
  const { data, update } = useStore();
  const [date, setDate] = useState(today());
  const [kg, setKg] = useState('');
  const [range, setRange] = useState(90);
  const [showAll, setShowAll] = useState(false);
  const goalKg = num(data.weightGoal?.kg);

  const sorted = useMemo(() => [...data.weights].sort((a, b) => a.date.localeCompare(b.date)), [data.weights]);

  // Her nokta için son 7 günün (tarihe göre) ortalaması; hedef varsa sabit hedef çizgisi
  const points = useMemo(
    () =>
      sorted.map((w) => {
        const from = addDays(w.date, -6);
        const win = sorted.filter((x) => x.date >= from && x.date <= w.date);
        return {
          date: w.date,
          label: formatShort(w.date),
          kg: num(w.kg),
          avg: round1(win.reduce((t, x) => t + num(x.kg), 0) / win.length),
          ...(goalKg ? { goal: goalKg } : {}),
        };
      }),
    [sorted, goalKg]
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
    <div className="split main-left">
      <div className="col">
        <div className="card">
          <div className="fields3">
            <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Tarih" />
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

        <GoalCard sorted={sorted} />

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
                ...(goalKg ? [{ key: 'goal', name: 'Hedef', color: COLORS.orange, dashed: true }] : []),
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
  );
}

/** Tahmin cümlesi (goalEta sonucundan) */
export function etaText(eta) {
  if (!eta) return '';
  const rate = eta.trend ? `haftada ${signed(eta.trend.perWeek, 2)} kg` : '';
  switch (eta.status) {
    case 'reached':
      return 'Hedefe ulaştın. İstersen yeni bir hedef koy.';
    case 'eta':
      return `Bu hızla (${rate}) ${formatDate(eta.date)} civarında, yaklaşık ${Math.max(1, Math.round(eta.days / 7))} haftada hedefe ulaşırsın.`;
    case 'away':
      return `Son 4 haftada hedeften uzaklaşıyorsun (${rate}).`;
    case 'flat':
      return 'Son 4 haftada kilon hemen hemen sabit; bu hızla tarih tahmin edilemiyor.';
    case 'far':
      return `Bu hızla (${rate}) hedefe ulaşmak 2 yıldan uzun sürer.`;
    default:
      return 'Tahmin için son 4 haftada, en az 10 güne yayılmış 5 kilo kaydı gerekiyor.';
  }
}

/** Hedef kilo: ilerleme ve son 4 haftanın eğilimine göre tahmini varış tarihi */
function GoalCard({ sorted }) {
  const { data, update } = useStore();
  const goal = data.weightGoal;
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const last = sorted.at(-1);
  const eta = goal ? goalEta({ weights: sorted, goalKg: goal.kg, today: today() }) : null;

  const save = () => {
    const kg = num(input);
    if (!kg) return;
    update(() => ({ weightGoal: { kg, startKg: last ? num(last.kg) : kg, date: today() } }));
    setEditing(false);
  };
  const clearGoal = () => {
    if (!confirm('Hedef kilo kaldırılsın mı?')) return;
    update(() => ({ weightGoal: null }));
    setEditing(false);
  };

  if (!goal || editing) {
    return (
      <div className="card">
        <div className="card-title">
          <span>Hedef kilo</span>
          {goal && (
            <button className="btn sm" onClick={() => setEditing(false)}>
              Vazgeç
            </button>
          )}
        </div>
        <div className="row">
          <input inputMode="decimal" placeholder="ör. 78" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} aria-label="Hedef kilo" />
          <button className="btn primary" onClick={save} disabled={!num(input)}>
            Kaydet
          </button>
        </div>
        {goal && (
          <button className="btn sm danger mt" onClick={clearGoal}>
            Hedefi kaldır
          </button>
        )}
        <div className="footnote">Son 4 haftadaki kayıtlarına göre hedefe ne zaman ulaşacağın tahmin edilir.</div>
      </div>
    );
  }

  const need = num(goal.kg) - (last ? num(last.kg) : num(goal.startKg));
  const progress = goalProgress(goal.startKg, last ? last.kg : goal.startKg, goal.kg);
  return (
    <div className="card">
      <div className="card-title">
        <span>Hedef kilo</span>
        <button
          className="link"
          onClick={() => {
            setInput(toInput(num(goal.kg)));
            setEditing(true);
          }}
        >
          Değiştir
        </button>
      </div>
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div className="big">
          {fmt(num(goal.kg))}
          <small>kg</small>
        </div>
        <span className="small muted">
          {eta?.status === 'reached' ? 'Hedeftesin' : `${fmt(Math.abs(need))} kg ${need < 0 ? 'verilecek' : 'alınacak'}`}
        </span>
      </div>
      <div className="mt">
        <Bar value={progress} max={1} />
      </div>
      <div className="row between small muted mt">
        <span>Başlangıç {fmt(num(goal.startKg))} kg</span>
        <span>Şimdi {last ? fmt(num(last.kg)) : '—'} kg</span>
      </div>
      <p className="small mt">{etaText(eta)}</p>
    </div>
  );
}

/* ---------------- Ölçüler ---------------- */
const toForm = (m) => Object.fromEntries(MEASURES.map(([k]) => [k, m && num(m[k]) ? toInput(num(m[k])) : '']));

function MeasureTab() {
  const { data, update } = useStore();
  const sorted = useMemo(() => [...data.measurements].sort((a, b) => a.date.localeCompare(b.date)), [data.measurements]);
  const [date, setDate] = useState(today());
  const [form, setForm] = useState(() => toForm(sorted.find((m) => m.date === today())));
  const [metric, setMetric] = useState('waist');
  const existing = sorted.find((m) => m.date === date);

  // Tarih değişince o günün kaydı (varsa) forma gelir
  const pickDate = (d) => {
    setDate(d);
    setForm(toForm(sorted.find((m) => m.date === d)));
  };
  const save = () => {
    const entry = { date };
    for (const [k] of MEASURES) if (num(form[k]) > 0) entry[k] = num(form[k]);
    if (Object.keys(entry).length === 1) return alert('En az bir ölçü gir.');
    update((d) => ({ measurements: [...d.measurements.filter((m) => m.date !== date), entry] }));
  };
  const remove = (d0) => {
    if (!confirm(`${formatDate(d0, { day: 'numeric', month: 'long' })} ölçüleri silinsin mi?`)) return;
    update((d) => ({ measurements: d.measurements.filter((m) => m.date !== d0) }));
    if (d0 === date) setForm(toForm(null));
  };

  const [, label, unit] = MEASURES.find(([k]) => k === metric);
  const series = sorted.filter((m) => num(m[metric]) > 0).map((m) => ({ date: m.date, label: formatShort(m.date), v: num(m[metric]) }));
  const first = series[0];
  const last = series.at(-1);

  return (
    <div className="split main-left">
      <div className="col">
        <div className="card">
          <div className="card-title">
            <span>Ölçü gir</span>
          </div>
          <div className="stack-sm">
            <input type="date" value={date} max={today()} onChange={(e) => e.target.value && pickDate(e.target.value)} aria-label="Tarih" />
            <div className="grid3">
              {MEASURES.map(([k, l, u]) => (
                <label className="field" key={k}>
                  {l} ({u})
                  <input inputMode="decimal" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          </div>
          <button className="btn primary block mt" onClick={save}>
            {existing ? 'Güncelle' : 'Kaydet'}
          </button>
          <div className="footnote">
            {existing ? 'Bu tarihte kayıt var; kaydedersen güncellenir. ' : ''}Hepsini girmen gerekmez. Ölçüleri hep aynı koşulda al (ör. sabah, aç karnına).
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Gelişim</span>
          </div>
          <div className="chips-row" style={{ marginBottom: 12 }}>
            {MEASURES.map(([k, l]) => (
              <button key={k} type="button" className={'btn sm' + (k === metric ? ' soft' : '')} onClick={() => setMetric(k)}>
                {l}
              </button>
            ))}
          </div>
          {series.length === 0 ? (
            <div className="empty">{label} için kayıt yok.</div>
          ) : (
            <>
              <div className="grid3" style={{ marginBottom: 12 }}>
                <div className="stat">
                  <div className="label">Güncel</div>
                  <div className="value">
                    {fmt(last.v)}
                    <small> {unit}</small>
                  </div>
                </div>
                <div className="stat">
                  <div className="label">Başlangıçtan</div>
                  <div className="value">
                    {series.length > 1 ? signed(last.v - first.v) : '—'}
                    <small> {unit}</small>
                  </div>
                </div>
                <div className="stat">
                  <div className="label">Kayıt</div>
                  <div className="value">{series.length}</div>
                </div>
              </div>
              {series.length >= 2 ? (
                <LineChart data={series} unit={' ' + unit} series={[{ key: 'v', name: label, color: COLORS.green }]} />
              ) : (
                <div className="empty">Grafik için en az 2 kayıt gerekiyor.</div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="col">
        <div className="card">
          <div className="card-title">
            <span>Kayıtlar</span>
            <span className="muted">{sorted.length}</span>
          </div>
          {sorted.length === 0 ? (
            <div className="empty">Henüz ölçü kaydı yok.</div>
          ) : (
            <div className="list">
              {[...sorted].reverse().map((m) => (
                <div className="item" key={m.date}>
                  <div className="grow">
                    <div className="title">{formatDate(m.date, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                    <div className="meta">
                      {MEASURES.filter(([k]) => num(m[k]) > 0)
                        .map(([k, l, u]) => `${l} ${fmt(num(m[k]))}${u === '%' ? '%' : ''}`)
                        .join(' · ')}
                    </div>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => {
                      pickDate(m.date);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-label="Düzenle"
                  >
                    <Icon name="edit" />
                  </button>
                  <button className="icon-btn" onClick={() => remove(m.date)} aria-label="Sil">
                    <Icon name="trash" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

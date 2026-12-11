import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore, goalFor } from '../store';
import { dayNutrition } from '../nutrition';
import { Page, Bar } from '../components/ui';
import Icon from '../components/Icon';
import LineChart from '../components/LineChart';
import { COLORS } from '../chart';
import { goalEta } from '../body';
import { DAYS, today, dayKeyOf, formatDate, formatShort, parseISODate, toISODate, addDays, num, fmt, signed } from '../utils';

const RING = 2 * Math.PI * 52;
const MACROS = [
  ['protein', 'Protein'],
  ['carb', 'Karbonhidrat'],
  ['fat', 'Yağ'],
];

export default function Dashboard() {
  const { data } = useStore();
  const date = today();
  const plan = data.program[dayKeyOf(date)];
  const goal = goalFor(data.calorieGoals, date);
  const { eaten, water } = dayNutrition(data, date);
  const waterGoal = Math.max(1, Math.round(num(data.settings?.waterGoal)) || 8);

  // Bu hafta (Pazartesi–Pazar). Yapılan gün: o gün antrenman kaydı var (bugüne kadar)
  const workoutDays = useMemo(() => new Set(data.workouts.map((w) => w.date)), [data.workouts]);
  const monday = parseISODate(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = DAYS.map((d, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const iso = toISODate(day);
    return { ...d, iso, isToday: iso === date, done: iso <= date && workoutDays.has(iso), planned: data.program[d.key].exercises.length > 0 };
  });
  const doneCount = week.filter((d) => d.done).length;
  const plannedCount = week.filter((d) => d.planned).length;
  const doneToday = workoutDays.has(date);
  const totalSets = plan.exercises.reduce((t, e) => t + (num(e.sets) || 0), 0);

  // Kalori halkası
  const kcalGoal = num(goal?.kcal);
  const over = kcalGoal > 0 && eaten.kcal > kcalGoal;
  const pct = kcalGoal ? Math.min(1, eaten.kcal / kcalGoal) : 0;

  // Kilo
  const weights = useMemo(() => [...data.weights].sort((a, b) => a.date.localeCompare(b.date)), [data.weights]);
  const last = weights.at(-1);
  const weekAgo = last ? weights.filter((w) => w.date <= addDays(last.date, -7)).at(-1) : null;
  const spark = weights.slice(-30).map((w) => ({ label: formatShort(w.date), kg: num(w.kg) }));
  const goalKg = num(data.weightGoal?.kg);
  const eta = goalKg ? goalEta({ weights, goalKg, today: date }) : null;

  return (
    <Page
      title="Bugün"
      eyebrow={formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
      right={
        <Link to="/ayarlar" className="icon-btn" aria-label="Ayarlar">
          <Icon name="settings" />
        </Link>
      }
    >
      <div className="split">
        <div className="col">
        <div className="card">
          {plannedCount === 0 ? (
            <>
              <div className="eyebrow">Antrenman</div>
              <h2>Haftalık programın boş</h2>
              <div className="muted small" style={{ marginTop: 2 }}>Programını yaz, her gün burada hazır gelsin.</div>
              <div className="row mt">
                <Link to="/antrenman/program" className="btn soft grow">Program yaz</Link>
                <Link to="/antrenman/kayit" className="btn grow">Kaydet</Link>
              </div>
            </>
          ) : plan.exercises.length > 0 ? (
            <>
              <div className="eyebrow">Bugünün antrenmanı</div>
              <h2>{plan.name || 'Antrenman'}</h2>
              <div className="muted small" style={{ marginTop: 2 }}>
                {plan.exercises.length} hareket · {totalSets} set
              </div>
              {doneToday ? (
                <div className="row mt">
                  <span className="chip green"><Icon name="check" />Tamamlandı</span>
                  <div className="grow" />
                  <Link to="/antrenman/gecmis" className="link small">Kaydı gör</Link>
                </div>
              ) : (
                <Link to="/antrenman/kayit?yukle=1" className="btn primary block mt">Antrenmana başla</Link>
              )}
            </>
          ) : (
            <>
              <div className="eyebrow">Bugünün antrenmanı</div>
              <h2>Dinlenme günü</h2>
              <div className="row mt">
                {doneToday ? (
                  <span className="chip green"><Icon name="check" />Antrenman kaydedildi</span>
                ) : (
                  <Link to="/antrenman/kayit" className="btn sm">Yine de antrenman kaydet</Link>
                )}
              </div>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>Bu hafta</span>
            <span className="muted num">{doneCount} / {plannedCount || '—'} gün</span>
          </div>
          <div className="week">
            {week.map((d) => (
              <div key={d.key} className={[d.done && 'done', d.planned && 'planned', d.isToday && 'today'].filter(Boolean).join(' ')}>
                <div className="d">{d.short}</div>
                <div className="dot">{d.done && <Icon name="check" />}</div>
              </div>
            ))}
          </div>
        </div>

        </div>

        <div className="col">
        <div className="card">
          <div className="card-title">
            <span>Beslenme</span>
            <Link to="/beslenme/gunluk" className="link">Aç</Link>
          </div>
          <div className="ring-wrap">
            <div className={'ring' + (over ? ' over' : '')}>
              <svg viewBox="0 0 120 120">
                <circle className="track" cx="60" cy="60" r="52" />
                {pct > 0 && <circle className="val" cx="60" cy="60" r="52" strokeDasharray={RING} strokeDashoffset={RING * (1 - pct)} />}
              </svg>
              <div className="center">
                {kcalGoal ? (
                  <>
                    <b>{fmt(Math.abs(kcalGoal - eaten.kcal), 0)}</b>
                    <span>{over ? 'kcal fazla' : 'kcal kaldı'}</span>
                  </>
                ) : (
                  <>
                    <b>{fmt(eaten.kcal, 0)}</b>
                    <span>kcal</span>
                  </>
                )}
              </div>
            </div>
            <div className="macros">
              {MACROS.map(([k, label]) => (
                <div className="macro" key={k}>
                  <div className="row">
                    <span>{label}</span>
                    <span>
                      {fmt(eaten[k], 0)}
                      {num(goal?.[k]) ? ` / ${fmt(num(goal[k]), 0)}` : ''} g
                    </span>
                  </div>
                  <Bar value={eaten[k]} max={num(goal?.[k])} />
                </div>
              ))}
              <div className="macro">
                <div className="row">
                  <span>Su</span>
                  <span>
                    {water} / {waterGoal} bardak
                  </span>
                </div>
                <Bar value={water} max={waterGoal} tone="blue" />
              </div>
            </div>
          </div>
          {!kcalGoal && (
            <div className="footnote">
              Kalori hedefi yok. <Link to="/beslenme/hedef" className="link">Hedef belirle</Link>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>Kilo</span>
            <Link to="/vucut/kilo" className="link">Gir</Link>
          </div>
          {last ? (
            <>
              <div className="row between">
                <div className="big">
                  {fmt(num(last.kg))}
                  <small>kg</small>
                </div>
                {weekAgo ? (
                  <span className="chip">{signed(num(last.kg) - num(weekAgo.kg))} kg · 7 gün</span>
                ) : (
                  <span className="small muted">{formatDate(last.date, { day: 'numeric', month: 'long' })}</span>
                )}
              </div>
              {spark.length >= 2 && (
                <div className="mt">
                  <LineChart data={spark} series={[{ key: 'kg', name: 'Kilo', color: COLORS.green, area: true }]} height={64} axes={false} />
                </div>
              )}
            </>
          ) : (
            <div className="empty">Henüz kilo kaydı yok.</div>
          )}
          {goalKg > 0 && (
            <div className="footnote">
              Hedef {fmt(goalKg)} kg
              {eta?.status === 'eta' && ` · tahmini ${formatDate(eta.date, { day: 'numeric', month: 'long' })}`}
              {eta?.status === 'reached' && ' · ulaşıldı'}
              {eta?.status === 'away' && ' · şu an uzaklaşıyorsun'}
            </div>
          )}
        </div>
        </div>
      </div>
    </Page>
  );
}

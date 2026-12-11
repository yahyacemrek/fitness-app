import { useMemo, useState } from 'react';
import { Route, Routes, useNavigate, useSearchParams, useLocation, Navigate } from 'react-router-dom';
import { useStore } from '../store';
import WorkoutEditor from '../components/WorkoutEditor';
import { Page, Segmented, DayPills, Bar } from '../components/ui';
import GroupPicker from '../components/GroupPicker';
import Icon from '../components/Icon';
import LineChart from '../components/LineChart';
import { COLORS } from '../chart';
import { personalRecords, recordSetKeys, groupSets } from '../training';
import { DAYS, uid, formatDate, formatShort, workoutVolume, num, round1, dayKeyOf, dayLabel, today, textKey, fmt, signed, setText, e1rm, weekStart, addDays } from '../utils';

export default function Workouts() {
  return (
    <Page title="Antrenman">
      <Segmented
        items={[
          ['kayit', 'Kaydet'],
          ['gecmis', 'Geçmiş'],
          ['program', 'Program'],
          ['ilerleme', 'İlerleme'],
        ]}
      />
      <Routes>
        <Route index element={<Navigate to="kayit" replace />} />
        <Route path="kayit" element={<LogTab />} />
        <Route path="gecmis" element={<HistoryTab />} />
        <Route path="program" element={<ProgramTab />} />
        <Route path="ilerleme" element={<ProgressTab />} />
        <Route path="*" element={<Navigate to="/antrenman/kayit" replace />} />
      </Routes>
    </Page>
  );
}

/* ---------------- Yeni kayıt / düzenleme ---------------- */
function LogTab() {
  const { data } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const editId = params.get('id');
  const initial = editId ? data.workouts.find((w) => w.id === editId) : null;

  return (
    <WorkoutEditor
      key={initial ? initial.id : 'new'}
      initial={initial}
      autoLoad={params.get('yukle') === '1'}
      onSaved={(w, records) => navigate('/antrenman/gecmis', { state: { savedId: w.id, records } })}
      onCancel={initial ? () => navigate('/antrenman/gecmis') : undefined}
    />
  );
}

/* ---------------- Geçmiş ---------------- */
const PAGE_SIZE = 20;

function HistoryTab() {
  const { data, update } = useStore();
  const navigate = useNavigate();
  const { state } = useLocation();
  // Az önce kaydedilen antrenman açık gelir; kırılan rekorlar üstte gösterilir
  const [openId, setOpenId] = useState(state?.savedId ?? null);
  const records = state?.records ?? [];
  const prMap = useMemo(() => personalRecords(data.workouts), [data.workouts]);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const list = useMemo(() => {
    const q = textKey(query);
    return [...data.workouts]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((w) => !q || textKey(w.title).includes(q) || w.exercises.some((e) => textKey(e.name).includes(q)));
  }, [data.workouts, query]);

  const remove = (id) => {
    if (!confirm('Bu antrenman silinsin mi?')) return;
    update((d) => ({ workouts: d.workouts.filter((w) => w.id !== id) }));
  };

  return (
    <div className="stack">
      {data.workouts.length > 0 && (
        <input className="limit" type="search" placeholder="Ara: hareket veya antrenman adı" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Ara" />
      )}
      {records.length > 0 && (
        <div className="card pr-banner limit">
          <div className="row between">
            <div className="row" style={{ gap: 8 }}>
              <Icon name="trophy" />
              <b>{records.length > 1 ? 'Yeni rekorlar!' : 'Yeni rekor!'}</b>
            </div>
            <button className="icon-btn" onClick={() => navigate('/antrenman/gecmis', { replace: true })} aria-label="Kapat">
              <Icon name="x" />
            </button>
          </div>
          <div className="stack-sm mt">
            {records.map((r, i) => (
              <div key={i} className="small">
                <b>{r.name}</b>: {r.kind === 'kg' ? `${fmt(r.value)} kg` : `tahmini 1RM ${fmt(r.value)} kg`}{' '}
                <span className="muted">(önceki {fmt(r.previous)} kg)</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {list.length === 0 && (
        <div className="card">
          <div className="empty">{query ? 'Aramaya uyan antrenman yok.' : 'Henüz antrenman kaydı yok.'}</div>
        </div>
      )}
      {list.length > 0 && (
      <div className="card-grid">
      {list.slice(0, limit).map((w) => {
        const open = openId === w.id;
        const totalSets = w.exercises.reduce((t, e) => t + e.sets.length, 0);
        const prKeys = recordSetKeys(prMap.get(w.id));
        return (
          <div className="card" key={w.id}>
            <button className="item-btn" onClick={() => setOpenId(open ? null : w.id)} aria-expanded={open}>
              <div className="grow">
                <div className="title">{w.title || 'Antrenman'}</div>
                <div className="meta">
                  {formatDate(w.date, { weekday: 'short', day: 'numeric', month: 'long' })} · {w.exercises.length} hareket · {totalSets} set
                </div>
              </div>
              {prKeys.size > 0 && (
                <span className="chip pr" aria-label="Rekor var">
                  <Icon name="trophy" />
                </span>
              )}
              <span className="chip green">{fmt(workoutVolume(w), 0)} kg</span>
              <Icon name={open ? 'up' : 'down'} />
            </button>
            {open && (
              <div className="mt">
                {w.exercises.map((e) => (
                  <div className="ex-block" key={e.id}>
                    <div className="small" style={{ fontWeight: 600 }}>{e.name}</div>
                    <div className="setlist">
                      {e.sets.map((s, i) =>
                        prKeys.has(`${e.id}:${i}`) ? (
                          <span className="chip pr" key={i} title="Rekor">
                            <Icon name="trophy" />
                            {setText(s)}
                          </span>
                        ) : (
                          <span className="chip" key={i}>{setText(s)}</span>
                        )
                      )}
                    </div>
                  </div>
                ))}
                {w.note && <p className="note mt">{w.note}</p>}
                <div className="row mt">
                  <button className="btn sm grow" onClick={() => navigate(`/antrenman/kayit?id=${w.id}`)}>
                    <Icon name="edit" />
                    Düzenle
                  </button>
                  <button className="btn sm danger grow" onClick={() => remove(w.id)}>
                    <Icon name="trash" />
                    Sil
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      </div>
      )}
      {list.length > limit && (
        <button className="add-set" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
          Daha fazla göster ({list.length - limit})
        </button>
      )}
    </div>
  );
}

/* ---------------- Program ---------------- */
function ProgramTab() {
  const { data, update } = useStore();
  const [day, setDay] = useState(dayKeyOf(today()));
  const plan = data.program[day];

  const setPlan = (fn) => update((d) => ({ program: { ...d.program, [day]: fn(d.program[day]) } }));
  const setExercise = (id, field, value) =>
    setPlan((p) => ({ ...p, exercises: p.exercises.map((e) => (e.id === id ? { ...e, [field]: value } : e)) }));
  const move = (idx, dir) =>
    setPlan((p) => {
      const j = idx + dir;
      if (j < 0 || j >= p.exercises.length) return p;
      const xs = [...p.exercises];
      [xs[idx], xs[j]] = [xs[j], xs[idx]];
      return { ...p, exercises: xs };
    });
  const remove = (e) => {
    if (e.name.trim() && !confirm(`${e.name} programdan çıkarılsın mı?`)) return;
    setPlan((p) => ({ ...p, exercises: p.exercises.filter((x) => x.id !== e.id) }));
  };
  const copyTo = (target) => {
    if (!target) return;
    if (data.program[target].exercises.length && !confirm(`${dayLabel(target)} programının üzerine yazılsın mı?`)) return;
    update((d) => ({
      program: { ...d.program, [target]: { name: plan.name, exercises: plan.exercises.map((e) => ({ ...e, id: uid() })) } },
    }));
  };

  return (
    <>
      <DayPills value={day} onChange={setDay} has={(k) => data.program[k].exercises.length > 0} />
      <div className="stack narrow">
        <div className="card">
          <label className="field">
            {dayLabel(day)} antrenmanının adı
            <input placeholder="ör. Push, Pull, Bacak" value={plan.name} onChange={(e) => setPlan((p) => ({ ...p, name: e.target.value }))} />
          </label>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Hareketler</span>
            <span className="muted">{plan.exercises.length}</span>
          </div>
          {plan.exercises.length === 0 ? (
            <div className="empty">Bu gün için hareket yok (dinlenme günü).</div>
          ) : (
            <div className="prog-list">
              {plan.exercises.map((e, i) => (
                <div className="prog-ex" key={e.id}>
                  <div className="row" style={{ gap: 4 }}>
                    <input placeholder="Hareket adı" value={e.name} onChange={(ev) => setExercise(e.id, 'name', ev.target.value)} aria-label="Hareket adı" />
                    <button className="icon-btn" onClick={() => remove(e)} aria-label="Hareketi çıkar">
                      <Icon name="trash" />
                    </button>
                  </div>
                  {e.name.trim() && (
                    <div className="ex-meta">
                      <GroupPicker name={e.name} />
                    </div>
                  )}
                  <div className="target">
                    <input
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={e.sets}
                      onChange={(ev) => setExercise(e.id, 'sets', ev.target.value)}
                      aria-label="Hedef set sayısı"
                    />
                    <span>set ×</span>
                    <input className="reps" placeholder="8-12" value={e.reps} onChange={(ev) => setExercise(e.id, 'reps', ev.target.value)} aria-label="Hedef tekrar" />
                    <div className="grow" />
                    <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı taşı">
                      <Icon name="up" />
                    </button>
                    <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === plan.exercises.length - 1} aria-label="Aşağı taşı">
                      <Icon name="down" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button
            className="add-set"
            onClick={() => setPlan((p) => ({ ...p, exercises: [...p.exercises, { id: uid(), name: '', sets: 3, reps: '10' }] }))}
          >
            + Hareket ekle
          </button>
        </div>

        <select value="" onChange={(e) => copyTo(e.target.value)} aria-label="Bu günü kopyala">
          <option value="">Bu günü başka bir güne kopyala…</option>
          {DAYS.filter((d) => d.key !== day).map((d) => (
            <option key={d.key} value={d.key}>
              → {d.label}
            </option>
          ))}
        </select>
        <p className="hint">Değişiklikler otomatik kaydedilir. Kaydet sekmesinde "Programdan yükle" ile günün programı tek dokunuşla gelir.</p>
      </div>
    </>
  );
}

/* ---------------- İlerleme ---------------- */
function ProgressTab() {
  const { data } = useStore();
  // Aynı hareketin farklı yazımları ("Bench Press" / "bench press") tek hareket; listede en son kullanılan yazım görünür
  const names = useMemo(() => {
    const m = new Map();
    [...data.workouts]
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((w) => w.exercises.forEach((e) => e.name?.trim() && m.set(textKey(e.name), e.name.trim())));
    return [...m].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, 'tr'));
  }, [data.workouts]);
  const [selected, setSelected] = useState('');
  const key = names.some((n) => n.key === selected) ? selected : names[0]?.key ?? '';

  const points = useMemo(
    () =>
      [...data.workouts]
        .sort((a, b) => a.date.localeCompare(b.date))
        .flatMap((w) => {
          // Aynı antrenmanda hareket iki kez girildiyse setleri birlikte sayılır
          const sets = w.exercises.filter((e) => textKey(e.name) === key).flatMap((e) => e.sets);
          if (!sets.length) return [];
          const maxKg = Math.max(...sets.map((s) => num(s.kg)));
          const volume = sets.reduce((t, s) => t + num(s.kg) * num(s.reps), 0);
          const best1rm = Math.max(...sets.map(e1rm));
          return [{ id: w.id, date: w.date, label: formatShort(w.date), maxKg, volume: Math.round(volume), e1rm: round1(best1rm), sets }];
        }),
    [data.workouts, key]
  );

  const prMap = useMemo(() => personalRecords(data.workouts), [data.workouts]);

  if (!names.length) {
    return (
      <div className="card">
        <div className="empty">İlerleme görmek için önce antrenman kaydet.</div>
      </div>
    );
  }

  const best = points.reduce((m, p) => (p.maxKg > m ? p.maxKg : m), 0);
  const first = points[0];
  const last = points.at(-1);

  return (
    <div className="stack">
      <MuscleGroups />

      <select className="limit" value={key} onChange={(e) => setSelected(e.target.value)} aria-label="Hareket">
        {names.map((n) => (
          <option key={n.key} value={n.key}>
            {n.label}
          </option>
        ))}
      </select>

      <div className="grid3">
        <div className="stat">
          <div className="label">En yüksek</div>
          <div className="value">{fmt(best)}<small> kg</small></div>
        </div>
        <div className="stat">
          <div className="label">Tahmini 1RM</div>
          <div className="value">{last ? fmt(last.e1rm) : '—'}<small> kg</small></div>
        </div>
        <div className="stat">
          <div className="label">Değişim</div>
          <div className="value">{points.length > 1 ? signed(last.maxKg - first.maxKg) : '—'}<small> kg</small></div>
        </div>
      </div>

      <div className="split main-left">
      <div className="col">
      <div className="card">
        <div className="card-title">
          <span>Gelişim</span>
          <span className="muted">{points.length} seans</span>
        </div>
        {points.length < 2 ? (
          <div className="empty">Grafik için bu hareketten en az 2 seans gerekiyor.</div>
        ) : (
          <LineChart
            data={points}
            unit=" kg"
            minSpan={5}
            series={[
              { key: 'maxKg', name: 'Max', color: COLORS.green },
              { key: 'e1rm', name: 'Tahmini 1RM', color: COLORS.blue, dashed: true },
            ]}
          />
        )}
        <div className="footnote">Tahmini 1RM (Epley formülü): RIR girdiğin setlerde, yapabileceğin tekrar sayısı (tekrar + RIR) kullanılır.</div>
      </div>
      </div>

      <div className="col">
      <div className="card">
        <div className="card-title">
          <span>Seanslar</span>
        </div>
        <div className="list">
          {[...points].reverse().map((p) => (
            <div className="item" key={p.id} style={{ display: 'block' }}>
              <div className="row between">
                <span className="title">
                  {formatDate(p.date, { day: 'numeric', month: 'long', year: 'numeric' })}
                  {prMap.get(p.id)?.some((r) => textKey(r.name) === key) && (
                    <span className="chip pr" style={{ marginLeft: 8 }} title="Rekor">
                      <Icon name="trophy" />
                      Rekor
                    </span>
                  )}
                </span>
                <span className="small muted num">{fmt(p.volume, 0)} kg hacim</span>
              </div>
              <div className="setlist">
                {p.sets.map((s, i) => (
                  <span className="chip" key={i}>{setText(s)}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}

/* ---------------- Kas grubu başına haftalık set ---------------- */
function MuscleGroups() {
  const { data } = useStore();
  const [weekOffset, setWeekOffset] = useState(0); // 0: bu hafta, -1: geçen hafta
  const from = addDays(weekStart(today()), weekOffset * 7);
  const groups = groupSets(data.workouts, data.exerciseGroups, from, addDays(from, 6));
  const max = Math.max(20, ...groups.map((g) => g.sets));

  return (
    <div className="card narrow">
      <div className="card-title">
        <span>Kas grubu başına set</span>
        <div className="segmented sm">
          <button type="button" className={weekOffset === 0 ? 'active' : undefined} onClick={() => setWeekOffset(0)}>
            Bu hafta
          </button>
          <button type="button" className={weekOffset === -1 ? 'active' : undefined} onClick={() => setWeekOffset(-1)}>
            Geçen hafta
          </button>
        </div>
      </div>
      {groups.length === 0 ? (
        <div className="empty">{weekOffset === 0 ? 'Bu hafta henüz set yok.' : 'Geçen hafta set yok.'}</div>
      ) : (
        <div className="hbars">
          {groups.map((g) => (
            <div className="hbar" key={g.group}>
              <span>{g.label}</span>
              <Bar value={g.sets} max={max} />
              <span className="n">{g.sets}</span>
            </div>
          ))}
        </div>
      )}
      <div className="footnote">
        Yaygın öneri: kas grubu başına haftada 10–20 set. Grup addan tahmin edilir; yanlışsa Program'da ya da kayıt ekranında hareketin altındaki etiketten düzelt.
      </div>
    </div>
  );
}

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import Icon from './Icon';
import GroupPicker from './GroupPicker';
import { personalRecords, stepValue, toInput } from '../training';
import { uid, today, dayKeyOf, dayLabel, num, formatDate, textKey, setText, hasRir } from '../utils';

const DRAFT_KEY = 'fittakip-taslak';
const RIR_CHOICES = [0, 1, 2, 3, 4, 5];
const emptySet = (kg = '', reps = '') => ({ kg, reps, rir: '' });

const readDraft = () => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return d && Array.isArray(d.exercises) ? d : null;
  } catch {
    return null;
  }
};

/** Bir hareketin son kaydedilmiş setleri (kg önerisi ve "Önceki" satırı için) */
const lastSetsFor = (workouts, name, beforeDate) => {
  const key = textKey(name);
  const sorted = [...workouts].filter((w) => w.date <= beforeDate).sort((a, b) => b.date.localeCompare(a.date));
  for (const w of sorted) {
    const ex = w.exercises.find((e) => textKey(e.name) === key);
    if (ex && ex.sets.length) return { date: w.date, sets: ex.sets };
  }
  return null;
};

/** Programdaki hedef tekrar "10" ise kutuya yazılır; "8-12" gibi aralıksa yalnızca soluk ipucu olur */
const repsFromTarget = (target) => {
  const t = String(target ?? '').trim();
  return /^\d+$/.test(t) ? t : '';
};

/** Günün programından hareket listesi; kg son antrenmandan önerilir */
const fromProgram = (planDay, workouts, date) =>
  planDay.exercises
    .filter((pe) => pe.name?.trim())
    .map((pe) => {
      const last = lastSetsFor(workouts, pe.name, date);
      const count = Math.max(1, num(pe.sets) || 3);
      return {
        id: uid(),
        name: pe.name.trim(),
        target: String(pe.reps ?? '').trim(),
        sets: Array.from({ length: count }, (_, i) => emptySet(last?.sets[i]?.kg ?? last?.sets.at(-1)?.kg ?? '', repsFromTarget(pe.reps))),
      };
    });

/** Boş kutu boş kalır; dolu olan sayıya çevrilir ("62,5" → "62.5") */
const clean = (v) => (String(v ?? '').trim() === '' ? '' : String(num(v)));

/**
 * Antrenman kaydı. Yeni kayıt yazılırken taslak bu cihazda otomatik saklanır:
 * sekme değiştirmek ya da uygulamayı kapatmak girilenleri silmez.
 */
export default function WorkoutEditor({ initial, autoLoad, onSaved, onCancel }) {
  const { data, update } = useStore();
  const others = useMemo(() => data.workouts.filter((w) => w.id !== initial?.id), [data.workouts, initial?.id]);

  const [start] = useState(() => {
    if (initial) return { date: initial.date, title: initial.title ?? '', note: initial.note ?? '', exercises: structuredClone(initial.exercises) };
    const draft = readDraft();
    if (draft?.exercises.length) return draft;
    const date = draft?.date ?? today();
    const planDay = data.program[dayKeyOf(date)];
    if (autoLoad && planDay.exercises.length)
      return { date, title: planDay.name ?? '', note: '', exercises: fromProgram(planDay, data.workouts, date) };
    return { date, title: draft?.title ?? '', note: draft?.note ?? '', exercises: [] };
  });
  const [date, setDate] = useState(start.date);
  const [title, setTitle] = useState(start.title);
  const [note, setNote] = useState(start.note);
  const [exercises, setExercises] = useState(start.exercises);
  const [focusId, setFocusId] = useState(null);
  // Hızlı giriş şeridi açık olan set: { exId, i }
  const [active, setActive] = useState(null);
  const kgStep = num(data.settings?.kgStep) || 2.5;

  const dayKey = dayKeyOf(date);
  const planDay = data.program[dayKey];
  const hasContent = exercises.length > 0 || title.trim() !== '' || note.trim() !== '';

  // Yeni kayıtta taslağı sakla
  useEffect(() => {
    if (initial) return;
    if (hasContent) localStorage.setItem(DRAFT_KEY, JSON.stringify({ date, title, note, exercises }));
    else localStorage.removeItem(DRAFT_KEY);
  }, [initial, hasContent, date, title, note, exercises]);

  // Yeni eklenen hareketi görünür yap
  useEffect(() => {
    if (!focusId) return;
    const el = document.getElementById('ex-' + focusId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.querySelector('input')?.focus({ preventScroll: true });
  }, [focusId]);

  // Hareket adı önerileri: aynı hareketin farklı yazımları tek satır (en son kullanılan yazım)
  const knownNames = useMemo(() => {
    const m = new Map();
    const add = (name) => name?.trim() && m.set(textKey(name), name.trim());
    Object.values(data.program).forEach((d) => d.exercises.forEach((e) => add(e.name)));
    [...data.workouts].sort((a, b) => a.date.localeCompare(b.date)).forEach((w) => w.exercises.forEach((e) => add(e.name)));
    return [...m.values()].sort((a, b) => a.localeCompare(b, 'tr'));
  }, [data]);

  const loadFromProgram = () => {
    if (!planDay.exercises.length) return;
    if (exercises.length && !confirm('Mevcut hareketler programla değiştirilsin mi?')) return;
    setTitle(planDay.name || title);
    setExercises(fromProgram(planDay, others, date));
  };

  const setEx = (id, fn) => setExercises((xs) => xs.map((e) => (e.id === id ? fn(e) : e)));
  const addExercise = () => {
    const id = uid();
    setExercises((xs) => [...xs, { id, name: '', sets: [emptySet()] }]);
    setFocusId(id);
  };
  const removeExercise = (ex) => {
    const filled = ex.sets.some((s) => String(s.kg).trim() || String(s.reps).trim());
    if (filled && !confirm(`${ex.name || 'Bu hareket'} silinsin mi?`)) return;
    setExercises((xs) => xs.filter((e) => e.id !== ex.id));
  };
  const moveExercise = (idx, dir) =>
    setExercises((xs) => {
      const j = idx + dir;
      if (j < 0 || j >= xs.length) return xs;
      const copy = [...xs];
      [copy[idx], copy[j]] = [copy[j], copy[idx]];
      return copy;
    });

  // Yeni set öncekinin kg ve tekrarıyla gelir ve hızlı giriş şeridi onda açılır
  const addSet = (id) => {
    const ex = exercises.find((e) => e.id === id);
    setEx(id, (e) => {
      const last = e.sets.at(-1);
      return { ...e, sets: [...e.sets, emptySet(last?.kg ?? '', last?.reps ?? '')] };
    });
    if (ex) setActive({ exId: id, i: ex.sets.length });
  };
  const updateSet = (id, i, field, value) =>
    setEx(id, (e) => ({ ...e, sets: e.sets.map((s, k) => (k === i ? { ...s, [field]: value } : s)) }));
  const removeSet = (id, i) => {
    setEx(id, (e) => ({ ...e, sets: e.sets.filter((_, k) => k !== i) }));
    if (active?.exId === id) setActive(null);
  };

  // Hızlı giriş: kutu boşsa bir önceki setten, o da yoksa önceki seanstan / program hedefinden başlar
  const step = (ex, i, field, delta) => {
    const prevSet = ex.sets[i - 1];
    const lastSession = ex.name.trim() ? lastSetsFor(others, ex.name, date) : null;
    const fallback =
      field === 'kg'
        ? prevSet?.kg || lastSession?.sets[i]?.kg || lastSession?.sets.at(-1)?.kg || 0
        : prevSet?.reps || repsFromTarget(ex.target) || lastSession?.sets[i]?.reps || 0;
    updateSet(ex.id, i, field, stepValue(ex.sets[i][field], delta, fallback));
  };
  // RIR seçimi; aynı değere tekrar dokununca temizlenir
  const setRir = (id, i, n) =>
    setEx(id, (e) => ({
      ...e,
      sets: e.sets.map((s, k) => (k === i ? { ...s, rir: hasRir(s) && num(s.rir) === n ? '' : String(n) } : s)),
    }));

  const discard = () => {
    if (!confirm('Girdiğin hareketler silinsin mi?')) return;
    setTitle('');
    setNote('');
    setExercises([]);
  };

  const save = () => {
    const cleaned = exercises
      .filter((e) => e.name.trim())
      .map((e) => ({
        id: e.id,
        name: e.name.trim(),
        sets: e.sets
          .filter((s) => clean(s.kg) !== '' || clean(s.reps) !== '')
          .map((s) => ({ kg: clean(s.kg), reps: clean(s.reps), ...(hasRir(s) ? { rir: clean(s.rir) } : {}) })),
      }))
      .filter((e) => e.sets.length);
    if (!cleaned.length) {
      alert('En az bir hareket için ağırlık veya tekrar gir.');
      return;
    }
    const workout = { id: initial?.id ?? uid(), date, title: title.trim(), note: note.trim(), exercises: cleaned };
    const withThis = (list) => (initial?.id ? list.map((w) => (w.id === initial.id ? workout : w)) : [...list, workout]);
    update((d) => ({ workouts: withThis(d.workouts) }));
    if (!initial) localStorage.removeItem(DRAFT_KEY);
    // Bu antrenmanda kırılan rekorlar (Geçmiş ekranında gösterilir)
    const records = personalRecords(withThis(data.workouts)).get(workout.id) ?? [];
    onSaved?.(workout, records);
  };

  return (
    <>
      <div className="stack">
        {initial ? (
          <div className="row between small narrow">
            <span className="muted">Kayıt düzenleniyor</span>
            {onCancel && <button className="btn sm" onClick={onCancel}>Vazgeç</button>}
          </div>
        ) : (
          exercises.length > 0 && (
            <div className="row between small narrow">
              <span className="faint">Taslak bu cihazda saklanıyor</span>
              <button className="btn sm" onClick={discard}>Temizle</button>
            </div>
          )
        )}

        <div className="fields narrow">
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Tarih" />
          <input placeholder="Antrenman adı" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Antrenman adı" />
        </div>

        {exercises.length === 0 && (
          <div className="card narrow">
            {planDay.exercises.length > 0 ? (
              <>
                <div className="eyebrow">{dayLabel(dayKey)} programı</div>
                <h2>{planDay.name || 'Antrenman'}</h2>
                <div className="muted small" style={{ marginTop: 2 }}>{planDay.exercises.length} hareket</div>
                <button className="btn soft block mt" onClick={loadFromProgram}>
                  <Icon name="clipboard" />
                  Programdan yükle
                </button>
              </>
            ) : (
              <div className="empty">{dayLabel(dayKey)} için programda hareket yok. Alttaki "Hareket" düğmesiyle başla.</div>
            )}
          </div>
        )}

        <datalist id="exercise-names">
          {knownNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>

        {exercises.length > 0 && (
        <div className="card-grid">
        {exercises.map((ex, idx) => {
          const last = ex.name.trim() ? lastSetsFor(others, ex.name, date) : null;
          return (
            <div className="exercise" key={ex.id} id={'ex-' + ex.id}>
              <div className="exercise-head">
                <input
                  list="exercise-names"
                  placeholder="Hareket adı (ör. Bench Press)"
                  value={ex.name}
                  onChange={(e) => setEx(ex.id, (x) => ({ ...x, name: e.target.value }))}
                  aria-label="Hareket adı"
                />
                <button className="icon-btn" onClick={() => moveExercise(idx, -1)} disabled={idx === 0} aria-label="Yukarı taşı">
                  <Icon name="up" />
                </button>
                <button className="icon-btn" onClick={() => moveExercise(idx, 1)} disabled={idx === exercises.length - 1} aria-label="Aşağı taşı">
                  <Icon name="down" />
                </button>
                <button className="icon-btn" onClick={() => removeExercise(ex)} aria-label="Hareketi sil">
                  <Icon name="trash" />
                </button>
              </div>
              {(ex.name.trim() || last) && (
                <div className="ex-meta">
                  <GroupPicker name={ex.name} />
                  {last && (
                    <span className="prev">
                      Önceki · {formatDate(last.date, { day: 'numeric', month: 'short' })}: {last.sets.map(setText).join(' · ')}
                    </span>
                  )}
                </div>
              )}
              {ex.sets.length > 0 && (
                <div className="sets">
                  <div className="h">Set</div>
                  <div className="h">Kg</div>
                  <div className="h">Tekrar</div>
                  <div className="h">RIR</div>
                  <div />
                  {ex.sets.map((s, i) => {
                    const isActive = active?.exId === ex.id && active?.i === i;
                    return (
                    <Fragment key={i}>
                      <button
                        type="button"
                        className={'no' + (isActive ? ' active' : '')}
                        onClick={() => setActive(isActive ? null : { exId: ex.id, i })}
                        aria-expanded={isActive}
                        aria-label={`${i + 1}. set: hızlı giriş`}
                      >
                        {i + 1}
                      </button>
                      <input
                        inputMode="decimal"
                        placeholder="kg"
                        value={s.kg}
                        onChange={(e) => updateSet(ex.id, i, 'kg', e.target.value)}
                        aria-label={`${i + 1}. set ağırlık`}
                      />
                      <input
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder={ex.target || 'tekrar'}
                        value={s.reps}
                        onChange={(e) => updateSet(ex.id, i, 'reps', e.target.value)}
                        aria-label={`${i + 1}. set tekrar`}
                      />
                      <input
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="–"
                        value={s.rir ?? ''}
                        onChange={(e) => updateSet(ex.id, i, 'rir', e.target.value)}
                        aria-label={`${i + 1}. set RIR (daha kaç tekrar yapılabilirdi)`}
                      />
                      <button className="icon-btn" onClick={() => removeSet(ex.id, i)} aria-label={`${i + 1}. seti sil`}>
                        <Icon name="x" />
                      </button>
                      {isActive && (
                        <div className="stepper">
                          <div className="step">
                            <span>Kg</span>
                            <button type="button" onClick={() => step(ex, i, 'kg', -kgStep)}>−{toInput(kgStep)}</button>
                            <button type="button" onClick={() => step(ex, i, 'kg', kgStep)}>+{toInput(kgStep)}</button>
                          </div>
                          <div className="step">
                            <span>Tekrar</span>
                            <button type="button" onClick={() => step(ex, i, 'reps', -1)}>−1</button>
                            <button type="button" onClick={() => step(ex, i, 'reps', 1)}>+1</button>
                          </div>
                          <div className="step rir">
                            <span>RIR</span>
                            {RIR_CHOICES.map((n) => (
                              <button key={n} type="button" className={hasRir(s) && num(s.rir) === n ? 'on' : undefined} onClick={() => setRir(ex.id, i, n)}>
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </Fragment>
                    );
                  })}
                </div>
              )}
              <button className="add-set" onClick={() => addSet(ex.id)}>
                + Set ekle
              </button>
            </div>
          );
        })}
        </div>
        )}

        {exercises.length > 0 && (
          <div className="hint">RIR: Seti bitirdiğinde daha kaç tekrar yapabilirdin? 0 = son tekrardı, daha yapamazdım. Boş bırakabilirsin.</div>
        )}

        <textarea className="narrow" placeholder="Not (isteğe bağlı): enerji, ağrı, vs." value={note} onChange={(e) => setNote(e.target.value)} aria-label="Not" />

        <div className="action-spacer" />
      </div>

      <div className="action-bar">
        <div className="row">
          <button className="btn" onClick={addExercise}>
            <Icon name="plus" />
            Hareket
          </button>
          <button className="btn primary grow" onClick={save}>
            {initial ? 'Değişiklikleri kaydet' : 'Antrenmanı kaydet'}
          </button>
        </div>
      </div>
    </>
  );
}

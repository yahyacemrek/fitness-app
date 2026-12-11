import { useState } from 'react';
import { Route, Routes, Navigate, Link } from 'react-router-dom';
import { useStore, goalFor } from '../store';
import { dayNutrition, withLog, toggleEaten, setWater, weekKcal, findFood, fillFromFood, isBlankFood, learnFoods, scaleFood } from '../nutrition';
import { Page, Segmented, DayPills, Bar } from '../components/ui';
import Icon from '../components/Icon';
import BarChart from '../components/BarChart';
import { DAYS, uid, today, dayKeyOf, dayLabel, formatDate, num, fmt, signed, sumMacros, addDays, textKey, weekStart } from '../utils';

const MACRO_FIELDS = [
  ['kcal', 'kcal'],
  ['protein', 'Prot.'],
  ['carb', 'Karb.'],
  ['fat', 'Yağ'],
];

export default function Nutrition() {
  return (
    <Page title="Beslenme">
      <Segmented
        items={[
          ['gunluk', 'Günlük'],
          ['program', 'Program'],
          ['hedef', 'Hedef'],
          ['yiyecekler', 'Yiyecekler'],
        ]}
      />
      <Routes>
        <Route index element={<Navigate to="gunluk" replace />} />
        <Route path="gunluk" element={<DailyTab />} />
        <Route path="program" element={<MealPlanTab />} />
        <Route path="hedef" element={<GoalTab />} />
        <Route path="yiyecekler" element={<FoodsTab />} />
        <Route path="*" element={<Navigate to="/beslenme/gunluk" replace />} />
      </Routes>
    </Page>
  );
}

/* ---------- Ortak: yiyecek satırları (telefonda da makrolar girilebilir) ---------- */
const emptyFood = () => ({ id: uid(), name: '', kcal: '', protein: '', carb: '', fat: '' });

/** Yiyecek adı önerileri (kütüphane). Sekme başına bir kez konur. */
function FoodList() {
  const { data } = useStore();
  return (
    <datalist id="food-library">
      {data.foods.map((f) => (
        <option key={f.id} value={f.name} />
      ))}
    </datalist>
  );
}

/**
 * Yiyecek satırları. Kütüphanedeki bir adı yazınca değerler dolar; 100 g'lık yiyecekte gram kutusu
 * açılır ve değerler grama göre hesaplanır. Kalorisi girilip satırdan çıkılan yeni yiyecek kütüphaneye eklenir.
 */
function FoodEditor({ items, onChange }) {
  const { data, update } = useStore();
  const foods = data.foods;
  const patch = (id, p) => onChange(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const replace = (id, next) => onChange(items.map((i) => (i.id === id ? next : i)));

  const setName = (item, name) => {
    const food = findFood(foods, name);
    // Boş satır ya da daha önce kütüphaneden dolmuş satır: yeni seçilen yiyecekle doldur
    if (food && (isBlankFood(item) || item.foodId)) return replace(item.id, fillFromFood({ ...item, name }, food));
    // Ad kütüphanedeki yiyecekten uzaklaştı: bağ kopar, değerler kalır
    if (item.foodId) {
      const { foodId: _f, grams: _g, ...rest } = item;
      return replace(item.id, { ...rest, name });
    }
    patch(item.id, { name });
  };
  const setGrams = (item, grams) => {
    const food = foods.find((f) => f.id === item.foodId);
    patch(item.id, food?.unit === '100g' ? { grams, ...scaleFood(food, grams) } : { grams });
  };
  const learn = (item) => {
    const next = learnFoods(foods, [item]);
    if (next !== foods) update(() => ({ foods: next }));
  };

  return (
    <div className="foods">
      {items.length > 0 && (
        <div className="food-labels">
          {MACRO_FIELDS.map(([k, label]) => (
            <span key={k}>{label}</span>
          ))}
          <span />
        </div>
      )}
      {items.map((i) => {
        const hasGrams = i.grams !== undefined;
        return (
          <div
            className={'food' + (hasGrams ? ' has-g' : '')}
            key={i.id}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) learn(i);
            }}
          >
            <input
              className="fname"
              list="food-library"
              placeholder="Yiyecek ve miktar (ör. 3 yumurta)"
              value={i.name}
              onChange={(e) => setName(i, e.target.value)}
              aria-label="Yiyecek"
            />
            {hasGrams && (
              <label className="g-wrap">
                <input inputMode="numeric" pattern="[0-9]*" value={i.grams} onChange={(e) => setGrams(i, e.target.value)} aria-label="Gram" />
                <span>g</span>
              </label>
            )}
            <button className="icon-btn" onClick={() => onChange(items.filter((x) => x.id !== i.id))} aria-label="Yiyeceği sil">
              <Icon name="x" />
            </button>
            {MACRO_FIELDS.map(([k, label]) => (
              <input
                key={k}
                className="m"
                inputMode="decimal"
                placeholder={k === 'kcal' ? '0' : 'g'}
                value={i[k]}
                onChange={(e) => patch(i.id, { [k]: e.target.value })}
                aria-label={label}
              />
            ))}
          </div>
        );
      })}
      <button className="add-set" onClick={() => onChange([...items, emptyFood()])}>
        + Yiyecek ekle
      </button>
    </div>
  );
}

/** Yiyecek adı; gramı varsa yanında */
const FoodName = ({ item }) => (
  <>
    {item.name || '—'}
    {item.grams ? <span className="faint"> · {item.grams} g</span> : null}
  </>
);

/** Su bardağı simgesi (dolu/boş CSS ile) */
const Glass = () => (
  <svg viewBox="0 0 24 30" aria-hidden="true">
    <path className="water" d="M6.3 12h11.4l-1.1 13.3a1.8 1.8 0 0 1-1.8 1.7H9.2a1.8 1.8 0 0 1-1.8-1.7z" />
    <path className="outline" d="M4 4h16l-1.8 21.4a2 2 0 0 1-2 1.8H7.8a2 2 0 0 1-2-1.8z" />
  </svg>
);

/** Su takibi: bardağa dokununca o bardağa kadar dolar; son dolu bardağa dokununca bir azalır */
function WaterCard({ water, onChange }) {
  const { data } = useStore();
  const goal = Math.max(1, Math.round(num(data.settings?.waterGoal)) || 8);
  const ml = num(data.settings?.glassMl) || 250;
  const count = Math.max(goal, water);
  return (
    <div className="card m-first">
      <div className="card-title">
        <span>Su</span>
        <span className="muted num">
          {water} / {goal} bardak · {fmt((water * ml) / 1000, 2)} L
        </span>
      </div>
      <div className="glasses">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            className={'glass' + (i < water ? ' full' : '')}
            onClick={() => onChange(i + 1 === water ? i : i + 1)}
            aria-label={`${i + 1}. bardak`}
          >
            <Glass />
          </button>
        ))}
        {water >= goal && (
          <button type="button" className="glass add" onClick={() => onChange(water + 1)} aria-label="Bir bardak daha">
            <Glass />
          </button>
        )}
      </div>
    </div>
  );
}

/** Kalori + makro özeti (Günlük ve Program) */
function Summary({ m, goal, eyebrow, className = '' }) {
  const kcalGoal = num(goal?.kcal);
  const over = kcalGoal > 0 && m.kcal > kcalGoal;
  return (
    <div className={('card ' + className).trim()}>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div className="big">
          {fmt(m.kcal, 0)}
          <small>{kcalGoal ? `/ ${fmt(kcalGoal, 0)} kcal` : 'kcal'}</small>
        </div>
        {kcalGoal > 0 && (
          <span className={'small ' + (over ? 'warn' : 'muted')}>
            {over ? `${fmt(m.kcal - kcalGoal, 0)} fazla` : `${fmt(kcalGoal - m.kcal, 0)} kaldı`}
          </span>
        )}
      </div>
      <div className="mt">
        <Bar value={m.kcal} max={kcalGoal} />
      </div>
      <div className="row small muted mt" style={{ gap: 16, flexWrap: 'wrap' }}>
        {[
          ['P', 'protein'],
          ['K', 'carb'],
          ['Y', 'fat'],
        ].map(([label, k]) => (
          <span key={k}>
            {label} <b style={{ color: 'var(--text)' }}>{fmt(m[k], 0)}</b>
            {num(goal?.[k]) ? `/${fmt(num(goal[k]), 0)}` : ''} g
          </span>
        ))}
      </div>
      {!kcalGoal && (
        <div className="footnote">
          Kalori hedefi yok. <Link to="/beslenme/hedef" className="link">Hedef belirle</Link>
        </div>
      )}
    </div>
  );
}

/* ---------- Günlük ---------- */
function DailyTab() {
  const { data, update } = useStore();
  const [date, setDate] = useState(today());
  const dayKey = dayKeyOf(date);
  const { log, meals, orphans, eaten, water } = dayNutrition(data, date);
  const goal = goalFor(data.calorieGoals, date);

  // Seçili günün haftası (Pazartesi–Pazar); çubuğa dokununca o güne gidilir
  const week = weekKcal(data, date);
  const withData = week.filter((d) => d.hasData);
  const avg = withData.length ? withData.reduce((t, d) => t + d.kcal, 0) / withData.length : 0;
  const weekTitle =
    weekStart(date) === weekStart(today())
      ? 'Bu hafta'
      : `${formatDate(week[0].date, { day: 'numeric', month: 'short' })} – ${formatDate(week[6].date, { day: 'numeric', month: 'short' })}`;

  const setLog = (fn) => update((d) => ({ dailyLogs: withLog(d.dailyLogs, date, fn) }));
  const toggle = (item, mealName) => setLog((l) => toggleEaten(l, item, mealName));

  // İşaretlendikten sonra programda değeri değişen yiyecekler: işaretlendiği andaki değer sayılır
  const changed = new Set(
    meals
      .flatMap((m) => m.items)
      .filter((i) => log.eaten[i.id] && MACRO_FIELDS.some(([k]) => num(log.eaten[i.id][k]) !== num(i[k])))
      .map((i) => i.id)
  );

  return (
    <div className="stack">
      <div className="limit stack-sm">
      <div className="date-nav">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Önceki gün">
          <Icon name="left" />
        </button>
        <label className="date-pick">
          {date === today() ? 'Bugün · ' : ''}
          {formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Tarih seç" />
        </label>
        <button className="icon-btn" onClick={() => setDate(addDays(date, 1))} aria-label="Sonraki gün">
          <Icon name="right" />
        </button>
      </div>
      {date !== today() && (
        <button className="btn sm" style={{ alignSelf: 'center' }} onClick={() => setDate(today())}>
          Bugüne dön
        </button>
      )}
      </div>

      {/* Bilgisayarda: solda öğünler, sağda özet + program dışı. Telefonda özet en üstte. */}
      <div className="split main-left">
      <div className="col">
      <div className="card">
        {meals.length === 0 && orphans.length === 0 ? (
          <div className="empty">
            {dayLabel(dayKey)} için beslenme programı yok. <Link to="/beslenme/program">Program yaz</Link>
          </div>
        ) : (
          <>
            {meals.map((m) => (
              <div className="meal" key={m.id}>
                <div className="meal-head">
                  <span>{m.name || 'Öğün'}</span>
                  <span>{fmt(sumMacros(m.items).kcal, 0)} kcal</span>
                </div>
                {m.items.map((i) => {
                  const snap = log.eaten[i.id];
                  const shown = snap ?? i;
                  return (
                    <label key={i.id} className={'check' + (snap ? ' done' : '')}>
                      <input type="checkbox" checked={!!snap} onChange={() => toggle(i, m.name)} />
                      <span className="name">
                        <FoodName item={i} />
                      </span>
                      <span className="kcal">
                        {fmt(num(shown.kcal), 0)} kcal{changed.has(i.id) ? '*' : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
            {orphans.length > 0 && (
              <div className="meal">
                <div className="meal-head">
                  <span>Programda artık yok</span>
                  <span>{fmt(sumMacros(orphans).kcal, 0)} kcal</span>
                </div>
                {orphans.map((o) => (
                  <label key={o.id} className="check done">
                    <input type="checkbox" checked onChange={() => setLog((l) => toggleEaten(l, o))} />
                    <span className="name">
                      <FoodName item={o} />
                      {o.meal && <span className="faint"> · {o.meal}</span>}
                    </span>
                    <span className="kcal">{fmt(num(o.kcal), 0)} kcal</span>
                  </label>
                ))}
                <div className="footnote">Bu gün yendi diye işaretlenmiş, sonra programdan çıkarılmış. Toplama dahil; işareti kaldırırsan çıkar.</div>
              </div>
            )}
            {changed.size > 0 && (
              <div className="footnote">* İşaretlediğin andaki değer sayılıyor, programda sonradan değişmiş. Güncel değer için işareti kaldırıp yeniden işaretle.</div>
            )}
          </>
        )}
      </div>

      </div>

      <div className="col">
      <Summary m={eaten} goal={goal} className="m-first" />
      <WaterCard water={water} onChange={(n) => setLog((l) => setWater(l, n))} />
      <div className="card">
        <div className="card-title">
          <span>Program dışı</span>
          <span className="muted">{fmt(sumMacros(log.extras).kcal, 0)} kcal</span>
        </div>
        <FoodEditor items={log.extras} onChange={(extras) => setLog((l) => ({ ...l, extras }))} />
      </div>
      <div className="card">
        <div className="card-title">
          <span>{weekTitle}</span>
          {withData.length > 0 && <span className="muted num">ort. {fmt(avg, 0)} kcal</span>}
        </div>
        <BarChart
          items={week.map((d) => ({ label: d.short, value: d.kcal }))}
          goal={num(goal?.kcal)}
          selected={week.findIndex((d) => d.date === date)}
          onSelect={(i) => setDate(week[i].date)}
        />
        <div className="footnote">Çubuğa dokununca o güne gidersin. Ortalama yalnızca kayıt olan günlerden{num(goal?.kcal) ? '; kesikli çizgi hedef' : ''}.</div>
      </div>
      </div>
      </div>
      <FoodList />
    </div>
  );
}

/* ---------- Haftalık program ---------- */
const MEAL_PRESETS = ['Kahvaltı', 'Ara Öğün', 'Öğle Yemeği', 'Antrenman Öncesi', 'Antrenman Sonrası', 'Akşam Yemeği', 'Gece'];

function MealPlanTab() {
  const { data, update } = useStore();
  const [day, setDay] = useState(dayKeyOf(today()));
  const meals = data.mealPlan[day];
  const goal = goalFor(data.calorieGoals, today());

  const setMeals = (fn) => update((d) => ({ mealPlan: { ...d.mealPlan, [day]: fn(d.mealPlan[day]) } }));
  const setMeal = (id, patch) => setMeals((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const addMeal = (name = '') => setMeals((ms) => [...ms, { id: uid(), name, items: [emptyFood()] }]);
  const removeMeal = (m) => {
    if (m.items.some((i) => i.name.trim()) && !confirm(`${m.name || 'Öğün'} silinsin mi?`)) return;
    setMeals((ms) => ms.filter((x) => x.id !== m.id));
  };
  const move = (idx, dir) =>
    setMeals((ms) => {
      const j = idx + dir;
      if (j < 0 || j >= ms.length) return ms;
      const xs = [...ms];
      [xs[idx], xs[j]] = [xs[j], xs[idx]];
      return xs;
    });

  const copyTo = (target) => {
    if (!target) return;
    const targets = target === 'all' ? DAYS.map((d) => d.key).filter((k) => k !== day) : [target];
    if (!confirm(`${target === 'all' ? 'Diğer tüm günlerin' : dayLabel(target) + ' gününün'} programının üzerine yazılsın mı?`)) return;
    update((d) => {
      const mp = { ...d.mealPlan };
      targets.forEach((t) => {
        mp[t] = meals.map((m) => ({ ...m, id: uid(), items: m.items.map((i) => ({ ...i, id: uid() })) }));
      });
      return { mealPlan: mp };
    });
  };

  const dayKcal = (k) => sumMacros(data.mealPlan[k].flatMap((m) => m.items)).kcal;

  return (
    <>
      <DayPills
        value={day}
        onChange={setDay}
        sub={(k) => {
          const v = dayKcal(k);
          return v ? fmt(v, 0) : '—';
        }}
      />
      {/* Bilgisayarda: solda öğün düzenleme, sağda özet ve ekleme. Telefonda özet en üstte. */}
      <div className="split main-left">
        <div className="col">
        <div className="card">
          {meals.length === 0 ? (
            <div className="empty">Henüz öğün yok. Aşağıdan ekle.</div>
          ) : (
            meals.map((m, idx) => (
              <div className="meal-edit" key={m.id}>
                <div className="meal-edit-head">
                  <input list="meal-presets" placeholder="Öğün adı" value={m.name} onChange={(e) => setMeal(m.id, { name: e.target.value })} aria-label="Öğün adı" />
                  <span className="kcal">{fmt(sumMacros(m.items).kcal, 0)} kcal</span>
                  <button className="icon-btn" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Yukarı taşı">
                    <Icon name="up" />
                  </button>
                  <button className="icon-btn" onClick={() => move(idx, 1)} disabled={idx === meals.length - 1} aria-label="Aşağı taşı">
                    <Icon name="down" />
                  </button>
                  <button className="icon-btn" onClick={() => removeMeal(m)} aria-label="Öğünü sil">
                    <Icon name="trash" />
                  </button>
                </div>
                <FoodEditor items={m.items} onChange={(items) => setMeal(m.id, { items })} />
              </div>
            ))
          )}
        </div>
        </div>

        <div className="col">
        <Summary m={sumMacros(meals.flatMap((m) => m.items))} goal={goal} eyebrow={`${dayLabel(day)} programı`} className="m-first" />
        <datalist id="meal-presets">
          {MEAL_PRESETS.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>

        <div className="card">
          <div className="card-title">
            <span>Öğün ekle</span>
          </div>
          <div className="chips-row">
            {MEAL_PRESETS.map((p) => (
              <button key={p} className="btn sm" onClick={() => addMeal(p)}>
                + {p}
              </button>
            ))}
            <button className="btn sm" onClick={() => addMeal('')}>
              + Diğer
            </button>
          </div>
        </div>

        <select value="" onChange={(e) => copyTo(e.target.value)} aria-label="Bu günü kopyala">
          <option value="">Bu günü kopyala…</option>
          <option value="all">→ Diğer tüm günlere</option>
          {DAYS.filter((d) => d.key !== day).map((d) => (
            <option key={d.key} value={d.key}>
              → {d.label}
            </option>
          ))}
        </select>
        <p className="hint">Değişiklikler otomatik kaydedilir. Günlük sekmesinde yedikçe işaretlersin.</p>
        </div>
      </div>
      <FoodList />
    </>
  );
}

/* ---------- Kalori hedefi ---------- */
function GoalTab() {
  const { data, update } = useStore();
  const current = goalFor(data.calorieGoals, today());
  const [form, setForm] = useState({
    date: today(),
    kcal: current?.kcal ?? '',
    protein: current?.protein ?? '',
    carb: current?.carb ?? '',
    fat: current?.fat ?? '',
  });
  const [saved, setSaved] = useState(false);
  const f = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setSaved(false);
  };

  const macroKcal = num(form.protein) * 4 + num(form.carb) * 4 + num(form.fat) * 9;

  const save = () => {
    if (!num(form.kcal)) return alert('Günlük kalori hedefini gir.');
    if (!form.date) return alert('Başlangıç tarihini seç.');
    const g = { date: form.date, kcal: num(form.kcal), protein: num(form.protein), carb: num(form.carb), fat: num(form.fat) };
    update((d) => ({ calorieGoals: [...d.calorieGoals.filter((x) => x.date !== g.date), g] }));
    setSaved(true);
  };
  const remove = (g) => {
    if (!confirm(`${formatDate(g.date)} tarihli hedef silinsin mi?`)) return;
    update((d) => ({ calorieGoals: d.calorieGoals.filter((x) => x.date !== g.date) }));
  };

  const history = [...data.calorieGoals].sort((a, b) => b.date.localeCompare(a.date));
  const setSetting = (k, v) => update((d) => ({ settings: { ...d.settings, [k]: v } }));

  return (
    <div className="split">
      <div className="col">
      <div className="card">
        <div className="eyebrow">Güncel hedef</div>
        {current ? (
          <>
            <div className="big">
              {fmt(num(current.kcal), 0)}
              <small>kcal / gün</small>
            </div>
            <div className="chips-row mt">
              <span className="chip">Protein {fmt(num(current.protein), 0)} g</span>
              <span className="chip">Karb. {fmt(num(current.carb), 0)} g</span>
              <span className="chip">Yağ {fmt(num(current.fat), 0)} g</span>
            </div>
            <div className="footnote">{formatDate(current.date)} tarihinden beri geçerli</div>
          </>
        ) : (
          <div className="muted">Henüz hedef yok.</div>
        )}
      </div>

      <div className="card">
        <div className="card-title">
          <span>Hedef belirle</span>
        </div>
        <div className="stack-sm">
          <div className="fields">
            <label className="field">
              Başlangıç tarihi
              <input type="date" value={form.date} onChange={f('date')} />
            </label>
            <label className="field">
              Kalori (kcal)
              <input inputMode="numeric" value={form.kcal} onChange={f('kcal')} />
            </label>
          </div>
          <div className="grid3">
            <label className="field">
              Protein (g)
              <input inputMode="numeric" value={form.protein} onChange={f('protein')} />
            </label>
            <label className="field">
              Karb. (g)
              <input inputMode="numeric" value={form.carb} onChange={f('carb')} />
            </label>
            <label className="field">
              Yağ (g)
              <input inputMode="numeric" value={form.fat} onChange={f('fat')} />
            </label>
          </div>
        </div>
        <div className="footnote">
          Makrolardan hesaplanan: {fmt(macroKcal, 0)} kcal
          {num(form.kcal) > 0 && macroKcal > 0 ? ` (hedeften ${signed(macroKcal - num(form.kcal), 0)})` : ''}
        </div>
        <button className="btn primary block mt" onClick={save}>
          {saved ? 'Kaydedildi' : 'Kaydet'}
        </button>
        <div className="footnote">Hedef seçtiğin tarihten itibaren geçerli olur; önceki günler eski hedefle değerlendirilir.</div>
      </div>

      </div>

      <div className="col">
      <div className="card">
        <div className="card-title">
          <span>Su hedefi</span>
        </div>
        <div className="fields">
          <label className="field">
            Günlük bardak
            <input inputMode="numeric" pattern="[0-9]*" value={data.settings.waterGoal} onChange={(e) => setSetting('waterGoal', e.target.value)} />
          </label>
          <label className="field">
            Bardak (ml)
            <input inputMode="numeric" pattern="[0-9]*" value={data.settings.glassMl} onChange={(e) => setSetting('glassMl', e.target.value)} />
          </label>
        </div>
        <div className="footnote">Günde {fmt(((num(data.settings.waterGoal) || 8) * (num(data.settings.glassMl) || 250)) / 1000, 2)} litre.</div>
      </div>
      {history.length > 0 && (
        <div className="card">
          <div className="card-title">
            <span>Hedef geçmişi</span>
          </div>
          <div className="list">
            {history.map((g) => (
              <div className="item" key={g.date}>
                <div className="grow">
                  <div className="title num">{fmt(num(g.kcal), 0)} kcal</div>
                  <div className="meta">
                    {formatDate(g.date)} · P {fmt(num(g.protein), 0)} / K {fmt(num(g.carb), 0)} / Y {fmt(num(g.fat), 0)} g
                  </div>
                </div>
                <button className="icon-btn" onClick={() => remove(g)} aria-label="Hedefi sil">
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

/* ---------- Yiyecek kütüphanesi ---------- */
const UNITS = [
  ['porsiyon', '1 porsiyon için'],
  ['100g', '100 g için'],
];
const emptyFoodForm = () => ({ id: null, name: '', unit: 'porsiyon', kcal: '', protein: '', carb: '', fat: '' });

function FoodsTab() {
  const { data, update } = useStore();
  const [form, setForm] = useState(emptyFoodForm);
  const [query, setQuery] = useState('');
  const editing = !!form.id;
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = () => {
    const name = form.name.trim();
    if (!name) return alert('Yiyecek adını gir.');
    if (!num(form.kcal)) return alert('Kaloriyi gir.');
    const same = findFood(data.foods, name);
    if (same && same.id !== form.id) return alert(`"${same.name}" kütüphanede zaten var.`);
    const food = { id: form.id ?? uid(), name, unit: form.unit, kcal: num(form.kcal), protein: num(form.protein), carb: num(form.carb), fat: num(form.fat) };
    update((d) => ({ foods: editing ? d.foods.map((x) => (x.id === food.id ? food : x)) : [...d.foods, food] }));
    setForm(emptyFoodForm());
  };
  const edit = (food) => {
    setForm({ ...food, kcal: String(food.kcal), protein: String(food.protein), carb: String(food.carb), fat: String(food.fat) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const remove = (food) => {
    if (!confirm(`${food.name} kütüphaneden silinsin mi?`)) return;
    update((d) => ({ foods: d.foods.filter((x) => x.id !== food.id) }));
    if (form.id === food.id) setForm(emptyFoodForm());
  };

  const q = textKey(query);
  const list = data.foods.filter((x) => !q || textKey(x.name).includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  return (
    <div className="split">
      <div className="col">
        <div className="card">
          <div className="card-title">
            <span>{editing ? 'Yiyeceği düzenle' : 'Yeni yiyecek'}</span>
            {editing && (
              <button className="btn sm" onClick={() => setForm(emptyFoodForm())}>
                Vazgeç
              </button>
            )}
          </div>
          <div className="stack-sm">
            <input placeholder="Ad (ör. Yulaf)" value={form.name} onChange={f('name')} aria-label="Yiyecek adı" />
            <div className="fields">
              <select value={form.unit} onChange={f('unit')} aria-label="Değerler neye göre">
                {UNITS.map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
              <input inputMode="decimal" placeholder="kcal" value={form.kcal} onChange={f('kcal')} aria-label="Kalori" />
            </div>
            <div className="grid3">
              <label className="field">
                Protein (g)
                <input inputMode="decimal" value={form.protein} onChange={f('protein')} />
              </label>
              <label className="field">
                Karb. (g)
                <input inputMode="decimal" value={form.carb} onChange={f('carb')} />
              </label>
              <label className="field">
                Yağ (g)
                <input inputMode="decimal" value={form.fat} onChange={f('fat')} />
              </label>
            </div>
          </div>
          <button className="btn primary block mt" onClick={save}>
            {editing ? 'Değişiklikleri kaydet' : 'Kütüphaneye ekle'}
          </button>
          <div className="footnote">"100 g için" seçersen Günlük ve Program'da bu yiyeceğe gram yazabilirsin; değerler grama göre hesaplanır.</div>
        </div>
      </div>

      <div className="col">
        <div className="card">
          <div className="card-title">
            <span>Kütüphane</span>
            <span className="muted">{data.foods.length}</span>
          </div>
          {data.foods.length > 0 && (
            <input type="search" placeholder="Ara" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Yiyecek ara" style={{ marginBottom: 12 }} />
          )}
          {list.length === 0 ? (
            <div className="empty">
              {data.foods.length ? 'Aramaya uyan yiyecek yok.' : "Henüz yiyecek yok. Günlük ve Program'da kalorisini girdiğin yiyecekler buraya kendiliğinden eklenir."}
            </div>
          ) : (
            <div className="list">
              {list.map((food) => (
                <div className="item" key={food.id}>
                  <div className="grow">
                    <div className="title">{food.name}</div>
                    <div className="meta">
                      {food.unit === '100g' ? '100 g' : '1 porsiyon'} · {fmt(num(food.kcal), 0)} kcal · P{fmt(num(food.protein))} K{fmt(num(food.carb))} Y{fmt(num(food.fat))}
                    </div>
                  </div>
                  <button className="icon-btn" onClick={() => edit(food)} aria-label="Düzenle">
                    <Icon name="edit" />
                  </button>
                  <button className="icon-btn" onClick={() => remove(food)} aria-label="Sil">
                    <Icon name="trash" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="footnote">Kütüphanede yapılan değişiklik, daha önce girilmiş öğünleri değiştirmez.</div>
        </div>
      </div>
    </div>
  );
}

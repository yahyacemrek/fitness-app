import { textKey, num, e1rm, round1 } from './utils';

/* ---------------- Kas grupları ---------------- */

export const MUSCLE_GROUPS = [
  ['gogus', 'Göğüs'],
  ['sirt', 'Sırt'],
  ['omuz', 'Omuz'],
  ['biceps', 'Biceps'],
  ['triceps', 'Triceps'],
  ['on-bacak', 'Ön bacak'],
  ['arka-bacak', 'Arka bacak'],
  ['kalca', 'Kalça'],
  ['baldir', 'Baldır'],
  ['karin', 'Karın'],
  ['diger', 'Diğer'],
];
export const groupLabel = (g) => MUSCLE_GROUPS.find(([k]) => k === g)?.[1] ?? 'Diğer';

/*
 * Addan kas grubu tahmini. Sözcük başı eşleşmesi; sıra önemli (özel olanlar önce):
 * "leg curl" biceps değil arka bacak, "lateral raise" sırt değil omuz, "calf raise" omuz değil baldır.
 */
/** @type {[string, string[]][]} */
const GUESS_WORDS = [
  ['arka-bacak', ['leg curl', 'hamstring', 'romanian', 'rdl', 'stiff', 'good morning', 'nordic']],
  ['baldir', ['calf', 'baldır', 'kalf']],
  ['kalca', ['hip thrust', 'glute', 'kalça', 'abduct', 'bridge']],
  ['karin', ['crunch', 'plank', 'ab', 'abs', 'karın', 'mekik', 'leg raise', 'sit up', 'situp', 'russian twist', 'hanging', 'core']],
  ['on-bacak', ['squat', 'leg press', 'leg extension', 'lunge', 'hack', 'bulgarian', 'step up', 'quad', 'bacak']],
  ['triceps', ['triceps', 'tricep', 'pushdown', 'skull', 'dip', 'kickback', 'french', 'close grip', 'dar tutuş', 'overhead extension']],
  ['biceps', ['curl', 'biceps', 'bicep', 'pazı']],
  ['omuz', ['overhead press', 'ohp', 'shoulder', 'military', 'lateral', 'raise', 'face pull', 'arnold', 'rear delt', 'upright', 'omuz', 'yan açış']],
  ['sirt', ['row', 'pull', 'lat', 'deadlift', 'chin', 'barfiks', 'çekiş', 'sırt', 'shrug', 'hyperextension', 'back']],
  ['gogus', ['bench', 'chest', 'fly', 'flye', 'pec', 'push up', 'pushup', 'şınav', 'göğüs', 'crossover', 'incline', 'decline', 'press']],
];
/** @type {[string, string[]][]} */
const GUESS = GUESS_WORDS.map(([g, words]) => [g, words.map(textKey)]);

export const guessGroup = (name) => {
  const hay = ' ' + textKey(name) + ' ';
  for (const [g, words] of GUESS) if (words.some((w) => hay.includes(' ' + w))) return g;
  return 'diger';
};

/** Hareketin kas grubu: elle seçildiyse o, yoksa addan tahmin */
export const groupOf = (name, exerciseGroups = {}) => exerciseGroups[textKey(name)] ?? guessGroup(name);

/** Çalışma seti: ağırlık ya da tekrar girilmiş set */
const isWorkSet = (s) => num(s.kg) > 0 || num(s.reps) > 0;

/** Tarih aralığında (dahil) kas grubu başına set sayısı, çoktan aza */
export function groupSets(workouts, exerciseGroups, from, to) {
  const counts = new Map();
  for (const w of workouts) {
    if (w.date < from || w.date > to) continue;
    for (const e of w.exercises) {
      const n = e.sets.filter(isWorkSet).length;
      if (!n) continue;
      const g = groupOf(e.name, exerciseGroups);
      counts.set(g, (counts.get(g) ?? 0) + n);
    }
  }
  return [...counts]
    .map(([group, sets]) => ({ group, label: groupLabel(group), sets }))
    .sort((a, b) => b.sets - a.sets || a.label.localeCompare(b.label, 'tr'));
}

/* ---------------- Kişisel rekorlar ---------------- */

/**
 * Her antrenmanın rekorları. Hareketler tarih sırasıyla izlenir:
 *  - kg rekoru: o hareketin önceki tüm seanslarındaki en ağır kilodan ağır
 *  - 1RM rekoru: tahmini 1RM'i (RIR dahil) öncekilerin hepsinden yüksek
 * Hareketin ilk seansı rekor sayılmaz (karşılaştıracak bir şey yok). Aynı gündeki
 * antrenmanlar kayıt sırasıyla değerlendirilir.
 * Dönüş: Map(antrenman id → [{ kind: 'kg' | 'e1rm', name, exId, setIndex, value, previous }])
 */
export function personalRecords(workouts) {
  const best = new Map();
  const out = new Map();
  const ordered = workouts.map((w, i) => [w, i]).sort((a, b) => a[0].date.localeCompare(b[0].date) || a[1] - b[1]);

  for (const [w] of ordered) {
    // Bu antrenmandaki en iyiler (hareket iki kez girildiyse birlikte)
    const here = new Map();
    for (const e of w.exercises) {
      const key = textKey(e.name);
      if (!key) continue;
      e.sets.forEach((s, i) => {
        const kg = num(s.kg);
        if (!(kg > 0 && num(s.reps) > 0)) return;
        const v = e1rm(s);
        const cur = here.get(key) ?? { name: e.name.trim(), kg: 0, e1: 0 };
        if (kg > cur.kg) Object.assign(cur, { kg, kgAt: [e.id, i] });
        if (v > cur.e1) Object.assign(cur, { e1: v, e1At: [e.id, i] });
        here.set(key, cur);
      });
    }

    const recs = [];
    for (const [key, cur] of here) {
      const prev = best.get(key);
      if (prev) {
        if (cur.kg > prev.kg) recs.push({ kind: 'kg', name: cur.name, exId: cur.kgAt[0], setIndex: cur.kgAt[1], value: cur.kg, previous: prev.kg });
        if (round1(cur.e1) > round1(prev.e1))
          recs.push({ kind: 'e1rm', name: cur.name, exId: cur.e1At[0], setIndex: cur.e1At[1], value: round1(cur.e1), previous: round1(prev.e1) });
      }
      best.set(key, { kg: Math.max(prev?.kg ?? 0, cur.kg), e1: Math.max(prev?.e1 ?? 0, cur.e1) });
    }
    if (recs.length) out.set(w.id, recs);
  }
  return out;
}

/** Rekor setlerin anahtarları: "exId:setIndex" */
export const recordSetKeys = (recs = []) => new Set(recs.map((r) => `${r.exId}:${r.setIndex}`));

/* ---------------- Hızlı giriş ---------------- */

/** Kutuya yazılacak sayı: 62.5 → "62,5" */
export const toInput = (v) => String(Math.round(v * 100) / 100).replace('.', ',');

/** Değeri adım kadar değiştirir; boşsa yedek değerden başlar, 0'ın altına inmez */
export const stepValue = (value, step, fallback = 0) => {
  const base = String(value ?? '').trim() === '' ? num(fallback) : num(value);
  return toInput(Math.max(0, base + step));
};

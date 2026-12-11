export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Yerel saate göre YYYY-MM-DD */
export const toISODate = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const today = () => toISODate(new Date());

export const parseISODate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (s, opts = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  parseISODate(s).toLocaleDateString('tr-TR', opts);

/** Tarihin haftasının Pazartesi'si: weekStart('2026-12-11') → '2026-12-07' */
export const weekStart = (iso) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d);
};

/** ISO tarihe gün ekler: addDays('2026-12-11', -7) → '2026-12-04' */
export const addDays = (iso, days) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const formatShort = (s) => parseISODate(s).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' });

export const DAYS = [
  { key: 'mon', label: 'Pazartesi', short: 'Pzt' },
  { key: 'tue', label: 'Salı', short: 'Sal' },
  { key: 'wed', label: 'Çarşamba', short: 'Çar' },
  { key: 'thu', label: 'Perşembe', short: 'Per' },
  { key: 'fri', label: 'Cuma', short: 'Cum' },
  { key: 'sat', label: 'Cumartesi', short: 'Cmt' },
  { key: 'sun', label: 'Pazar', short: 'Paz' },
];

/** ISO tarihten gün anahtarı (mon..sun) */
export const dayKeyOf = (iso) => {
  const js = parseISODate(iso).getDay(); // 0 = Pazar
  return DAYS[(js + 6) % 7].key;
};

export const dayLabel = (key) => DAYS.find((d) => d.key === key)?.label ?? key;

export const num = (v) => {
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export const round1 = (n) => Math.round(n * 10) / 10;

/** Türkçe sayı yazımı: 82,4 · 1.420 */
export const fmt = (n, digits = 1) =>
  Number.isFinite(n) ? n.toLocaleString('tr-TR', { maximumFractionDigits: digits }) : '—';

/** İşaretli fark: +0,4 / −1,2 */
export const signed = (n, digits = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), digits);

const filled = (v) => v !== undefined && v !== null && String(v).trim() !== '';

/** Sette RIR (yedekte kalan tekrar: daha kaç tekrar yapılabilirdi) girilmiş mi */
export const hasRir = (s) => filled(s?.rir);

/** "62,5×8" veya "62,5×8 (RIR 2)" */
export const setText = (s) => `${fmt(num(s.kg))}×${num(s.reps)}${hasRir(s) ? ` (RIR ${num(s.rir)})` : ''}`;

/**
 * Tahmini 1 tekrar maksimum (Epley formülü).
 * RIR girildiyse yapılabilecek tekrar = tekrar + RIR: 60 kg × 8, RIR 2 → 10 tekrarlık efor.
 * RIR girilmemiş setlerde sonuç eskisiyle aynı.
 */
export const e1rm = (s) => num(s.kg) * (1 + (num(s.reps) + num(s.rir)) / 30);

/**
 * Karşılaştırma ve arama anahtarı: büyük/küçük harf, fazla boşluk ve Türkçe İ/ı farkı yok sayılır.
 * "Bench Press", "bench press" ve "BENCH  PRESS" aynı hareket; "İtiş" ile "itiş" de öyle.
 */
export const textKey = (s = '') =>
  String(s).trim().replace(/\s+/g, ' ').toLowerCase().replace(/\u0307/g, '').replace(/ı/g, 'i');

export const sumMacros = (items) =>
  items.reduce(
    (a, i) => ({
      kcal: a.kcal + num(i.kcal),
      protein: a.protein + num(i.protein),
      carb: a.carb + num(i.carb),
      fat: a.fat + num(i.fat),
    }),
    { kcal: 0, protein: 0, carb: 0, fat: 0 }
  );

export const workoutVolume = (w) =>
  w.exercises.reduce((t, e) => t + e.sets.reduce((s, set) => s + num(set.kg) * num(set.reps), 0), 0);

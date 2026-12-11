import { addDays, num, parseISODate } from './utils';

/* Vücut: kilo eğilimi, hedefe tahmini varış, ölçüler */

const DAY = 86400000;
/** Tarihten gün numarası (yaz saati kaymalarına karşı yuvarlanır) */
const dayIndex = (iso) => Math.round(parseISODate(iso).getTime() / DAY);

/**
 * Kilo eğilimi: son `days` gündeki kayıtlara doğrusal regresyon (en küçük kareler).
 * En az 5 kayıt ve en az 10 günlük aralık yoksa null (günlük dalgalanma yanıltmasın).
 * Dönüş: { perDay, perWeek (kg), current (eğilim çizgisinin bugünkü değeri), n }
 */
export function weightTrend(weights, today, days = 28) {
  const from = addDays(today, -days);
  const pts = weights
    .filter((w) => w.date >= from && w.date <= today && num(w.kg) > 0)
    .map((w) => ({ t: dayIndex(w.date), kg: num(w.kg) }));
  if (pts.length < 5) return null;
  const ts = pts.map((p) => p.t);
  if (Math.max(...ts) - Math.min(...ts) < 10) return null;

  const n = pts.length;
  const tMean = pts.reduce((s, p) => s + p.t, 0) / n;
  const kMean = pts.reduce((s, p) => s + p.kg, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.t - tMean) ** 2, 0);
  const sxy = pts.reduce((s, p) => s + (p.t - tMean) * (p.kg - kMean), 0);
  const perDay = sxy / sxx;
  return { perDay, perWeek: perDay * 7, current: kMean + perDay * (dayIndex(today) - tMean), n };
}

/**
 * Hedef kiloya tahmini varış. Son kayıttan başlayıp eğilim hızıyla ilerler.
 * status: reached (0,3 kg'dan yakın) | insufficient (eğilim yok) | flat (haftada 50 g'dan az değişim)
 *         | away (hedeften uzaklaşıyor) | far (2 yıldan uzun) | eta (date, days)
 */
export function goalEta({ weights, goalKg, today }) {
  const goal = num(goalKg);
  if (!goal) return null;
  const last = [...weights].filter((w) => num(w.kg) > 0).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (!last) return { status: 'insufficient' };
  const need = goal - num(last.kg);
  if (Math.abs(need) <= 0.3) return { status: 'reached', need };
  const trend = weightTrend(weights, today);
  if (!trend) return { status: 'insufficient', need };
  if (Math.abs(trend.perWeek) < 0.05) return { status: 'flat', need, trend };
  if (Math.sign(trend.perDay) !== Math.sign(need)) return { status: 'away', need, trend };
  const days = Math.ceil(need / trend.perDay);
  if (days > 730) return { status: 'far', need, trend };
  return { status: 'eta', need, trend, days, date: addDays(today, days) };
}

/** Hedefe ilerleme (0–1): hedef konduğundaki kilodan hedefe ne kadar gelindi */
export function goalProgress(startKg, lastKg, goalKg) {
  const start = num(startKg);
  const goal = num(goalKg);
  const last = num(lastKg);
  if (!start || !goal || start === goal) return 0;
  return Math.min(1, Math.max(0, (start - last) / (start - goal)));
}

export const MEASURES = [
  ['waist', 'Bel', 'cm'],
  ['chest', 'Göğüs', 'cm'],
  ['arm', 'Kol', 'cm'],
  ['hip', 'Kalça', 'cm'],
  ['thigh', 'Uyluk', 'cm'],
  ['fat', 'Yağ oranı', '%'],
];

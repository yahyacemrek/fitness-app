import { dayKeyOf, num, sumMacros } from './utils';

/*
 * Günlük beslenme kaydı:
 *   dailyLogs['YYYY-MM-DD'] = { eaten: { itemId: kopya }, extras: [...] }
 * Programdaki bir yiyecek işaretlendiği anda değerleri kopyalanır. Haftalık program sonradan
 * değişse (yiyecek silinse, gün kopyalansa, kalori düzeltilse) de geçmiş günlerin toplamı değişmez.
 */

export const emptyLog = () => ({ eaten: {}, extras: [] });

/** Yenen yiyeceğin işaretlendiği andaki değerleri */
export const foodSnapshot = (item, mealName = '') => ({
  name: item.name ?? '',
  meal: mealName,
  kcal: num(item.kcal),
  protein: num(item.protein),
  carb: num(item.carb),
  fat: num(item.fat),
});

const isEmptyLog = (log) => !Object.keys(log.eaten).length && !log.extras.length;

/**
 * Eski biçim (eaten: { itemId: true }) → kopya.
 * Değerler o günün şu anki programından alınır; uygulama zaten bunları gösteriyordu, yani geçişte
 * hiçbir günün toplamı değişmez, bundan sonra sabit kalır. Programda artık olmayan eski işaretler
 * zaten 0 sayılıyordu, atılır. Birden fazla kez çalıştırılabilir.
 */
export const migrateDailyLogs = (data) => {
  const dailyLogs = {};
  for (const [date, raw] of Object.entries(data.dailyLogs ?? {})) {
    const meals = data.mealPlan?.[dayKeyOf(date)] ?? [];
    const eaten = {};
    for (const [id, v] of Object.entries(raw?.eaten ?? {})) {
      if (!v) continue;
      if (typeof v === 'object') {
        eaten[id] = v;
        continue;
      }
      const meal = meals.find((m) => m.items.some((i) => i.id === id));
      if (meal) eaten[id] = foodSnapshot(meal.items.find((i) => i.id === id), meal.name);
    }
    const log = { ...raw, eaten, extras: raw?.extras ?? [] };
    if (!isEmptyLog(log)) dailyLogs[date] = log;
  }
  return { ...data, dailyLogs };
};

/** Bir günün kaydını değiştirir; boşalan kayıt silinir */
export const withLog = (dailyLogs, date, fn) => {
  const log = fn(dailyLogs[date] ?? emptyLog());
  const next = { ...dailyLogs, [date]: log };
  if (isEmptyLog(log)) delete next[date];
  return next;
};

/** Programdaki bir yiyeceği yendi / yenmedi yapar */
export const toggleEaten = (log, item, mealName) => {
  const eaten = { ...log.eaten };
  if (eaten[item.id]) delete eaten[item.id];
  else eaten[item.id] = foodSnapshot(item, mealName);
  return { ...log, eaten };
};

/**
 * Bir günün beslenmesi.
 * - meals: o günün haftalık programı (işaretleme listesi)
 * - orphans: işaretlenmiş ama artık programda olmayan yiyecekler (yine sayılır)
 * - eaten: toplam (işaretlenenlerin kopyaları + ekstralar)
 */
export const dayNutrition = (data, date) => {
  const log = data.dailyLogs[date] ?? emptyLog();
  const meals = data.mealPlan[dayKeyOf(date)] ?? [];
  const planIds = new Set(meals.flatMap((m) => m.items.map((i) => i.id)));
  const orphans = Object.entries(log.eaten)
    .filter(([id]) => !planIds.has(id))
    .map(([id, s]) => ({ ...s, id }));
  const eaten = sumMacros([...Object.values(log.eaten), ...log.extras]);
  return { log, meals, orphans, eaten };
};

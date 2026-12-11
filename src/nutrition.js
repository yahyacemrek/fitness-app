import { DAYS, dayKeyOf, num, sumMacros, textKey, uid, parseISODate, toISODate, round1 } from './utils';

/*
 * Günlük beslenme kaydı:
 *   dailyLogs['YYYY-MM-DD'] = { eaten: { itemId: kopya }, extras: [...], water: bardak sayısı }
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
  ...(item.grams ? { grams: item.grams } : {}),
});

const isEmptyLog = (log) => !Object.keys(log.eaten).length && !log.extras.length && !num(log.water);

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
  return { log, meals, orphans, eaten, water: num(log.water) };
};

/** Su: bardak sayısını ayarlar (0'ın altına inmez) */
export const setWater = (log, glasses) => ({ ...log, water: Math.max(0, Math.round(num(glasses))) });

/**
 * Tarihin içinde bulunduğu hafta (Pazartesi–Pazar), gün gün alınan kalori.
 * hasData: o gün işaretlenmiş ya da program dışı yiyecek var.
 */
export const weekKcal = (data, date) => {
  const d = parseISODate(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return DAYS.map((day, i) => {
    const x = new Date(d);
    x.setDate(d.getDate() + i);
    const iso = toISODate(x);
    const log = data.dailyLogs[iso];
    const kcal = log ? sumMacros([...Object.values(log.eaten), ...log.extras]).kcal : 0;
    return { date: iso, short: day.short, kcal, hasData: kcal > 0 };
  });
};

/* ---------------- Yiyecek kütüphanesi ----------------
 * foods: [{ id, name, unit: 'porsiyon' | '100g', kcal, protein, carb, fat }]
 * Satırlar kütüphaneden doldurulunca foodId taşır; 100 g'lık yiyecekte grams da (gram kutusu).
 */

export const MACRO_KEYS = ['kcal', 'protein', 'carb', 'fat'];

/** Ada göre yiyecek (büyük/küçük harf ve Türkçe İ/ı farkı yok sayılır) */
export const findFood = (foods, name) => {
  const key = textKey(name);
  return key ? foods.find((f) => textKey(f.name) === key) : undefined;
};

/** 100 g için tanımlı yiyeceğin verilen gramdaki değerleri (kalori tam sayı, makrolar 0,1) */
export const scaleFood = (food, grams) => {
  const f = num(grams) / 100;
  return {
    kcal: String(Math.round(num(food.kcal) * f)),
    protein: String(round1(num(food.protein) * f)),
    carb: String(round1(num(food.carb) * f)),
    fat: String(round1(num(food.fat) * f)),
  };
};

/** Satırı kütüphanedeki yiyecekle doldurur (100 g'lık yiyecekte varsayılan 100 g) */
export const fillFromFood = (item, food) => {
  const { grams: _g, ...rest } = item;
  if (food.unit === '100g') {
    const grams = String(item.grams ?? '').trim() || '100';
    return { ...rest, name: food.name, foodId: food.id, grams, ...scaleFood(food, grams) };
  }
  return { ...rest, name: food.name, foodId: food.id, kcal: String(num(food.kcal)), protein: String(num(food.protein)), carb: String(num(food.carb)), fat: String(num(food.fat)) };
};

/** Satırda hiç değer girilmemiş mi */
export const isBlankFood = (item) => MACRO_KEYS.every((k) => String(item[k] ?? '').trim() === '');

/**
 * Kalorisi girilmiş, kütüphanede adı olmayan satırları kütüphaneye ekler (porsiyon olarak).
 * Kütüphaneden gelen (foodId taşıyan) satırlar eklenmez. Değişiklik yoksa aynı diziyi döndürür.
 */
export const learnFoods = (foods, items) => {
  let out = foods;
  for (const i of items) {
    if (i.foodId || !i.name?.trim() || !num(i.kcal) || findFood(out, i.name)) continue;
    out = [...out, { id: uid(), name: i.name.trim(), unit: 'porsiyon', kcal: num(i.kcal), protein: num(i.protein), carb: num(i.carb), fat: num(i.fat) }];
  }
  return out;
};

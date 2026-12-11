import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { DAYS } from './utils';
import { migrateDailyLogs } from './nutrition';

const STORAGE_KEY = 'fittakip-data-v1';

const emptyDays = (factory) => Object.fromEntries(DAYS.map((d) => [d.key, factory()]));

export const defaultData = () => ({
  // Haftalık antrenman şablonu
  program: emptyDays(() => ({ name: '', exercises: [] })), // exercises: [{id, name, sets, reps}]
  // Yapılan antrenmanlar
  workouts: [], // [{id, date, title, note, exercises: [{id, name, sets: [{kg, reps, rir?}]}]}]
  // Elle seçilen kas grupları (seçilmeyen hareketin grubu addan tahmin edilir, bkz. training.js)
  exerciseGroups: {}, // { textKey(hareket adı): 'gogus' | 'sirt' | ... }
  // Günlük kilo
  weights: [], // [{date, kg}]
  // Hedef kilo (startKg: hedef konduğundaki kilo)
  weightGoal: null, // { kg, startKg, date }
  // Vücut ölçüleri (cm, yağ %)
  measurements: [], // [{date, waist, chest, arm, hip, thigh, fat}]
  // Yiyecek kütüphanesi (bkz. nutrition.js)
  foods: [], // [{id, name, unit: 'porsiyon' | '100g', kcal, protein, carb, fat}]
  // Kalori hedefi geçmişi (tarihten itibaren geçerli)
  calorieGoals: [], // [{date, kcal, protein, carb, fat}]
  // Haftalık beslenme programı
  mealPlan: emptyDays(() => []), // [{id, name, items: [{id, name, kcal, protein, carb, fat}]}]
  // Günlük beslenme kaydı
  // eaten: işaretlendiği andaki değerlerin kopyası (bkz. nutrition.js)
  dailyLogs: {}, // { 'YYYY-MM-DD': { eaten: {itemId: {name, meal, kcal, protein, carb, fat}}, extras: [...], water } }
  // Ayarlar
  settings: defaultSettings(),
});

/** kgStep: hızlı girişte kg adımı; waterGoal: günlük bardak; glassMl: bardak hacmi */
export const defaultSettings = () => ({ kgStep: 2.5, waterGoal: 8, glassMl: 250 });

/** Kayıtlı veya içe aktarılan veriyi güncel biçime getirir (eski yedeklerde olmayan alanlar varsayılanla gelir) */
const normalize = (saved) => {
  const data = migrateDailyLogs({ ...defaultData(), ...saved });
  return { ...data, settings: { ...defaultSettings(), ...(saved?.settings ?? {}) } };
};

const load = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    return normalize(JSON.parse(raw));
  } catch {
    return defaultData();
  }
};

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [data, setData] = useState(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  /** update(draft => newPartial) – fonksiyon mevcut veriyi alır, değişen alanları döndürür */
  const update = useCallback((fn) => setData((d) => ({ ...d, ...fn(d) })), []);
  const replaceAll = useCallback((newData) => setData(normalize(newData)), []);

  return <StoreContext.Provider value={{ data, update, replaceAll }}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);

/** Belirli bir tarihte geçerli kalori hedefi */
export const goalFor = (calorieGoals, date) => {
  const sorted = [...calorieGoals].sort((a, b) => a.date.localeCompare(b.date));
  let current = null;
  for (const g of sorted) if (g.date <= date) current = g;
  return current;
};

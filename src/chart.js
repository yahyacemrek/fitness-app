/*
 * Çizgi grafik geometrisi (çizim components/LineChart.jsx'te). Recharts yerine; saf fonksiyon.
 * data: [{ label, <seri anahtarı>: sayı }], series: [{ key, area }]
 */
const r1 = (v) => Math.round(v * 10) / 10;

/** Seri renkleri (SVG özniteliklerinde CSS değişkeni her tarayıcıda çalışmadığı için düz renk) */
export const COLORS = { green: '#4ade80', blue: '#60a5fa', orange: '#fb923c' };

export function layoutChart({ data, series, width, height, axes = true, minSpan = 1 }) {
  if (!data.length || width <= 0) return null;
  const pad = axes ? { l: 38, r: 8, t: 10, b: 22 } : { l: 4, r: 4, t: 6, b: 2 };
  const vals = data.flatMap((d) => series.map((s) => d[s.key])).filter(Number.isFinite);
  if (!vals.length) return null;

  // Değer aralığı: en az minSpan genişliğinde, üstte/altta biraz boşluk
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  const margin = (hi - lo) * 0.08;
  lo -= margin;
  hi += margin;

  const n = data.length;
  const iw = Math.max(1, width - pad.l - pad.r);
  const ih = Math.max(1, height - pad.t - pad.b);
  const bottom = pad.t + ih;
  const x = (i) => pad.l + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = (v) => pad.t + ((hi - v) / (hi - lo)) * ih;

  // Değeri olmayan noktada çizgi kesilir
  const lines = series.map((s) => {
    let d = '';
    let pen = false;
    data.forEach((p, i) => {
      const v = p[s.key];
      if (!Number.isFinite(v)) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${r1(x(i))} ${r1(y(v))}`;
      pen = true;
    });
    return d;
  });

  // İlk "area" serisinin altı dolgulu
  let area = '';
  const ai = series.findIndex((s) => s.area);
  if (ai >= 0 && lines[ai]) {
    const idx = data.map((p, i) => (Number.isFinite(p[series[ai].key]) ? i : -1)).filter((i) => i >= 0);
    area = `${lines[ai]}L${r1(x(idx.at(-1)))} ${r1(bottom)}L${r1(x(idx[0]))} ${r1(bottom)}Z`;
  }

  const span = hi - lo;
  const ticks = [0.15, 0.5, 0.85].map((f) => lo + span * f);
  const xLabels = n === 1 ? [0] : n === 2 ? [0, 1] : [0, Math.round((n - 1) / 2), n - 1];
  const index = (px) => (n === 1 ? 0 : Math.min(n - 1, Math.max(0, Math.round(((px - pad.l) / iw) * (n - 1)))));

  return { pad, bottom, x, y, lines, area, ticks, xLabels, index, digits: span >= 20 ? 0 : 1 };
}

/**
 * Çubuk grafik geometrisi (haftalık kalori). values: sayı dizisi; goal: yatay hedef çizgisi.
 * Ölçek: en büyük değer ya da hedefin %115'i, hangisi büyükse.
 */
export function layoutBars({ values, width, height, goal = 0, top = 18, bottom = 20, gap = 8 }) {
  if (!values.length || width <= 0) return null;
  const max = Math.max(...values, goal * 1.15, 1);
  const ih = height - top - bottom;
  const bw = (width - gap * (values.length - 1)) / values.length;
  const y = (v) => top + ih - (v / max) * ih;
  const bars = values.map((v, i) => {
    const h = v > 0 ? Math.max(3, (v / max) * ih) : 0;
    return { x: r1(i * (bw + gap)), w: r1(bw), y: r1(top + ih - h), h: r1(h), cx: r1(i * (bw + gap) + bw / 2) };
  });
  return { bars, base: top + ih, goalY: goal > 0 ? r1(y(goal)) : null };
}

import { useLayoutEffect, useRef, useState } from 'react';
import { layoutBars, COLORS } from '../chart';
import { fmt } from '../utils';

/**
 * Basit çubuk grafik (haftalık kalori). items: [{ label, value }]; goal: kesikli hedef çizgisi.
 * Hedefi aşan çubuk turuncu; selected dışındakiler soluk. Çubuğa dokununca onSelect(index).
 */
export default function BarChart({ items, goal = 0, selected = -1, onSelect, height = 150 }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const c = layoutBars({ values: items.map((i) => i.value), width, height, goal });
  return (
    <div ref={ref}>
      {c && (
        <svg className="chart bars" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {c.bars.map((b, i) => {
            const it = items[i];
            const dim = selected >= 0 && i !== selected;
            const color = goal > 0 && it.value > goal ? COLORS.orange : COLORS.green;
            // Değer yalnızca seçili çubukta yazar (hepsinde yazınca hedef çizgisiyle çakışıyor)
            const showValue = it.value > 0 && (selected < 0 || i === selected);
            return (
              <g key={i} onClick={() => onSelect?.(i)} style={{ cursor: onSelect ? 'pointer' : undefined }}>
                {/* Dokunma alanı: çubuk kısa olsa da sütunun tamamı */}
                <rect x={b.x} y={0} width={b.w} height={height} fill="transparent" />
                {b.h > 0 ? (
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={Math.min(6, b.w / 4)} fill={color} opacity={dim ? 0.45 : 1} />
                ) : (
                  <rect x={b.x} y={c.base - 2} width={b.w} height={2} rx={1} style={{ fill: 'var(--surface-3)' }} />
                )}
                {showValue && (
                  <text x={b.cx} y={b.y - 5} textAnchor="middle" className="val">
                    {fmt(it.value, 0)}
                  </text>
                )}
                <text x={b.cx} y={height - 5} textAnchor="middle" className={i === selected ? 'sel' : undefined}>
                  {it.label}
                </text>
              </g>
            );
          })}
          {c.goalY != null && <line x1={0} x2={width} y1={c.goalY} y2={c.goalY} strokeDasharray="4 4" style={{ stroke: 'var(--muted)' }} />}
        </svg>
      )}
    </div>
  );
}

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { layoutChart } from '../chart';
import { fmt } from '../utils';

/** Kapsayıcının genişliği (grafik keskin çizilsin diye piksel piksel) */
function useWidth() {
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
  return [ref, width];
}

/**
 * Basit SVG çizgi grafik. Dokunulan (fare ile üzerine gelinen) noktanın değerleri altta yazar;
 * hiçbir nokta seçili değilse son nokta.
 *   series: [{ key, name, color, dashed, area }]
 *   axes=false: eksensiz küçük grafik (özet ekranı)
 */
export default function LineChart({ data, series, height = 180, axes = true, legend = axes, unit = '', minSpan = 1 }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const gradId = 'lc' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = layoutChart({ data, series, width, height, axes, minSpan });
  const shown = active != null && active < data.length ? active : data.length - 1;
  const areaColor = series.find((s) => s.area)?.color;

  const pick = (e) => {
    if (!c) return;
    const box = e.currentTarget.getBoundingClientRect();
    setActive(c.index(e.clientX - box.left));
  };

  return (
    <div ref={ref} className="chart-wrap">
      {c && (
        <svg
          className="chart"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        >
          {areaColor && (
            <defs>
              <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={areaColor} stopOpacity="0.28" />
                <stop offset="1" stopColor={areaColor} stopOpacity="0" />
              </linearGradient>
            </defs>
          )}
          {axes &&
            c.ticks.map((t, i) => (
              <g key={i}>
                <line className="grid" x1={c.pad.l} x2={width - c.pad.r} y1={c.y(t)} y2={c.y(t)} />
                <text x={c.pad.l - 6} y={c.y(t)} dy="0.32em" textAnchor="end">
                  {fmt(t, c.digits)}
                </text>
              </g>
            ))}
          {axes &&
            c.xLabels.map((i) => (
              <text key={i} x={c.x(i)} y={height - 5} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>
                {data[i].label}
              </text>
            ))}
          {c.area && <path d={c.area} fill={`url(#${gradId})`} />}
          {series.map((s, k) => (
            <path
              key={s.key}
              d={c.lines[k]}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeDasharray={s.dashed ? '5 4' : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {active != null && <line x1={c.x(shown)} x2={c.x(shown)} y1={c.pad.t} y2={c.bottom} style={{ stroke: 'var(--surface-3)' }} />}
          {series.map((s) => {
            const v = data[shown]?.[s.key];
            return Number.isFinite(v) ? (
              <circle key={s.key} cx={c.x(shown)} cy={c.y(v)} r="3.5" fill={s.color} strokeWidth="2" style={{ stroke: 'var(--surface)' }} />
            ) : null;
          })}
        </svg>
      )}
      {legend && c && (
        <div className="legend">
          <span>{data[shown].label}</span>
          {series.map((s) => (
            <span key={s.key}>
              <i style={{ background: s.color }} />
              {s.name}
              <b>
                {fmt(data[shown][s.key])}
                {Number.isFinite(data[shown][s.key]) ? unit : ''}
              </b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

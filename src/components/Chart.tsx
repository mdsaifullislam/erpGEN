export interface Slice { label: string; value: number; color: string }

export const CHART_PALETTE = ['#f56954', '#00a65a', '#f39c12', '#00c0ef', '#3c8dbc', '#605ca8', '#39cccc', '#d81b60', '#ff851b', '#d2d6de'];

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx: number, cy: number, r: number, start: number, end: number) {
  const [sx, sy] = polar(cx, cy, r, start);
  const [ex, ey] = polar(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)} Z`;
}

function Legend({ slices, total }: { slices: Slice[]; total: number }) {
  return (
    <ul className="mt-3 space-y-1 text-sm">
      {slices.map((s) => (
        <li key={s.label} className="flex items-center gap-2">
          <span className="inline-block w-3 h-3 rounded-sm shrink-0" style={{ background: s.color }} />
          <span className="flex-1 truncate">{s.label}</span>
          <span className="text-gray-500">{s.value} ({total > 0 ? Math.round((s.value / total) * 100) : 0}%)</span>
        </li>
      ))}
      {slices.length === 0 && <li className="text-gray-500">No data</li>}
    </ul>
  );
}

export function PieChart({ slices, size = 220 }: { slices: Slice[]; size?: number }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const visible = slices.filter((s) => s.value > 0);
  let angle = 0;
  return (
    <div>
      <div className="flex justify-center">
        <svg width={size} height={size} viewBox="0 0 200 200" role="img">
          {total === 0 && <circle className="chart-empty" cx="100" cy="100" r="90" fill="#e5e7eb" />}
          {visible.length === 1 && <circle cx="100" cy="100" r="90" fill={visible[0].color} />}
          {visible.length > 1 && visible.map((s) => {
            const start = angle;
            const sweep = (s.value / total) * 360;
            angle += sweep;
            return <path key={s.label} d={arcPath(100, 100, 90, start, start + sweep - 0.5)} fill={s.color} stroke="#fff" strokeWidth="1" />;
          })}
        </svg>
      </div>
      <Legend slices={visible} total={total} />
    </div>
  );
}

export function DonutChart({ slices, size = 200 }: { slices: Slice[]; size?: number }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const visible = slices.filter((s) => s.value > 0);
  const r = 80;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div>
      <div className="flex justify-center">
        <svg width={size} height={size} viewBox="0 0 200 200" role="img">
          <circle className="chart-track" cx="100" cy="100" r={r} fill="none" stroke="#e5e7eb" strokeWidth="34" />
          {visible.map((s) => {
            const frac = total > 0 ? s.value / total : 0;
            const dash = Math.max(0, frac * c - 2);
            const el = (
              <circle
                key={s.label} cx="100" cy="100" r={r} fill="none" stroke={s.color} strokeWidth="34"
                strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={-offset}
                transform="rotate(-90 100 100)"
              />
            );
            offset += frac * c;
            return el;
          })}
          <text className="donut-centre-total" x="100" y="96" textAnchor="middle" fontSize="26" fontWeight="700" fill="#444">{total}</text>
          <text className="donut-centre-label" x="100" y="118" textAnchor="middle" fontSize="11" fill="#888">total</text>
        </svg>
      </div>
      <Legend slices={visible} total={total} />
    </div>
  );
}

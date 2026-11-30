// One metric per session (e.g. heaviest weight). Sessions are evenly spaced, like Hevy,
// so bunched-up sessions stay readable. Dots sit on the line (light centre, accent ring);
// the selected one is solid with a soft halo and a vertical guide.
import { Circle, Line, Path } from 'react-native-svg';

import type { Point } from '@/lib/progress';
import { useColors } from '@/theme';

import { ChartFrame, type Geometry } from './chart-frame';

type Props = {
  points: Point[];
  selected: number;
  onSelect: (index: number) => void;
  formatTick: (v: number) => string;
  formatDate: (t: number) => string;
  accessibilityLabel: string;
};

const INSET = 8; // keeps end dots inside the plot

export function LineChart({ points, selected, onSelect, formatTick, formatDate, accessibilityLabel }: Props) {
  const c = useColors();
  const values = points.map((p) => p.value);
  const t0 = points[0]?.t ?? 0;
  const t1 = points[points.length - 1]?.t ?? 0;
  const n = points.length;
  const xOf = (i: number, g: Geometry) =>
    n <= 1 ? (g.left + g.right) / 2 : g.left + INSET + (i / (n - 1)) * (g.right - g.left - 2 * INSET);

  return (
    <ChartFrame
      min={Math.min(...values)}
      max={Math.max(...values)}
      formatTick={formatTick}
      accessibilityLabel={accessibilityLabel}
      onSelect={onSelect}
      hitTest={(x, g) => {
        let best: number | null = null;
        let dist = Infinity;
        points.forEach((_, i) => {
          const d = Math.abs(xOf(i, g) - x);
          if (d < dist) [best, dist] = [i, d];
        });
        return best;
      }}
      xLabels={(g) =>
        // One label when there's one point, or every point falls on the same date.
        points.length === 1 || formatDate(t0) === formatDate(t1)
          ? [{ x: (g.left + g.right) / 2, label: formatDate(t0) }]
          : [
              { x: g.left + 40, label: formatDate(t0) },
              { x: g.right - 40, label: formatDate(t1) },
            ]
      }>
      {(g) => {
        const xy = points.map((p, i) => [xOf(i, g), g.y(p.value)] as const);
        const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
        const sel = xy[selected];
        // Dots on every point only while they stay readable; the selected one always.
        const showDots = points.length <= 24;
        return (
          <>
            {sel ? (
              <Line x1={sel[0]} x2={sel[0]} y1={g.top} y2={g.bottom} stroke={c.accent} strokeOpacity={0.5} strokeWidth={1.5} />
            ) : null}
            {xy.length > 1 ? (
              <Path d={line} stroke={c.accent} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            ) : null}
            {xy.map(([x, y], i) =>
              showDots && i !== selected ? (
                <Circle key={i} cx={x} cy={y} r={4} fill="#FFFFFF" stroke={c.accent} strokeWidth={2.5} />
              ) : null,
            )}
            {sel ? (
              <>
                <Circle cx={sel[0]} cy={sel[1]} r={12} fill={c.accent} fillOpacity={0.3} />
                <Circle cx={sel[0]} cy={sel[1]} r={6.5} fill={c.accent} />
              </>
            ) : null}
          </>
        );
      }}
    </ChartFrame>
  );
}

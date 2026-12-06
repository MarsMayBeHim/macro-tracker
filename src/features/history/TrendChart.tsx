import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDayLabel, parseDateKey } from '../../domain/dates';
import { balanceLabel, energyBalance } from '../../domain/energy';
import { fmt } from '../../domain/numbers';
import { niceTicks, type SeriesPoint } from '../../domain/history';
import styles from './History.module.css';

interface Props {
  title: string;
  dataKey: 'calories' | 'protein';
  unit: string;
  color: string;
  goal: number;
  /** Optional maintenance line (calories chart only). */
  maintenance?: number | null;
  series: SeriesPoint[];
  today: string;
}

function tickLabel(date: string, count: number): string {
  const d = parseDateKey(date);
  return count <= 7
    ? d.toLocaleDateString(undefined, { weekday: 'short' })
    : d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });
}

interface TooltipProps {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
}

/** One series per chart (calories and protein have different scales: never a dual axis). */
export function TrendChart({ title, dataKey, unit, color, goal, maintenance = null, series, today }: Props) {
  const values = series.map((p) => p[dataKey] ?? 0);
  const ticks = niceTicks(Math.max(goal, maintenance ?? 0, ...values));
  const logged = series.filter((p) => p[dataKey] !== null).length;

  const renderTooltip = ({ active, payload }: TooltipProps) => {
    const point = active ? (payload?.[0]?.payload as SeriesPoint | undefined) : undefined;
    if (!point) return null;
    const value = point[dataKey];
    return (
      <div className={styles.tooltip}>
        <div className={styles.tooltipDate}>{formatDayLabel(point.date, today)}</div>
        <div className="num">
          {value === null ? 'Nothing logged' : `${fmt(value)} ${unit}`}
          <span className={styles.tooltipGoal}> · goal {fmt(goal)}</span>
        </div>
        {value !== null && maintenance !== null && (
          <div className={`${styles.tooltipGoal} num`}>{balanceLabel(energyBalance(value, maintenance))}</div>
        )}
      </div>
    );
  };

  return (
    <figure className={`card ${styles.chartCard}`}>
      <figcaption className={styles.chartHead}>
        <span className={styles.chartTitle}>{title}</span>
        <span className={styles.chartLegends}>
          <span className={styles.chartLegend}>
            <span className={styles.goalSwatch} aria-hidden="true" /> Goal {fmt(goal)}
          </span>
          {maintenance !== null && (
            <span className={styles.chartLegend}>
              <span className={styles.maintSwatch} aria-hidden="true" /> Maintenance ≈ {fmt(maintenance)}
            </span>
          )}
        </span>
      </figcaption>
      <div
        className={styles.chartBody}
        role="img"
        aria-label={`${title} per day for the last ${series.length} days, ${logged} days logged, goal ${fmt(goal)} ${unit}${maintenance !== null ? `, maintenance about ${fmt(maintenance)} ${unit}` : ''}. Exact values are in the day list below.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={series}
            margin={{ top: 8, right: 4, bottom: 0, left: -12 }}
            barCategoryGap={series.length > 7 ? 2 : '28%'}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => tickLabel(d, series.length)}
              tickLine={false}
              axisLine={{ stroke: 'var(--border)' }}
              tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
              interval={series.length > 7 ? 'preserveStartEnd' : 0}
              minTickGap={8}
            />
            <YAxis
              domain={[0, ticks[ticks.length - 1]!]}
              ticks={ticks}
              tickFormatter={(v: number) => v.toLocaleString()}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
              width={48}
            />
            <Tooltip content={renderTooltip} cursor={{ fill: 'var(--surface-2)' }} isAnimationActive={false} />
            <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            <ReferenceLine
              y={goal}
              stroke="var(--text-muted)"
              strokeDasharray="5 4"
              strokeWidth={1.5}
              ifOverflow="extendDomain"
            />
            {maintenance !== null && (
              <ReferenceLine
                y={maintenance}
                stroke="var(--brand)"
                strokeDasharray="2 3"
                strokeWidth={2}
                ifOverflow="extendDomain"
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

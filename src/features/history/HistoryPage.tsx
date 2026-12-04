import { useMemo, useState } from 'react';
import { useAppState } from '../../app/AppStateContext';
import { goToTab } from '../../app/routes';
import { EmptyState } from '../../components/EmptyState';
import { SegmentedControl } from '../../components/fields';
import { HistoryIcon } from '../../components/icons';
import { useAllDayTotals } from '../../db/useAllDayTotals';
import { useSettings } from '../../db/SettingsContext';
import { buildSeries, computeStats } from '../../domain/history';
import { DayList } from './DayList';
import { StatTiles } from './StatTiles';
import { TrendChart } from './TrendChart';
import styles from './History.module.css';

const RANGE_OPTIONS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
] as const;

export default function HistoryPage() {
  const days = useAllDayTotals();
  const settings = useSettings();
  const { today, setSelectedDate } = useAppState();
  const [range, setRange] = useState<'7' | '30'>('7');

  const series = useMemo(() => buildSeries(days ?? [], today, Number(range)), [days, today, range]);
  const stats = useMemo(() => computeStats(series, settings.goals), [series, settings.goals]);

  if (!days) return <div className={styles.page} aria-busy="true" />;

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>History</h1>

      {days.length === 0 ? (
        <EmptyState icon={<HistoryIcon size={28} />} title="No history yet">
          Once you log food, your daily totals and trends show up here.
        </EmptyState>
      ) : (
        <>
          <SegmentedControl label="Range" hideLabel options={RANGE_OPTIONS} value={range} onChange={setRange} />
          <StatTiles stats={stats} />
          {stats.loggedDays === 0 && (
            <p className={styles.note}>Nothing logged in this range. Older days are listed below.</p>
          )}
          <TrendChart
            title="Calories"
            dataKey="calories"
            unit="cal"
            color="var(--chart-cal)"
            goal={settings.goals.calories}
            series={series}
            today={today}
          />
          <TrendChart
            title="Protein"
            dataKey="protein"
            unit="g"
            color="var(--chart-protein)"
            goal={settings.goals.protein}
            series={series}
            today={today}
          />
          <DayList
            days={days}
            goals={settings.goals}
            today={today}
            onOpenDay={(date) => {
              setSelectedDate(date);
              goToTab('today');
            }}
          />
        </>
      )}
    </div>
  );
}

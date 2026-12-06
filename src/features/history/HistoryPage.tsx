import { useMemo, useState } from 'react';
import { useAppState } from '../../app/AppStateContext';
import { goToTab } from '../../app/routes';
import { EmptyState } from '../../components/EmptyState';
import { SegmentedControl } from '../../components/fields';
import { HistoryIcon } from '../../components/icons';
import { useAllDayTotals } from '../../db/useAllDayTotals';
import { useSettings } from '../../db/SettingsContext';
import { maintenanceCalories } from '../../domain/energy';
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
  const maintenance = useMemo(() => maintenanceCalories(settings.profile), [settings.profile]);
  const stats = useMemo(
    () => computeStats(series, settings.goals, { today, maintenance }),
    [series, settings.goals, today, maintenance],
  );

  if (!days) return <div className={styles.page} aria-busy="true" />;

  return (
    <div className={styles.page}>
      <h1 className="page-title">History</h1>

      {days.length === 0 ? (
        <EmptyState icon={<HistoryIcon size={28} />} title="No history yet">
          Once you log food, your daily totals and trends show up here.
        </EmptyState>
      ) : (
        <>
          <SegmentedControl label="Range" hideLabel options={RANGE_OPTIONS} value={range} onChange={setRange} />
          <StatTiles stats={stats} maintenance={maintenance} onSetUpMaintenance={() => goToTab('settings')} />
          <p className={styles.note}>
            {stats.loggedDays === 0
              ? stats.todayPending
                ? "Averages start tomorrow: today isn't counted until it's over."
                : 'Nothing logged in this range. Older days are listed below.'
              : `Averages of ${stats.loggedDays} logged ${stats.loggedDays === 1 ? 'day' : 'days'}${stats.todayPending ? ", not counting today until it's over" : ''}.${maintenance !== null ? ' Maintenance is an estimate from your profile.' : ''}`}
          </p>
          <TrendChart
            title="Calories"
            dataKey="calories"
            unit="cal"
            color="var(--chart-cal)"
            goal={settings.goals.calories}
            maintenance={maintenance}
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

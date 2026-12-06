import { useRef } from 'react';
import { CalendarIcon, ChevronLeft, ChevronRight } from '../../components/icons';
import { useAppState } from '../../app/AppStateContext';
import { addDays, formatDayLabel, isValidDateKey, parseDateKey } from '../../domain/dates';
import styles from './DayNav.module.css';

export function DayNav() {
  const { selectedDate, setSelectedDate, today } = useAppState();
  const pickerRef = useRef<HTMLInputElement>(null);
  const isToday = selectedDate === today;

  const fullDate = parseDateKey(selectedDate).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const label = formatDayLabel(selectedDate, today);

  return (
    <div className={styles.nav}>
      <div className={styles.titles}>
        <h1 className={`page-title ${styles.title}`} aria-live="polite">
          {label}
        </h1>
        <p className={styles.sub}>{label === 'Today' || label === 'Yesterday' ? fullDate : 'Viewing a past day'}</p>
      </div>
      <div className={styles.controls}>
        {!isToday && (
          <button type="button" className={`btn ${styles.todayBtn}`} onClick={() => setSelectedDate(today)}>
            Today
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Previous day"
          onClick={() => setSelectedDate(addDays(selectedDate, -1))}
        >
          <ChevronLeft />
        </button>
        <div className={styles.picker}>
          <CalendarIcon size={22} />
          {/* Transparent native date input on top of the icon: tapping opens the OS picker on iOS/Android. */}
          <input
            ref={pickerRef}
            type="date"
            className={styles.pickerInput}
            aria-label="Choose a date"
            value={selectedDate}
            max={today}
            onClick={() => {
              try {
                pickerRef.current?.showPicker();
              } catch {
                // showPicker is unsupported or not allowed here; the native input still works.
              }
            }}
            onChange={(e) => {
              if (isValidDateKey(e.target.value)) setSelectedDate(e.target.value);
            }}
          />
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Next day"
          disabled={isToday}
          onClick={() => setSelectedDate(addDays(selectedDate, 1))}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}

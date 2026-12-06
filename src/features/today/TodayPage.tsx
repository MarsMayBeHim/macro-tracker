import { useState } from 'react';
import { useAppState } from '../../app/AppStateContext';
import { goToTab } from '../../app/routes';
import { useToast } from '../../components/Toast';
import { deleteEntry, restoreEntry, updateEntry } from '../../db/entriesRepo';
import { useSettings } from '../../db/SettingsContext';
import { useCarryOver } from '../../db/useCarryOver';
import { useDayEntries } from '../../db/useDayEntries';
import { formatDayLabel } from '../../domain/dates';
import type { Entry } from '../../domain/types';
import { sumMacros } from '../../domain/totals';
import { AddEntryForm } from './AddEntryForm';
import { Dashboard } from './Dashboard';
import { DayNav } from './DayNav';
import { EntryEditor } from './EntryEditor';
import { SaveAsFoodButton } from './SaveAsFoodButton';
import { EntryList } from './EntryList';
import { WaterCard } from './WaterCard';
import styles from './TodayPage.module.css';

export default function TodayPage() {
  const { selectedDate, today } = useAppState();
  const settings = useSettings();
  const toast = useToast();
  const entries = useDayEntries(selectedDate);
  const carry = useCarryOver(selectedDate, settings);
  const [editing, setEditing] = useState<Entry | null>(null);

  const handleDelete = async (entry: Entry) => {
    setEditing(null);
    const removed = await deleteEntry(entry.id);
    if (!removed) return;
    toast({
      message: `Deleted ${removed.name || 'entry'}`,
      actionLabel: 'Undo',
      onAction: () => void restoreEntry(removed),
    });
  };

  return (
    <div className={styles.page}>
      <DayNav />
      <Dashboard
        totals={sumMacros(entries ?? [])}
        goals={settings.goals}
        proteinOnly={settings.proteinOnlyMode}
        carry={carry}
        isToday={selectedDate === today}
      />
      <WaterCard date={selectedDate} goal={settings.waterGoal} unit={settings.waterUnit} />
      <AddEntryForm
        date={selectedDate}
        pastDayLabel={selectedDate === today ? undefined : formatDayLabel(selectedDate, today)}
        proteinOnly={settings.proteinOnlyMode}
        onOpenSaved={() => goToTab('saved')}
      />
      {entries && (
        <EntryList
          entries={entries}
          proteinOnly={settings.proteinOnlyMode}
          isToday={selectedDate === today}
          onEdit={setEditing}
          onDelete={(e) => void handleDelete(e)}
        />
      )}
      <EntryEditor
        entry={editing}
        proteinOnly={settings.proteinOnlyMode}
        onClose={() => setEditing(null)}
        onDelete={(e) => void handleDelete(e)}
        extraActions={(values) => <SaveAsFoodButton values={values} />}
        onSave={(id, patch) => {
          setEditing(null);
          void updateEntry(id, patch);
        }}
      />
    </div>
  );
}

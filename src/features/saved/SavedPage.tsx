import { useMemo, useState } from 'react';
import { useAppState } from '../../app/AppStateContext';
import { EmptyState } from '../../components/EmptyState';
import { EditIcon, PlusIcon, SavedIcon, SearchIcon } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import {
  addSavedFood,
  deleteSavedFood,
  logSavedFood,
  restoreSavedFood,
  updateSavedFood,
} from '../../db/savedFoodsRepo';
import { useSavedFoods } from '../../db/useSavedFoods';
import { useSettings } from '../../db/SettingsContext';
import { formatDayLabel } from '../../domain/dates';
import { MEAL_LABELS } from '../../domain/meals';
import { filterSavedFoods, sortSavedFoods } from '../../domain/savedFoods';
import type { SavedFood } from '../../domain/types';
import { macroSummary } from '../today/EntryList';
import { LogFoodSheet } from './LogFoodSheet';
import { SavedFoodForm } from './SavedFoodForm';
import styles from './Saved.module.css';

type EditorState = { mode: 'create' } | { mode: 'edit'; food: SavedFood } | null;

export default function SavedPage() {
  const foods = useSavedFoods();
  const settings = useSettings();
  const { selectedDate, today } = useAppState();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [logging, setLogging] = useState<SavedFood | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);

  const visible = useMemo(() => filterSavedFoods(sortSavedFoods(foods ?? []), query), [foods, query]);
  const dayLabel = formatDayLabel(selectedDate, today);

  const handleDelete = async (food: SavedFood) => {
    setEditor(null);
    const removed = await deleteSavedFood(food.id);
    if (removed) {
      toast({ message: `Deleted ${removed.name}`, actionLabel: 'Undo', onAction: () => void restoreSavedFood(removed) });
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.heading}>Saved foods</h1>
          <p className={styles.sub}>
            Tap a food to log it to <strong>{dayLabel === 'Today' ? 'today' : dayLabel}</strong>
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditor({ mode: 'create' })}>
          <PlusIcon size={18} /> New
        </button>
      </div>

      {foods && foods.length > 0 && (
        <div className={styles.search}>
          <SearchIcon size={18} className={styles.searchIcon} />
          <label htmlFor="saved-search" className="visually-hidden">
            Search saved foods
          </label>
          <input
            id="saved-search"
            type="search"
            className={`input ${styles.searchInput}`}
            placeholder="Search"
            value={query}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {foods && foods.length === 0 && (
        <EmptyState icon={<SavedIcon size={28} />} title="No saved foods yet">
          <p>Save foods you eat often, like your usual protein shake, and log them with one tap.</p>
          <button type="button" className={`btn btn-outline ${styles.emptyBtn}`} onClick={() => setEditor({ mode: 'create' })}>
            <PlusIcon size={18} /> Create a saved food
          </button>
        </EmptyState>
      )}

      {foods && foods.length > 0 && visible.length === 0 && (
        <EmptyState icon={<SearchIcon size={26} />} title={`No matches for “${query.trim()}”`}>
          Try a shorter search, or create a new food.
        </EmptyState>
      )}

      {visible.length > 0 && (
        <ul className={`card ${styles.list}`}>
          {visible.map((food) => (
            <li key={food.id} className={styles.row}>
              <button
                type="button"
                className={styles.main}
                onClick={() => setLogging(food)}
                aria-label={`Log ${food.name}, ${food.calories} calories`}
              >
                <span className={styles.line1}>
                  <span className={styles.name}>{food.name}</span>
                  <span className={`${styles.cal} num`}>{Math.round(food.calories).toLocaleString()} cal</span>
                </span>
                <span className={`${styles.line2} num`}>
                  {macroSummary(food, settings.proteinOnlyMode)}
                  {food.timesUsed > 0 && ` · used ${food.timesUsed}×`}
                </span>
              </button>
              <button
                type="button"
                className={`btn btn-ghost btn-icon ${styles.edit}`}
                aria-label={`Edit ${food.name}`}
                onClick={() => setEditor({ mode: 'edit', food })}
              >
                <EditIcon size={20} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <LogFoodSheet
        food={logging}
        date={selectedDate}
        today={today}
        proteinOnly={settings.proteinOnlyMode}
        onClose={() => setLogging(null)}
        onLog={async (food, meal, multiplier) => {
          setLogging(null);
          const { undo } = await logSavedFood(food, { date: selectedDate, meal, multiplier });
          toast({
            message: `Logged ${food.name} to ${MEAL_LABELS[meal].toLowerCase()}`,
            actionLabel: 'Undo',
            onAction: () => void undo(),
          });
        }}
      />

      <Sheet
        open={editor !== null}
        title={editor?.mode === 'edit' ? 'Edit saved food' : 'New saved food'}
        onClose={() => setEditor(null)}
      >
        {editor && (
          <SavedFoodForm
            key={editor.mode === 'edit' ? editor.food.id : 'new'}
            food={editor.mode === 'edit' ? editor.food : undefined}
            proteinOnly={settings.proteinOnlyMode}
            onDelete={(f) => void handleDelete(f)}
            onSubmit={async (values) => {
              const current = editor;
              setEditor(null);
              if (current.mode === 'edit') {
                await updateSavedFood(current.food.id, values);
                toast({ message: 'Saved food updated', duration: 2500 });
              } else {
                await addSavedFood(values);
                toast({ message: `Added ${values.name}`, duration: 2500 });
              }
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

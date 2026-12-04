import { useState } from 'react';
import { BookmarkPlusIcon, CheckIcon } from '../../components/icons';
import { useToast } from '../../components/Toast';
import { saveAsFood } from '../../db/savedFoodsRepo';
import type { Macros } from '../../domain/types';

/** "Save to Saved foods" action for an existing entry (used in the entry editor). */
export function SaveAsFoodButton({ values }: { values: { name: string } & Macros }) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);

  if (!values.name) {
    return <p className="field-hint">Add a name to save this as a reusable food.</p>;
  }
  return (
    <button
      type="button"
      className="btn btn-outline"
      disabled={saved}
      onClick={async () => {
        const { created } = await saveAsFood(values);
        setSaved(true);
        toast({ message: created ? `Saved “${values.name}” to Saved foods` : 'Already in Saved foods', duration: 3000 });
      }}
    >
      {saved ? <CheckIcon size={18} /> : <BookmarkPlusIcon size={18} />}
      {saved ? 'In Saved foods' : 'Save to Saved foods'}
    </button>
  );
}

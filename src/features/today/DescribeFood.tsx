import { useId, useState } from 'react';
import { SparkleIcon } from '../../components/icons';
import type { AiEstimate } from '../../domain/aiEstimate';
import { requestEstimate } from './requestEstimate';
import styles from './AddEntryForm.module.css';

interface Props {
  onEstimate: (estimate: AiEstimate) => void;
}

/** "Describe it": type what you ate, get calories + macros filled into the form for review. */
export function DescribeFood({ onEstimate }: Props) {
  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function estimate() {
    const description = text.trim();
    if (busy || description.length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const res = await requestEstimate(description);
      if (res.ok) {
        onEstimate(res.estimate);
        setText('');
      } else {
        setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.describe}>
      <label htmlFor={id} className="visually-hidden">
        Describe what you ate
      </label>
      <div className={styles.describeRow}>
        <input
          id={id}
          className="input"
          placeholder="Describe it, e.g. 2 eggs and toast"
          value={text}
          maxLength={300}
          autoComplete="off"
          enterKeyHint="search"
          disabled={busy}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void estimate();
            }
          }}
        />
        <button
          type="button"
          className={`btn btn-outline ${styles.estimateBtn}`}
          disabled={busy || text.trim().length < 2}
          onClick={() => void estimate()}
        >
          <SparkleIcon size={18} />
          {busy ? 'Estimating…' : 'Estimate'}
        </button>
      </div>
      {error && (
        <span id={`${id}-err`} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

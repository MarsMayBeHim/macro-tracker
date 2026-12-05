import { useEffect, useId, useRef, useState } from 'react';
import { BarcodeIcon, CameraIcon, SavedIcon, SparkleIcon } from '../../components/icons';
import { estimateErrorMessage, type AiEstimate } from '../../domain/aiEstimate';
import { requestEstimate, type EstimateInput } from './requestEstimate';
import { shrinkImage } from './shrinkImage';
import styles from './AddEntryForm.module.css';

interface Props {
  onEstimate: (estimate: AiEstimate) => void;
  onScan: () => void;
  onOpenSaved: () => void;
}

/**
 * The quick ways to fill the add form: scan a barcode, photograph the meal, pick a saved food, or
 * describe it in words. Text typed before taking a photo is sent along as details ("large bowl").
 */
export function DescribeFood({ onEstimate, onScan, onOpenSaved }: Props) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function run(input: EstimateInput) {
    const res = await requestEstimate(input);
    if (res.ok) {
      onEstimate(res.estimate);
      setText('');
    } else {
      setError(res.error);
    }
  }

  async function estimateText() {
    const description = text.trim();
    if (busy || description.length < 2) return;
    setBusy(true);
    setError(null);
    try {
      await run({ description });
    } finally {
      setBusy(false);
    }
  }

  async function estimatePhoto(file: File) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setPreview(URL.createObjectURL(file));
    try {
      let image;
      try {
        image = await shrinkImage(file);
      } catch {
        setError(estimateErrorMessage('photo_read'));
        return;
      }
      await run({ description: text.trim(), image });
    } finally {
      setBusy(false);
      setPreview(null);
    }
  }

  return (
    <div className={styles.describe}>
      <div className={styles.sources}>
        <button type="button" className={styles.source} disabled={busy} onClick={onScan}>
          <BarcodeIcon size={22} />
          Scan barcode
        </button>
        <button type="button" className={styles.source} disabled={busy} onClick={() => fileRef.current?.click()}>
          <CameraIcon size={22} />
          Snap a photo
        </button>
        <button type="button" className={styles.source} onClick={onOpenSaved}>
          <SavedIcon size={22} />
          Saved foods
        </button>
      </div>
      <label htmlFor={id} className="visually-hidden">
        Describe what you ate
      </label>
      <div className={styles.describeRow}>
        <input
          id={id}
          className="input"
          placeholder="Or describe what you ate"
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
              void estimateText();
            }
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // so the same photo can be picked again
            if (file) void estimatePhoto(file);
          }}
        />
        <button
          type="button"
          className={`btn btn-outline ${styles.estimateBtn}`}
          disabled={busy || text.trim().length < 2}
          onClick={() => void estimateText()}
        >
          <SparkleIcon size={18} />
          {busy && !preview ? 'Estimating…' : 'Estimate'}
        </button>
      </div>
      {preview && (
        <div className={styles.photoStatus} role="status">
          <img src={preview} alt="" className={styles.photoThumb} />
          <span>Looking at your photo…</span>
        </div>
      )}
      {error && (
        <span id={`${id}-err`} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

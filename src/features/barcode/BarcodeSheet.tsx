import { useEffect, useRef, useState, type FormEvent } from 'react';
import { NumberField, SegmentedControl, TextField } from '../../components/fields';
import { Sheet } from '../../components/Sheet';
import type { AiEstimate } from '../../domain/aiEstimate';
import { fmt } from '../../domain/numbers';
import {
  cleanBarcode,
  isValidBarcode,
  productEntryName,
  scaleProduct,
  type Product,
} from '../../domain/openFoodFacts';
import { ENTRY_LIMITS } from '../../domain/constants';
import type { Macros } from '../../domain/types';
import { LOOKUP_ERRORS, requestProduct } from './requestProduct';
import { getDetector, lookupCode } from './scanner';
import styles from './BarcodeSheet.module.css';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Fills the add form (name + numbers + a note about the amount) for review. */
  onUse: (food: AiEstimate) => void;
}

/** "Scan barcode": camera scan (or typed code) → Open Food Facts → choose an amount → fill the add form. */
export function BarcodeSheet({ open, onClose, onUse }: Props) {
  return (
    <Sheet open={open} title="Scan a barcode" onClose={onClose}>
      {open && <BarcodeFlow onUse={onUse} />}
    </Sheet>
  );
}

type Step =
  | { kind: 'scan' }
  | { kind: 'looking'; code: string }
  | { kind: 'found'; product: Product }
  | { kind: 'failed'; code: string; message: string };

function BarcodeFlow({ onUse }: { onUse: (food: AiEstimate) => void }) {
  const [step, setStep] = useState<Step>({ kind: 'scan' });

  async function lookUp(code: string) {
    setStep({ kind: 'looking', code });
    const res = await requestProduct(code);
    setStep(res.ok ? { kind: 'found', product: res.product } : { kind: 'failed', code, message: LOOKUP_ERRORS[res.error] });
  }

  if (step.kind === 'found') {
    return <ProductCard product={step.product} onUse={onUse} onRescan={() => setStep({ kind: 'scan' })} />;
  }
  return (
    <div className={styles.flow}>
      {step.kind === 'scan' ? (
        <CameraView onCode={(code, format) => void lookUp(lookupCode(code, format))} />
      ) : (
        <div className={styles.status} role="status">
          {step.kind === 'looking' ? (
            <>
              <span className={styles.spinner} aria-hidden="true" />
              Looking up {step.code}…
            </>
          ) : (
            <>
              <p className={styles.failText}>{step.message}</p>
              <span className={styles.code}>Barcode {step.code}</span>
              <button type="button" className="btn btn-outline" onClick={() => setStep({ kind: 'scan' })}>
                Scan again
              </button>
            </>
          )}
        </div>
      )}
      <TypedCode disabled={step.kind === 'looking'} onSubmit={(code) => void lookUp(code)} />
    </div>
  );
}

type CameraState = 'starting' | 'scanning' | 'denied' | 'unavailable';

/** Live camera preview that reports the first product barcode it reads. */
function CameraView({ onCode }: { onCode: (code: string, format: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [state, setState] = useState<CameraState>('starting');

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState('unavailable');
        return;
      }
      try {
        const [media, detector] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
          getDetector(),
        ]);
        stream = media;
        if (stopped) return;
        const video = videoRef.current!;
        video.srcObject = media;
        await video.play();
        setState('scanning');
        const tick = async () => {
          if (stopped) return;
          if (video.readyState >= 2) {
            try {
              const [hit] = await detector.detect(video);
              if (hit && !stopped) {
                stopped = true;
                navigator.vibrate?.(40);
                onCodeRef.current(hit.rawValue, hit.format);
                return;
              }
            } catch {
              // a frame that couldn't be read: try the next one
            }
          }
          timer = window.setTimeout(() => void tick(), 120);
        };
        void tick();
      } catch (err) {
        if (stopped) return;
        const name = err instanceof DOMException ? err.name : '';
        setState(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable');
      }
    })();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className={styles.viewfinder} data-state={state}>
      <video ref={videoRef} className={styles.video} playsInline muted aria-label="Camera preview" />
      {state === 'scanning' && <div className={styles.guide} aria-hidden="true" />}
      <p className={styles.viewHint} role="status">
        {state === 'starting' && 'Starting the camera…'}
        {state === 'scanning' && 'Point the camera at the barcode'}
        {state === 'denied' && 'Camera access is off. Allow it in your browser settings, or type the barcode below.'}
        {state === 'unavailable' && "Can't use the camera here. Type the barcode below."}
      </p>
    </div>
  );
}

function TypedCode({ disabled, onSubmit }: { disabled: boolean; onSubmit: (code: string) => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = cleanBarcode(value);
    if (!isValidBarcode(code)) {
      setError('Enter the 8, 12 or 13 digits under the barcode');
      return;
    }
    setError(undefined);
    onSubmit(lookupCode(code));
  };

  return (
    <form onSubmit={submit} noValidate className={styles.typed}>
      <TextField
        label="Or type the barcode"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="search"
        placeholder="e.g. 5000112637922"
        value={value}
        maxLength={20}
        error={error}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" className="btn btn-outline" disabled={disabled || value.trim() === ''}>
        Look up
      </button>
    </form>
  );
}

type Amount = 'serving' | 'pack' | '100' | 'custom';

function ProductCard({ product, onUse, onRescan }: { product: Product; onUse: (f: AiEstimate) => void; onRescan: () => void }) {
  const u = product.unit;
  const options = [
    ...(product.perServing ? [{ value: 'serving' as const, label: '1 serving' }] : []),
    ...(product.per100 && product.packageGrams ? [{ value: 'pack' as const, label: 'Whole pack' }] : []),
    ...(product.per100 ? [{ value: '100' as const, label: `100 ${u}` }, { value: 'custom' as const, label: 'Other' }] : []),
  ];
  const [amount, setAmount] = useState<Amount>(options[0]!.value);
  const [custom, setCustom] = useState(product.servingGrams ? String(product.servingGrams) : '');
  const grams = Number(custom.replace(',', '.'));
  const customOk = Number.isFinite(grams) && grams > 0 && grams <= 5000;

  let macros: Macros | null = null;
  let note = '';
  /** Grams being logged when it's based on per-100 values, to spot more than one entry can hold. */
  let basisGrams: number | null = null;
  if (amount === 'serving' && product.perServing) {
    macros = product.perServing;
    note = `1 serving${product.servingLabel ? ` (${product.servingLabel})` : ''}`;
  } else if (amount === 'pack' && product.per100 && product.packageGrams) {
    basisGrams = product.packageGrams;
    macros = scaleProduct(product.per100, product.packageGrams);
    note = `Whole pack (${product.packageLabel || `${fmt(product.packageGrams)} ${u}`})`;
  } else if (amount === '100' && product.per100) {
    macros = product.per100;
    note = `100 ${u}`;
  } else if (amount === 'custom' && product.per100 && customOk) {
    basisGrams = grams;
    macros = scaleProduct(product.per100, grams);
    note = `${fmt(grams)} ${u}`;
  }

  // Per-entry limits (e.g. 5,000 cal) would silently cap a big pack: say so instead.
  const tooBig =
    basisGrams !== null && product.per100 !== null && (product.per100.calories * basisGrams) / 100 > ENTRY_LIMITS.calories;
  if (tooBig) macros = null;

  return (
    <div className={styles.product}>
      <div>
        <p className={styles.productName}>{product.name || 'Unnamed product'}</p>
        <p className={styles.productMeta}>
          {[
            product.brand,
            product.servingLabel && `Serving ${product.servingLabel}`,
            product.packageLabel && `Pack ${product.packageLabel}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <SegmentedControl
        label="How much?"
        options={options}
        value={amount}
        onChange={setAmount}
        size={options.length > 3 ? 'sm' : 'md'}
      />
      {amount === 'custom' && (
        <NumberField
          label="Amount"
          unit={u}
          value={custom}
          onValueChange={setCustom}
          error={custom && !customOk ? `Enter 1–5,000 ${u}` : undefined}
          autoFocus
          enterKeyHint="done"
        />
      )}
      {tooBig && (
        <p className="field-error" role="alert">
          That's more than {ENTRY_LIMITS.calories.toLocaleString()} cal, the most one entry can hold.{' '}
          {amount === 'custom' ? 'Enter a smaller amount.' : 'Choose Other and log part of it.'}
        </p>
      )}
      <dl className={styles.nutrition} aria-live="polite">
        <div className={styles.kcal}>
          <dt>Calories</dt>
          <dd className="num">{macros ? macros.calories.toLocaleString() : '–'}</dd>
        </div>
        {(['protein', 'carbs', 'fat', 'fiber', 'sugar'] as const).map((k) => (
          <div key={k}>
            <dt>{k[0]!.toUpperCase() + k.slice(1)}</dt>
            <dd className="num">{macros ? `${fmt(macros[k] ?? 0)} g` : '–'}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.actions}>
        <button type="button" className="btn btn-ghost" onClick={onRescan}>
          Scan another
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!macros}
          onClick={() =>
            macros &&
            onUse({
              name: productEntryName(product),
              macros,
              items: [note],
              note: 'From Open Food Facts. Check it against the label.',
            })
          }
        >
          Use this
        </button>
      </div>
    </div>
  );
}

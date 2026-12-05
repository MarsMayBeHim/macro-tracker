import { ENTRY_LIMITS, MAX_NAME_LENGTH } from './constants';
import type { Macros } from './types';

/** What the "Describe it" box puts into the add form. Always shown for review, never logged directly. */
export interface AiEstimate {
  name: string;
  macros: Macros;
  /** e.g. ["2 large egg", "1 slice whole-wheat toast"] */
  items: string[];
  note: string;
}

export type EstimateResult = { ok: true; estimate: AiEstimate } | { ok: false; error: string };

const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fat'] as const;
const round1 = (n: number) => Math.round(n * 10) / 10;

function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

/**
 * Validates the server's answer (which comes from a language model, so nothing is assumed):
 * numbers must be finite and ≥ 0; they're rounded like typed values and capped at the entry limits.
 */
export function parseEstimate(raw: unknown): EstimateResult {
  if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'The estimate came back empty.' };
  const r = raw as Record<string, unknown>;
  const macros = {} as Macros;
  for (const key of MACRO_KEYS) {
    const v = r[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      return { ok: false, error: "Couldn't read the estimate. Try describing it differently." };
    }
    const rounded = key === 'calories' ? Math.round(v) : round1(v);
    macros[key] = Math.min(rounded, ENTRY_LIMITS[key]);
  }
  // Fiber and sugar are optional (an older deployed function doesn't send them): bad or missing → 0.
  for (const key of ['fiber', 'sugar'] as const) {
    const v = r[key];
    macros[key] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(round1(v), ENTRY_LIMITS[key]) : 0;
  }
  if (macros.calories === 0 && macros.protein + macros.carbs + macros.fat > 0) {
    // Keep the entry consistent: derive calories from macros if the model left them out.
    macros.calories = Math.min(Math.round(macros.protein * 4 + macros.carbs * 4 + macros.fat * 9), ENTRY_LIMITS.calories);
  }
  const items = Array.isArray(r.items)
    ? r.items
        .map((it) => {
          if (typeof it === 'string') return text(it, 80);
          if (typeof it !== 'object' || it === null) return '';
          const o = it as Record<string, unknown>;
          return [text(o.amount, 30), text(o.food, 60)].filter(Boolean).join(' ');
        })
        .filter(Boolean)
        .slice(0, 12)
    : [];
  return {
    ok: true,
    estimate: { name: text(r.name, MAX_NAME_LENGTH), macros, items, note: text(r.note, 200) },
  };
}

/** Friendly text for the error codes the estimate-macros function returns. */
export function estimateErrorMessage(code: string | undefined, limit?: number): string {
  switch (code) {
    case 'not_food':
      return "That doesn't look like food. Describe what you ate, e.g. “2 eggs and toast”.";
    case 'daily_limit':
      return `You've used today's ${limit ?? ''} AI estimates. They reset tomorrow.`.replace('  ', ' ');
    case 'bad_image':
    case 'photo_read':
      return "Couldn't use that photo. Try another, or describe the food instead.";
    case 'photo_unsupported':
      return 'Photo estimates need the latest estimate-macros function. Describe the food for now.';
    case 'bad_description':
      return 'Describe the food in a few words (up to 300 characters).';
    case 'not_configured':
      return "AI estimates aren't set up yet.";
    case 'ai_busy':
      return 'The AI is busy right now. Try again in a minute.';
    case 'unauthorized':
      return 'Sign in again to use AI estimates.';
    case 'offline':
      return "You're offline. AI estimates need a connection.";
    default:
      return "Couldn't get an estimate right now. Try again, or enter the numbers yourself.";
  }
}

import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { estimateErrorMessage, parseEstimate, type EstimateResult } from '../../domain/aiEstimate';
import { supabase } from '../../sync/supabase';
import type { EncodedImage } from './shrinkImage';

const isOffline = () => navigator.onLine === false;

export interface EstimateInput {
  /** What was eaten, or extra details for a photo ("large bowl", "no dressing"). */
  description?: string;
  image?: EncodedImage;
}

/** Asks the estimate-macros edge function (supabase/functions) to estimate a described or photographed food. */
export async function requestEstimate(input: EstimateInput): Promise<EstimateResult> {
  if (!supabase) return { ok: false, error: estimateErrorMessage('not_configured') };
  if (isOffline()) return { ok: false, error: estimateErrorMessage('offline') };
  const { data, error } = await supabase.functions.invoke('estimate-macros', {
    body: { description: input.description ?? '', ...(input.image ? { image: input.image } : {}) },
  });
  if (!error) return parseEstimate(data);

  let code: string | undefined;
  let limit: number | undefined;
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    if (res.status === 404) code = 'not_configured'; // function not deployed yet
    try {
      const body = (await res.json()) as { error?: string; limit?: number };
      code = body.error ?? code;
      limit = body.limit;
    } catch {
      // not JSON: keep the generic message
    }
  } else if (error instanceof FunctionsFetchError && isOffline()) {
    code = 'offline';
  }
  // An older deployed function rejects photo-only requests as an empty description.
  if (code === 'bad_description' && input.image && !input.description) code = 'photo_unsupported';
  return { ok: false, error: estimateErrorMessage(code, limit) };
}

import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { estimateErrorMessage, parseEstimate, type EstimateResult } from '../../domain/aiEstimate';
import { supabase } from '../../sync/supabase';

const isOffline = () => navigator.onLine === false;

/** Asks the estimate-macros edge function (supabase/functions) to estimate a described food. */
export async function requestEstimate(description: string): Promise<EstimateResult> {
  if (!supabase) return { ok: false, error: estimateErrorMessage('not_configured') };
  if (isOffline()) return { ok: false, error: estimateErrorMessage('offline') };
  const { data, error } = await supabase.functions.invoke('estimate-macros', { body: { description } });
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
  return { ok: false, error: estimateErrorMessage(code, limit) };
}

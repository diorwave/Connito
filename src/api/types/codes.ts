/**
 * Types for GET /api/v3/eval-status-codes, derived from the real response in
 * src/api/samples/eval-status-codes.json (Step 0). This is reference data —
 * fetched once and cached forever.
 *
 * Shape: { data: { codes: { [code: string]: label } }, meta: { source_contract } }
 */
export interface EvalStatusCodesResponse {
  data: {
    codes: Record<string, string>;
  };
  meta: {
    source_contract: string;
  };
}

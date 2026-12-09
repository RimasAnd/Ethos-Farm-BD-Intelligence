/**
 * Function schema types for RayfinClient.
 *
 * AUTO-GENERATED — do not edit manually.
 * Re-generated automatically when function source files change.
 *
 * If this file is not updating automatically, run:
 *   rayfin dev functions apply
 *
 * The schema is a closed object type: only the function names listed
 * below are accepted by RayfinClient.functions.<name>.invoke(...).
 * Adding, renaming, or changing the signature of a udf.func() call
 * regenerates this file and surfaces type errors at every consumer.
 *
 * IMPORTANT: This file must NOT import any Node.js packages — it is
 * resolved by the frontend app's TypeScript compiler.
 */

export type AppFunctionsSchema = {
  createTenderBatch: {
    input: { requestJson: string };
    output: { ok: true; runIds: string[] } | { ok: false; message: string };
  };
  advanceTenderSearch: {
    input: { runId: string };
    output: { ok: false; message: string } | { ok: true; runId: string; state: 'running' | 'finished' };
  };
  cancelTenderSearch: {
    input: { runId: string };
    output: { ok: false; message: string } | { ok: true; runId: string };
  };
  verifyTenderLead: {
    input: { leadId: string };
    output: { ok: false; message: string } | { ok: true; runId: string };
  };
  startTerminalResearch: {
    input: { region: string; area: string; skipCodes: string };
    output: { ok: true; responseId: string } | { ok: false; code: 'INVALID_INPUT' | 'AUTHENTICATION_FAILED' | 'PROVIDER_REJECTED' | 'PROVIDER_TIMEOUT' | 'RATE_LIMITED' | 'NOT_FOUND' | 'RUN_FAILED' | 'NO_REPORT'; message: string };
  };
  advanceTerminalResearch: {
    input: { responseId: string; step: number };
    output: { ok: false; code: 'INVALID_INPUT' | 'AUTHENTICATION_FAILED' | 'PROVIDER_REJECTED' | 'PROVIDER_TIMEOUT' | 'RATE_LIMITED' | 'NOT_FOUND' | 'RUN_FAILED' | 'NO_REPORT'; message: string } | { ok: true; state: 'running'; responseId: string; step: number; note: null | string } | { ok: true; state: 'answered'; responseId: string; reportText: string; cutOff: boolean; inputTokens: null | number; outputTokens: null | number };
  };
};

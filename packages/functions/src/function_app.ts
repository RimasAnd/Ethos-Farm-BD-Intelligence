import {
  AudienceType,
  UserDataFunctions,
  type RayfinContext,
} from '@microsoft/fabric-user-data-functions';

const udf = new UserDataFunctions();

const FOUNDRY_PROJECT_ENDPOINT =
  'https://adminpaul-1537-resource.services.ai.azure.com/api/projects/adminpaul-2661';
const AGENT_NAME = 'ethos-passenger-airport-researcher';
const AGENT_VERSION = '1';
const START_TIMEOUT_MS = 30_000;
const POLL_TIMEOUT_MS = 20_000;
const MAX_REPORT_CHARS = 60_000;
const RUN_ID_PATTERN = /^resp_[A-Za-z0-9]{10,120}$/;

type FoundryContext = RayfinContext<Record<string, never>, AudienceType.AzureAI>;

type ResearchFailure = {
  ok: false;
  code:
    | 'INVALID_INPUT'
    | 'AUTHENTICATION_FAILED'
    | 'PROVIDER_REJECTED'
    | 'PROVIDER_TIMEOUT'
    | 'NOT_FOUND';
  message: string;
};

type StartResearchResult =
  | { ok: true; runId: string; status: string }
  | ResearchFailure;

type GetResearchResult =
  | {
      ok: true;
      runId: string;
      status: string;
      reportText: string | null;
      truncated: boolean;
      inputTokens: number | null;
      outputTokens: number | null;
    }
  | ResearchFailure;

type FoundryCall =
  | { ok: true; body: unknown }
  | ResearchFailure;

function failure(code: ResearchFailure['code'], message: string): ResearchFailure {
  return { ok: false, code, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function callFoundry(
  ctx: FoundryContext,
  path: string,
  init: { method: 'GET' | 'POST'; body?: string; timeoutMs: number }
): Promise<FoundryCall> {
  let response: Response;
  try {
    response = await fetch(`${FOUNDRY_PROJECT_ENDPOINT}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${ctx.Tokens.AzureAI}`,
        'Content-Type': 'application/json',
      },
      body: init.body,
      signal: AbortSignal.timeout(init.timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return failure('PROVIDER_TIMEOUT', 'The research agent did not respond in time.');
    }
    return failure('PROVIDER_REJECTED', 'The research agent could not be reached.');
  }

  if (response.status === 401 || response.status === 403) {
    return failure(
      'AUTHENTICATION_FAILED',
      'This app identity is not authorised to use the Foundry research agent.'
    );
  }
  if (response.status === 404) {
    return failure('NOT_FOUND', 'The research run was not found.');
  }
  if (!response.ok) {
    return failure(
      'PROVIDER_REJECTED',
      `The research agent rejected the request (HTTP ${String(response.status)}).`
    );
  }
  try {
    return { ok: true, body: (await response.json()) as unknown };
  } catch {
    return failure('PROVIDER_REJECTED', 'The research agent returned an unreadable response.');
  }
}

function lastOutputText(output: unknown): string | null {
  if (!Array.isArray(output)) return null;
  let result: string | null = null;
  for (const item of output) {
    if (!isRecord(item) || item.type !== 'message' || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (isRecord(part) && part.type === 'output_text' && typeof part.text === 'string') {
        result = part.text;
      }
    }
  }
  return result;
}

function tokenCount(usage: unknown, key: string): number | null {
  if (!isRecord(usage)) return null;
  const value = usage[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

udf.func(
  'startAirportResearch',
  async (ctx: FoundryContext, query: string): Promise<StartResearchResult> => {
    const trimmed = typeof query === 'string' ? query.trim() : '';
    if (trimmed.length < 3 || trimmed.length > 500) {
      return failure('INVALID_INPUT', 'Enter a research request of 3 to 500 characters.');
    }

    const result = await callFoundry(ctx, '/openai/v1/responses', {
      method: 'POST',
      timeoutMs: START_TIMEOUT_MS,
      body: JSON.stringify({
        agent_reference: { type: 'agent_reference', name: AGENT_NAME, version: AGENT_VERSION },
        input: trimmed,
        background: true,
        max_tool_calls: 8,
        max_output_tokens: 6000,
      }),
    });
    if (!result.ok) return result;

    const body = result.body;
    if (!isRecord(body) || typeof body.id !== 'string' || !RUN_ID_PATTERN.test(body.id)) {
      return failure('PROVIDER_REJECTED', 'The research agent did not return a run identifier.');
    }
    return {
      ok: true,
      runId: body.id,
      status: typeof body.status === 'string' ? body.status : 'queued',
    };
  },
  []
);

udf.func(
  'getAirportResearch',
  async (ctx: FoundryContext, runId: string): Promise<GetResearchResult> => {
    if (typeof runId !== 'string' || !RUN_ID_PATTERN.test(runId)) {
      return failure('INVALID_INPUT', 'The research run identifier is not valid.');
    }

    const result = await callFoundry(ctx, `/openai/v1/responses/${runId}`, {
      method: 'GET',
      timeoutMs: POLL_TIMEOUT_MS,
    });
    if (!result.ok) return result;

    const body = result.body;
    if (
      !isRecord(body) ||
      !isRecord(body.agent_reference) ||
      body.agent_reference.name !== AGENT_NAME
    ) {
      return failure('NOT_FOUND', 'The research run was not found.');
    }

    const status = typeof body.status === 'string' ? body.status : 'unknown';
    const fullText = status === 'completed' ? lastOutputText(body.output) : null;
    return {
      ok: true,
      runId,
      status,
      reportText: fullText === null ? null : fullText.slice(0, MAX_REPORT_CHARS),
      truncated: fullText !== null && fullText.length > MAX_REPORT_CHARS,
      inputTokens: tokenCount(body.usage, 'input_tokens'),
      outputTokens: tokenCount(body.usage, 'output_tokens'),
    };
  },
  []
);

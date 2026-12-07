import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { advanceResearch } from '../packages/functions/dist/terminal-research.js';

const providerId = 'resp_123456789012345';
const previousId = 'resp_543210987654321';
const runId = 'ea257ca4-67f3-4f16-9004-9869095f2270';

afterEach(() => mock.restoreAll());

function providerResponse(searches, previousResponseId) {
  return {
    id: providerId,
    agent_reference: { name: 'ethos-passenger-airport-researcher', version: '7' },
    status: 'completed',
    previous_response_id: previousResponseId,
    output: [
      ...Array.from({ length: searches }, () => ({ type: 'web_search_call' })),
      { type: 'message', content: [{ type: 'output_text', text: 'I should refine these searches.' }] },
    ],
  };
}

async function retryResearch({ searches, step = 0, earlierSearches = 0 }) {
  const requests = [];
  const updates = [];
  const run = {
    id: runId, status: 'running', requestedAt: new Date().toISOString(),
    responseId: providerId, step, agentVersion: '7', iataCode: 'LHR',
    terminalKey: 'LHR|5', reportJson: '',
  };
  const selection = {
    where: () => selection,
    findFirst: async () => run,
  };
  const ctx = {
    Tokens: { AzureAI: 'test-token' },
    getDataClient: () => ({
      TerminalResearchRun: {
        select: () => selection,
        update: async (...args) => { updates.push(args); },
      },
    }),
  };
  mock.method(globalThis, 'fetch', async (url, options) => {
    if (options.method === 'POST') {
      requests.push(JSON.parse(options.body));
      return Response.json({ id: 'resp_987654321098765' });
    }
    return Response.json(url.endsWith(previousId)
      ? providerResponse(earlierSearches)
      : providerResponse(searches, step ? previousId : null));
  });
  const result = await advanceResearch(ctx, runId, step);
  return { result, request: requests[0], updates };
}

test('a planning-only response can finish research instead of being forced to stop', async () => {
  const { result, request, updates } = await retryResearch({ searches: 2 });
  assert.equal(result.state, 'running');
  assert.equal(request.max_tool_calls, 6);
  assert.equal(request.tool_choice, undefined);
  assert.match(request.input, /Continue the research pass/);
  assert.equal(updates[0][1].step, 1);
});

test('completion retries count searches already used in earlier responses', async () => {
  const { request } = await retryResearch({ searches: 3, step: 1, earlierSearches: 4 });
  assert.equal(request.max_tool_calls, 1);
});

test('an exhausted search allowance only permits final report formatting', async () => {
  const { request } = await retryResearch({ searches: 4, step: 1, earlierSearches: 4 });
  assert.equal(request.tool_choice, 'none');
  assert.equal(request.max_tool_calls, undefined);
  assert.match(request.input, /research phase is finished/);
});

test('the last retry requests a compact report with tools disabled and output headroom', async () => {
  const { result, request, updates } = await retryResearch({ searches: 2, step: 2 });
  assert.equal(result.state, 'running');
  assert.equal(request.tool_choice, 'none');
  assert.equal(request.max_tool_calls, undefined);
  assert.equal(request.max_output_tokens, 32000);
  assert.match(request.input, /under 9000 characters/);
  assert.equal(updates[0][1].step, 3);
});

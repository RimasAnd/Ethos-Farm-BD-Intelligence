import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { advanceTenderSearch, cancelTenderSearch, noticeIdentity, qualifyTenderLeads } from '../packages/functions/dist/tender-research.js';
import { isClosedOfficialTender, parseOfficialTender } from '../packages/functions/dist/find-a-tender.js';
import { decodeResearchReport, encodeResearchReport, parseTenderReport } from '../packages/shared/dist/index.js';

afterEach(() => mock.restoreAll());

test('notice identity ignores tracking parameters and follows stable official references', () => {
  const notice = { buyer: 'Synthetic buyer', reference: 'TEST-1', sourceUrl: 'https://example.org/notice?utm_source=a' };
  assert.equal(noticeIdentity('airport', notice), noticeIdentity('airport', { ...notice, sourceUrl: 'https://example.org/amended' }));
  assert.notEqual(noticeIdentity('airport', notice), noticeIdentity('airport', { ...notice, reference: 'TEST-2' }));
  assert.equal(noticeIdentity('airport', { ...notice, reference: '' }),
    noticeIdentity('airport', { ...notice, reference: '', sourceUrl: 'https://example.org/notice?utm_source=b' }));
});

const runId = '11111111-1111-4111-a111-111111111111';
const airportId = '22222222-2222-4222-a222-222222222222';
const knowledgeId = '33333333-3333-4333-a333-333333333333';
const terminalId = '44444444-4444-4444-a444-444444444444';
const responseId = 'resp_123456789012345';
function cancellationFixture(status = 'queued', steps = []) {
  const run = { id: runId, airport_id: airportId, activeKey: airportId, status, responseId: status === 'running' ? responseId : '', errorMessage: '' };
  const query = items => {
    let filter;
    const rows = () => Array.isArray(items) ? items.filter(item => !filter?.operationKey ||
      (filter.operationKey.eq ? item.operationKey === filter.operationKey.eq : item.operationKey.startsWith(filter.operationKey.startsWith))) : items;
    return {
      where(value) { filter = value; return this; }, orderBy() { return this; },
      async findFirst() { const result = rows(); return Array.isArray(result) ? result[0] ?? null : result; },
      first() { return { executePaginated: async () => ({ items: rows(), hasNextPage: false }) }; },
    };
  };
  const ctx = { Tokens: { AzureAI: 'synthetic-test-token' }, getDataClient: () => ({
    TenderSearchRun: { select: () => query(run), update: async (_key, patch) => Object.assign(run, patch) },
    TenderSearchStep: {
      select: () => query(steps),
      create: async input => { steps.push(input); return input; },
      update: async (key, patch) => Object.assign(steps.find(step => step.id === key.id), patch),
      delete: async key => { const index = steps.findIndex(step => step.id === key.id); if (index >= 0) steps.splice(index, 1); },
    },
    TenderLead: { select: () => query(null) },
  }) };
  return { ctx, run, steps };
}
test('cancelling a queued search persists a terminal state and releases its airport without provider work', async () => {
  const { ctx, run } = cancellationFixture();
  const fetch = mock.method(globalThis, 'fetch', async () => { throw new Error('No provider call expected'); });
  assert.deepEqual(await cancelTenderSearch(ctx, runId), { ok: true, runId });
  assert.equal(run.status, 'cancelled');
  assert.equal(run.activeKey, runId);
  assert.ok(run.completedAt);
  const result = await advanceTenderSearch(ctx, runId);
  assert.equal(result.state, 'finished', JSON.stringify(result));
  assert.equal(fetch.mock.calls.length, 0);
});
test('cancellation stops submitted responses but retains already completed provider work', async () => {
  const otherId = 'resp_999999999999999';
  const { ctx, run } = cancellationFixture('running', [
    { operationKey: `${runId}:0`, responseId },
    { operationKey: `${runId}:1`, responseId: otherId },
    { operationKey: `${runId}:official:1`, responseId: '' },
  ]);
  const calls = [];
  mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options.method]);
    assert.equal(run.status, 'cancelled');
    const id = url.includes(otherId) ? otherId : responseId;
    return Response.json({ id, status: options.method === 'POST' ? 'cancelled' : id === otherId ? 'completed' : 'in_progress' });
  });
  assert.equal((await cancelTenderSearch(ctx, runId)).ok, true);
  assert.deepEqual(calls.filter(call => call[1] === 'POST'), [[
    `https://adminpaul-1537-resource.services.ai.azure.com/api/projects/adminpaul-2661/openai/v1/responses/${responseId}/cancel`, 'POST',
  ]]);
  assert.equal(run.errorMessage, '');
  assert.equal(run.activeKey, runId);
});
test('provider cancellation failures persist the stop and airport lock and can be retried', async () => {
  const { ctx, run } = cancellationFixture('running');
  let available = false;
  mock.method(globalThis, 'fetch', async () => available ? Response.json({ id: responseId, status: 'cancelled' }) : new Response('', { status: 503 }));
  assert.equal((await cancelTenderSearch(ctx, runId)).ok, false);
  assert.equal(run.status, 'cancelled');
  assert.equal(run.activeKey, airportId);
  assert.match(run.errorMessage, /Retry cancellation/);
  assert.equal((await advanceTenderSearch(ctx, runId)).state, 'finished');
  available = true;
  assert.equal((await cancelTenderSearch(ctx, runId)).ok, true);
  assert.equal(run.errorMessage, '');
  assert.equal(run.activeKey, runId);
});
test('cancellation does not claim success for an unconfirmed provider submission', async () => {
  const { ctx, run } = cancellationFixture('queued', [{ operationKey: `${runId}:0`, responseId: '' }]);
  const result = await cancelTenderSearch(ctx, runId);
  assert.equal(result.ok, false);
  assert.match(result.message, /no confirmed response identifier/);
  assert.equal(run.activeKey, airportId);
});
test('a checker whose provider poll returns after cancellation cannot continue or save its result', async () => {
  const { ctx, run } = cancellationFixture('running');
  Object.assign(run, { requestedAt: new Date().toISOString(), batchId: runId, iataCode: 'XXX', step: 0,
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]), criteriaJson: JSON.stringify([{ id: knowledgeId }]) });
  const fetch = mock.method(globalThis, 'fetch', async () => {
    run.status = 'cancelled';
    return Response.json(response(1));
  });
  assert.equal((await advanceTenderSearch(ctx, runId)).state, 'finished');
  assert.equal(run.status, 'cancelled');
  assert.equal(fetch.mock.calls.length, 1);
});
test('the durable cancellation request survives a late checker overwriting the run status', async () => {
  const { ctx, run } = cancellationFixture();
  await cancelTenderSearch(ctx, runId);
  run.status = 'running';
  const fetch = mock.method(globalThis, 'fetch', async () => { throw new Error('No provider launch expected'); });
  assert.equal((await advanceTenderSearch(ctx, runId)).state, 'finished');
  assert.equal(run.status, 'cancelled');
  assert.equal(fetch.mock.calls.length, 0);
});
test('a submission that returns after cancellation is cancelled instead of resurrecting the run', async () => {
  const { ctx, run } = cancellationFixture('running');
  Object.assign(run, { requestedAt: new Date().toISOString(), batchId: runId, iataCode: 'XXX', step: 0, agentVersion: '1',
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]), criteriaJson: JSON.stringify([{ id: knowledgeId }]) });
  const lateId = 'resp_999999999999999';
  const posts = [];
  mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/responses')) {
      posts.push(url);
      assert.equal((await cancelTenderSearch(ctx, runId)).ok, false);
      return Response.json({ id: lateId });
    }
    if (url.endsWith('/cancel')) {
      posts.push(url);
      return Response.json({ id: lateId, status: 'cancelled' });
    }
    return Response.json(url.endsWith(lateId) ? { id: lateId, status: 'in_progress' } : { ...response(1), id: responseId });
  });
  const result = await advanceTenderSearch(ctx, runId);
  assert.equal(result.state, 'finished', JSON.stringify(result));
  assert.equal(run.status, 'cancelled');
  assert.equal(run.errorMessage, '');
  assert.equal(run.activeKey, runId);
  assert.equal(posts.length, 2);
  assert.ok(posts[1].endsWith(`/${lateId}/cancel`));
});
function response(searches, previousId) {
  return { agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' },
    status: 'completed', previous_response_id: previousId,
    output: [...Array.from({ length: searches }, () => ({ type: 'web_search_call' })),
      { type: 'message', content: [{ type: 'output_text', text: 'Planning only, no report yet.' }] }] };
}
async function retry({ searches, step = 0, earlier = 0, claimExists = false, verificationLead = null }) {
  const requests = [];
  const run = { id: runId, airport_id: airportId, batchId: runId, iataCode: 'LHR',
    requestedAt: new Date().toISOString(), status: 'running', responseId, step, agentVersion: '1',
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]),
    criteriaJson: JSON.stringify([{ id: knowledgeId }]) };
  const query = value => ({ where(filter) { if (filter.operationKey?.eq === `${runId}:cancel`) value = null; return this; }, async findFirst() { return value; } });
  const ctx = { Tokens: { AzureAI: 'synthetic-test-token' }, getDataClient: () => ({
    TenderSearchRun: { select: () => query(run), update: async () => ({}) },
    TenderLead: { select: () => query(verificationLead) },
    TenderSearchStep: {
      select: () => query(claimExists ? { id: 'step', responseId: '', createdAt: new Date().toISOString() } : null),
      create: async input => input, update: async () => ({}),
    },
  }) };
  mock.method(globalThis, 'fetch', async (url, options) => {
    if (options.method === 'POST') { requests.push(JSON.parse(options.body)); return Response.json({ id: 'resp_999999999999999' }); }
    return Response.json(url.endsWith('resp_000000000000000') ? response(earlier) : response(searches, step ? 'resp_000000000000000' : null));
  });
  await advanceTenderSearch(ctx, runId);
  return requests;
}
test('tender continuations count earlier searches within the twenty-call ceiling', async () => {
  const requests = await retry({ searches: 8, earlier: 10, step: 1 });
  assert.equal(requests[0].max_tool_calls, 2);
});
test('an exhausted tender search budget only permits formatting retrieved evidence', async () => {
  const requests = await retry({ searches: 10, earlier: 10, step: 1 });
  assert.equal(requests[0].tool_choice, 'none');
  assert.equal(requests[0].max_tool_calls, undefined);
  assert.equal(requests[0].max_output_tokens, 24000);
});
test('a lead verification continuation respects its smaller search budget', async () => {
  const requests = await retry({ searches: 3, earlier: 4, step: 1, verificationLead: { title: 'Synthetic lead' } });
  assert.equal(requests[0].max_tool_calls, 1);
  const exhausted = await retry({ searches: 4, earlier: 4, step: 1, verificationLead: { title: 'Synthetic lead' } });
  assert.equal(exhausted[0].tool_choice, 'none');
  assert.equal(exhausted[0].max_tool_calls, undefined);
});
test('an already claimed provider submission is not sent again by another checker', async () => {
  assert.equal((await retry({ searches: 1, claimExists: true })).length, 0);
});

test('a citation-backed notice is saved with separated dates, evidence, criteria and a stable identity', async () => {
  const requestedAt = new Date().toISOString();
  const run = { id: runId, airport_id: airportId, batchId: runId, airportName: 'Synthetic airport', iataCode: 'XXX',
    requestedAt, status: 'running', responseId, step: 0, agentVersion: '1',
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]),
    criteriaJson: JSON.stringify([{ id: knowledgeId }]) };
  const notice = {
    title: 'Synthetic backend test notice', buyer: 'Synthetic buyer', reference: 'TEST-1',
    summary: 'Synthetic test data, not a real tender.', stage: 'open', scope: 'terminal',
    terminalIds: [terminalId], verticals: ['people'], sourceUrl: 'https://example.org/synthetic-test',
    sourceTitle: 'Synthetic primary source', sourceQuote: 'Synthetic evidence.',
    publishedDate: null, submissionDeadline: '2099-01-15', deadlineText: '15 January 2099 at noon UTC',
    contractStartDate: null, contractEndDate: null, score: { service: 40, scope: 20, evidence: 20, timing: 10 },
    relevanceReason: 'Synthetic test match.', matchedKnowledgeIds: [knowledgeId],
    exclusionConcerns: '', eligibilityUnknowns: 'Synthetic unverified eligibility.',
  };
  const report = { iataCode: 'XXX', summary: 'Synthetic research report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Synthetic source', url: notice.sourceUrl, outcome: 'read' }],
    notices: [notice], leads: [], limitations: [] };
  const updates = [];
  const creates = [];
  const query = value => ({ where() { return this; }, async findFirst() { return value; } });
  const ctx = { Tokens: { AzureAI: 'synthetic-test-token' }, getDataClient: () => ({
    TenderSearchRun: { select: () => query(run), update: async (_key, patch) => updates.push(patch) },
    TenderNotice: { select: () => query(null), create: async input => creates.push(input) },
    TenderSearchStep: { select: () => query(null) },
  }) };
  mock.method(globalThis, 'fetch', async () => Response.json({
    agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' }, status: 'completed',
    output: [{ type: 'web_search_call' }, { type: 'message', content: [{
      type: 'output_text', text: JSON.stringify(report), annotations: [{ type: 'url_citation', url: notice.sourceUrl }],
    }] }],
  }));
  assert.equal((await advanceTenderSearch(ctx, runId)).state, 'finished');
  assert.equal(creates.length, 1);
  assert.equal(creates[0].submissionDeadline, '2099-01-15');
  assert.equal(creates[0].contractStartDate, '');
  assert.equal(creates[0].relevanceScore, 90);
  assert.equal(creates[0].lastRunId, runId);
  assert.equal(creates[0].noticeKey, noticeIdentity(airportId, notice));
  assert.deepEqual(JSON.parse(creates[0].detailJson + creates[0].detailPart02 + creates[0].detailPart03), notice);
  assert.equal(updates[0].status, 'completed');
});

const officialUrl = 'https://www.find-tender.service.gov.uk/Notice/123456-2099';
function officialPackage(status = 'active', endDate = '2099-01-08T12:00:00Z') {
  return { releases: [{ date: '2026-01-06T15:17:51Z', tag: ['tender'], buyer: { name: 'Synthetic Airport Operations Ltd' },
    tender: { id: 'SYN-1', title: 'Synthetic official retail analytics', status, description: 'Synthetic official description.',
      tenderPeriod: { endDate }, lots: [{ contractPeriod: { durationInDays: 720 } }] } }] };
}
async function officialRun(report, { status, endDate, version = '1' } = {}) {
  const run = { id: runId, airport_id: airportId, batchId: runId, airportName: 'Synthetic airport', iataCode: 'XXX',
    requestedAt: new Date().toISOString(), status: 'running', responseId, step: 0, agentVersion: version,
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]),
    criteriaJson: JSON.stringify([{ id: knowledgeId }]), reportJson: '' };
  const posts = [], creates = [], stepCreates = [], updates = [];
  const query = value => ({ where() { return this; }, async findFirst() { return value; } });
  const ctx = { Tokens: { AzureAI: 'synthetic-test-token' }, getDataClient: () => ({
    TenderSearchRun: { select: () => query(run), update: async (_key, patch) => updates.push(patch) },
    TenderSearchStep: { select: () => query(null), create: async input => { stepCreates.push(input); return input; }, update: async () => ({}) },
    TenderNotice: { select: () => query(null), create: async input => creates.push(input) },
  }) };
  mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('ocdsReleasePackages/123456-2099')) return Response.json(officialPackage(status, endDate));
    if (options?.method === 'POST') { posts.push(JSON.parse(options.body)); return Response.json({ id: 'resp_999999999999999' }); }
    return Response.json({ agent_reference: { name: 'ethos-terminal-tender-researcher', version }, status: 'completed',
      output: [{ type: 'web_search_call' }, { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(report), annotations: [] }] }] });
  });
  const result = await advanceTenderSearch(ctx, runId);
  return { result, posts, creates, stepCreates, updates };
}
const officialNotice = {
  title: 'Agent title', buyer: 'Agent buyer', reference: '', summary: 'Synthetic test data, not a real tender.', stage: 'open',
  scope: 'airport-wide', terminalIds: [], verticals: ['people'], sourceUrl: officialUrl, sourceTitle: 'Find a Tender',
  sourceQuote: 'Synthetic.', publishedDate: null, submissionDeadline: null, deadlineText: '', contractStartDate: null,
  contractEndDate: null, score: { service: 30, scope: 10, evidence: 20, timing: 10 }, relevanceReason: 'Synthetic match.',
  matchedKnowledgeIds: [knowledgeId], exclusionConcerns: '', eligibilityUnknowns: 'Synthetic unknowns.',
};
const officialReport = notices => ({ iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
  sourcesChecked: [{ title: 'Find a Tender', url: officialUrl, outcome: notices.length ? 'read' : 'blocked' },
    { title: 'Synthetic airport news', url: 'https://example.org/synthetic-news', outcome: 'no-notices' }],
  notices, leads: notices.length ? [] : [{ title: 'Possible notice', reason: 'Find a Tender page blocked.', sourceUrl: officialUrl }],
  limitations: [] });

test('a Find a Tender lead triggers one no-search review with the official record', async () => {
  const { result, posts, creates, stepCreates } = await officialRun(officialReport([]));
  assert.equal(result.state, 'running');
  assert.equal(creates.length, 0);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].tool_choice, 'none');
  assert.equal(posts[0].previous_response_id, responseId);
  assert.match(posts[0].input, /"submissionDeadline":"2099-01-08"/);
  assert.match(posts[0].input, /compact valid JSON immediately, with concise reasons/);
  assert.ok(stepCreates.some(step => step.operationKey === `${runId}:official:1`));
});
test('a Find a Tender notice is saved with official dates without a provider citation', async () => {
  const { result, creates } = await officialRun(officialReport([officialNotice]));
  assert.equal(result.state, 'finished');
  assert.equal(creates.length, 1);
  assert.equal(creates[0].title, 'Synthetic official retail analytics');
  assert.equal(creates[0].buyer, 'Synthetic Airport Operations Ltd');
  assert.equal(creates[0].publishedDate, '2026-01-06');
  assert.equal(creates[0].submissionDeadline, '2099-01-08');
});
test('an active official record without a deadline remains a lead, not a confirmed open notice', async () => {
  const { result, creates, updates } = await officialRun(officialReport([officialNotice]), { endDate: null });
  assert.equal(result.state, 'finished');
  assert.equal(creates.length, 0);
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.leads.length, 1);
  assert.equal(saved.leads[0].sourceUrl, officialUrl);
  assert.equal(saved.leads[0].evidence.status, 'unknown');
  assert.match(saved.leads[0].reason, /deadline/);
});
test('a closed official record is excluded from tenders and leads', async () => {
  const { result, posts, creates, updates } = await officialRun(officialReport([officialNotice]), { status: 'complete' });
  assert.equal(result.state, 'finished');
  assert.equal(posts.length, 0);
  assert.equal(creates.length, 0);
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.leads.length, 0);
  assert.match(saved.limitations[0], /excluded/);
});
test('a lead with an expired official deadline is excluded even if the agent marks it unknown', async () => {
  const report = officialReport([]);
  report.sourcesChecked[0].outcome = 'read';
  report.leads[0].evidence = { buyer: 'Synthetic airport buyer', procurementScope: 'Passenger training',
    sourceQuote: 'Synthetic description.', status: 'unknown', submissionDeadline: null };
  const { result, updates } = await officialRun(report, { endDate: '2020-01-01T12:00:00Z', version: '2' });
  assert.equal(result.state, 'finished');
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.leads.length, 0);
  assert.match(saved.limitations.join(' '), /excluded/);
});

async function advanceWith(providerBody, extraGet = () => null, { step = 1, steps = {}, savedReport = null, version = '1' } = {}) {
  const run = { id: runId, airport_id: airportId, batchId: runId, airportName: 'Synthetic airport', iataCode: 'XXX',
    requestedAt: new Date().toISOString(), status: 'running', responseId, step, agentVersion: version,
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]),
    criteriaJson: JSON.stringify([{ id: knowledgeId }]), ...(savedReport ? encodeResearchReport(JSON.stringify(savedReport)) : { reportJson: '' }) };
  const posts = [], stepCreates = [], updates = [];
  const ctx = { Tokens: { AzureAI: 'synthetic-test-token' }, getDataClient: () => ({
    TenderSearchRun: { select: () => ({ where() { return this; }, async findFirst() { return run; } }), update: async (_k, patch) => updates.push(patch) },
    TenderLead: { select: () => ({ where() { return this; }, async findFirst() { return null; } }) },
    TenderSearchStep: {
      select: () => { let key; return { where(filter) { key = filter.operationKey.eq; return this; }, async findFirst() { return steps[key] ?? null; } }; },
      create: async input => { stepCreates.push(input); return input; }, update: async () => ({}),
    },
  }) };
  mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('ocdsReleasePackages/123456-2099')) return Response.json(officialPackage());
    if (options?.method === 'POST') { posts.push(JSON.parse(options.body)); return Response.json({ id: 'resp_999999999999999' }); }
    const extra = extraGet(String(url));
    if (extra) return Response.json(extra);
    return Response.json(String(url).endsWith('resp_000000000000000') ? response(0) : providerBody);
  });
  const result = await advanceTenderSearch(ctx, runId);
  return { result, posts, stepCreates, updates };
}
test('a token-limited official review retains the earlier report and explains the cutoff', async () => {
  const savedReport = { iataCode: 'XXX', summary: 'Synthetic earlier report.', coverage: 'partial',
    sourcesChecked: [], notices: [], leads: [], limitations: ['Synthetic coverage limitation.'] };
  const body = { agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' },
    status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' },
    previous_response_id: 'resp_000000000000000', output: [] };
  const { result, updates, posts } = await advanceWith(body, () => null,
    { savedReport, steps: { [`${runId}:official:1`]: { id: 'official-marker' } } });
  assert.equal(result.state, 'finished');
  assert.equal(posts.length, 0);
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.summary, savedReport.summary);
  assert.equal(saved.coverage, 'partial');
  assert.match(saved.limitations.at(-1), /output token limit/);
  const truncated = { ...body, output: [{ type: 'message', content: [{ type: 'output_text', text: '{"iataCode":' }] }] };
  const second = await advanceWith(truncated, () => null,
    { savedReport, steps: { [`${runId}:official:1`]: { id: 'official-marker' } } });
  assert.match(JSON.parse(decodeResearchReport(second.updates[0])).limitations.at(-1), /output token limit/);
});
test('a correction step receives official records for Find a Tender notices the search cited', async () => {
  const body = response(3, 'resp_000000000000000');
  body.output[3].content[0].annotations = [{ type: 'url_citation', url: officialUrl }];
  const { posts, stepCreates } = await advanceWith(body);
  assert.equal(posts.length, 1);
  assert.match(posts[0].input, /official UK Find a Tender records/);
  assert.match(posts[0].input, /"submissionDeadline":"2099-01-08"/);
  assert.ok(stepCreates.some(step => step.operationKey === `${runId}:official:2`));
});
test('only specific, current prospects with cited readable public evidence survive qualification', () => {
  const url = 'https://example.org/synthetic-public-reference';
  const evidence = { buyer: 'Synthetic airport buyer', procurementScope: 'Passenger service training',
    sourceQuote: 'Synthetic reference to a specific procurement.', status: 'unknown', submissionDeadline: null };
  const lead = { title: 'Synthetic passenger training procurement', reason: 'Potential fit; portal documents require login.', sourceUrl: url, evidence };
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Public reference', url, outcome: 'read' },
      { title: 'Buying plan', url: 'https://example.org/buying-plan', outcome: 'read' }],
    notices: [], leads: [
      lead,
      { title: 'Buying plan', reason: 'Check the site.', sourceUrl: 'https://example.org/buying-plan' },
      { ...lead, title: 'Closed', evidence: { ...evidence, status: 'closed' } },
      { ...lead, title: 'Awarded', evidence: { ...evidence, status: 'awarded' } },
      { ...lead, title: 'Past deadline', evidence: { ...evidence, submissionDeadline: '2020-01-01' } },
      { ...lead, title: 'Uncited', sourceUrl: 'https://example.org/uncited' },
    ], limitations: [] };
  const parsed = parseTenderReport(JSON.stringify(report), { iataCode: 'XXX', terminalIds: [terminalId],
    verticals: ['people'], knowledgeIds: [knowledgeId], asOf: '2026-01-01T00:00:00Z' });
  const filtered = qualifyTenderLeads(parsed, new Set([url, 'https://example.org/buying-plan']), new Map(), '2026-01-01');
  assert.equal(filtered.leads.length, 1);
  assert.equal(filtered.leads[0].sourceUrl, lead.sourceUrl);
  assert.match(filtered.leads[0].reason, /Deadline not verified/);
  assert.equal(filtered.sourcesChecked.length, 2);
  assert.match(filtered.limitations[0], /5 potential leads were excluded/);
  assert.equal(qualifyTenderLeads({ ...parsed, leads: [lead], sourcesChecked: [{ title: 'Blocked', url, outcome: 'blocked' }] },
    new Set([url]), new Map(), '2026-01-01').leads.length, 0);
});
test('a specific public reference survives the search flow while a generic portal remains only a checked source', async () => {
  const publicUrl = 'https://example.org/synthetic-specific-procurement';
  const portalUrl = 'https://example.org/synthetic-buying-plan';
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Public reference', url: publicUrl, outcome: 'read' },
      { title: 'Buying plan', url: portalUrl, outcome: 'read' }], notices: [], limitations: [],
    leads: [{ title: 'Synthetic procurement', reason: 'Potential service match; full documents require login.', sourceUrl: publicUrl,
      evidence: { buyer: 'Synthetic buyer', procurementScope: 'Passenger service training',
        sourceQuote: 'Synthetic specific procurement.', status: 'unknown', submissionDeadline: null } },
    { title: 'Generic buying plan', reason: 'Check the website.', sourceUrl: portalUrl }] };
  const body = { agent_reference: { name: 'ethos-terminal-tender-researcher', version: '2' }, status: 'completed',
    output: [{ type: 'web_search_call' }, { type: 'message', content: [{ type: 'output_text',
      text: JSON.stringify(report), annotations: [{ type: 'url_citation', url: publicUrl }, { type: 'url_citation', url: portalUrl }] }] }] };
  const { result, updates } = await advanceWith(body, () => null, { step: 0, version: '2' });
  assert.equal(result.state, 'finished');
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.leads.length, 1);
  assert.equal(saved.leads[0].sourceUrl, publicUrl);
  assert.match(saved.leads[0].reason, /Deadline not verified/);
  assert.equal(saved.sourcesChecked.length, 2);
  assert.match(saved.limitations[0], /1 potential lead was excluded/);
});
test('version 3 keeps specific cited search-result prospects as labelled leads but still drops expired and generic ones', () => {
  const url = 'https://example.org/bids/synthetic-rfp-123';
  const evidence = { buyer: 'Synthetic airport buyer', procurementScope: 'Customer service training',
    sourceQuote: 'Synthetic RFP 123 snippet.', status: 'unknown', submissionDeadline: null, sourceAccess: 'search-result' };
  const lead = { title: 'Synthetic RFP 123', reason: 'Potential fit.', sourceUrl: url, evidence };
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'partial',
    sourcesChecked: [{ title: 'Blocked page', url, outcome: 'blocked' }], notices: [], limitations: ['Synthetic block.'],
    leads: [lead,
      { ...lead, title: 'Expired', evidence: { ...evidence, submissionDeadline: '2025-12-01' } },
      { ...lead, title: 'Portal home', sourceUrl: 'https://example.org/' },
      { ...lead, title: 'Uncited', sourceUrl: 'https://example.org/bids/uncited' }] };
  const parsed = parseTenderReport(JSON.stringify(report), { iataCode: 'XXX', terminalIds: [terminalId],
    verticals: ['people'], knowledgeIds: [knowledgeId], asOf: '2026-01-01T00:00:00Z' });
  const cited = new Set([url, 'https://example.org/']);
  const v3 = qualifyTenderLeads(parsed, cited, new Map(), '2026-01-01', '3');
  assert.deepEqual(v3.leads.map(item => item.title), ['Synthetic RFP 123']);
  assert.match(v3.leads[0].reason, /^Seen in web-search results only/);
  assert.match(v3.leads[0].reason, /Deadline not verified/);
  assert.equal(qualifyTenderLeads(parsed, cited, new Map(), '2026-01-01', '2').leads.length, 0);
});
test('an expired notice is dropped individually instead of rejecting the whole report', () => {
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Synthetic', url: 'https://example.org/n', outcome: 'read' }], leads: [], limitations: [],
    notices: [{ submissionDeadline: '2020-01-01' }] };
  const expected = { iataCode: 'XXX', terminalIds: [terminalId], verticals: ['people'], knowledgeIds: [knowledgeId], asOf: '2026-01-01T00:00:00Z' };
  assert.throws(() => parseTenderReport(JSON.stringify(report), expected));
  const parsed = parseTenderReport(JSON.stringify(report), expected, { dropExpiredNotices: true });
  assert.equal(parsed.notices.length, 0);
  assert.match(parsed.limitations[0], /1 returned notice had a submission deadline already passed/);
});
test('version 1 retains legacy leads without the newer evidence object', async () => {
  const url = 'https://example.org/synthetic-portal';
  const lead = { title: 'Synthetic lead', reason: 'Needs manual review.', sourceUrl: url };
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Synthetic source', url, outcome: 'read' }], notices: [], leads: [lead], limitations: [] };
  const body = { agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' }, status: 'completed',
    output: [{ type: 'web_search_call' }, { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(report) }] }] };
  const { result, updates } = await advanceWith(body, () => null, { step: 0 });
  assert.equal(result.state, 'finished');
  assert.deepEqual(JSON.parse(decodeResearchReport(updates[0])).leads, [lead]);
});
test('official closed records cannot survive as leads even when public evidence was cited', () => {
  const lead = { title: 'Synthetic tender', reason: 'A specific notice.', sourceUrl: officialUrl,
    evidence: { buyer: 'Synthetic buyer', procurementScope: 'Training', sourceQuote: 'Synthetic.',
      status: 'unknown', submissionDeadline: null } };
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Official notice', url: officialUrl, outcome: 'read' }], notices: [], leads: [lead], limitations: [] };
  const official = { noticeId: '123456-2099', status: 'complete', publishedDate: '2026-01-01', submissionDeadline: null, description: '' };
  assert.equal(qualifyTenderLeads(report, new Set([officialUrl]),
    new Map([['123456-2099', { ok: true, tender: official }]]), '2026-01-02').leads.length, 0);
});
test('official submission deadline time is checked in its timezone, not just its date', () => {
  const tender = parseOfficialTender('123456-2099', officialPackage('active', '2026-07-01T10:00:00+01:00'));
  assert.equal(isClosedOfficialTender(tender, '2026-07-01T08:59:59Z'), false);
  assert.equal(isClosedOfficialTender(tender, '2026-07-01T09:00:01Z'), true);
});
test('continuations retain the version saved with their search', async () => {
  const body = { ...response(1, 'resp_000000000000000'),
    agent_reference: { name: 'ethos-terminal-tender-researcher', version: '2' } };
  const previous = { ...response(0), agent_reference: body.agent_reference };
  const { posts } = await advanceWith(body, url => url.endsWith('resp_000000000000000') ? previous : null, { version: '2' });
  assert.equal(posts[0].agent_reference.version, '2');
});
test('a rate-limited provider response is resent after the quota window, at most three times', async () => {
  const failed = (secondsAgo) => ({ agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' }, status: 'failed',
    created_at: Math.floor(Date.now() / 1000) - secondsAgo, previous_response_id: 'resp_000000000000000', tool_choice: 'none', max_output_tokens: 32000,
    error: { code: 'rate_limit_exceeded', message: 'Received 429 status code from model.' }, output: [] });
  const inputItems = { data: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Original correction request.' }] }] };
  const items = url => url.includes('/input_items') ? inputItems : null;
  const early = await advanceWith(failed(10), items);
  assert.equal(early.posts.length, 0);
  assert.equal(early.result.state, 'running');
  const { posts, stepCreates } = await advanceWith(failed(61), items);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].input, 'Original correction request.');
  assert.equal(posts[0].previous_response_id, 'resp_000000000000000');
  assert.equal(posts[0].tool_choice, 'none');
  assert.equal(posts[0].max_output_tokens, 24000);
  assert.ok(stepCreates.some(step => step.operationKey === `${runId}:1:retry1`));
  const second = await advanceWith(failed(61), items, { steps: { [`${runId}:1:retry1`]: { responseId } } });
  assert.ok(second.stepCreates.some(step => step.operationKey === `${runId}:1:retry2`));
  const exhausted = Object.fromEntries([1, 2, 3].map(n => [`${runId}:1:retry${n}`, { responseId }]));
  const last = await advanceWith(failed(61), items, { steps: exhausted });
  assert.equal(last.posts.length, 0);
  assert.equal(last.updates[0].status, 'failed');
});
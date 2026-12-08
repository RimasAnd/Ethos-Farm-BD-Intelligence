import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { advanceTenderSearch, noticeIdentity, qualifyTenderLeads } from '../packages/functions/dist/tender-research.js';
import { decodeResearchReport, parseTenderReport } from '../packages/shared/dist/index.js';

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
  const query = value => ({ where() { return this; }, async findFirst() { return value; } });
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
async function officialRun(report, { status, endDate } = {}) {
  const run = { id: runId, airport_id: airportId, batchId: runId, airportName: 'Synthetic airport', iataCode: 'XXX',
    requestedAt: new Date().toISOString(), status: 'running', responseId, step: 0, agentVersion: '1',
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
    return Response.json({ agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' }, status: 'completed',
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
test('a closed official record is excluded from tenders and leads', async () => {
  const { result, posts, creates, updates } = await officialRun(officialReport([officialNotice]), { status: 'complete' });
  assert.equal(result.state, 'finished');
  assert.equal(posts.length, 0);
  assert.equal(creates.length, 0);
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.leads.length, 0);
  assert.match(saved.limitations[0], /excluded/);
});

async function advanceWith(providerBody, extraGet = () => null, { step = 1, steps = {} } = {}) {
  const run = { id: runId, airport_id: airportId, batchId: runId, airportName: 'Synthetic airport', iataCode: 'XXX',
    requestedAt: new Date().toISOString(), status: 'running', responseId, step, agentVersion: '1',
    verticalsJson: '["people"]', terminalIdsJson: JSON.stringify([terminalId]),
    criteriaJson: JSON.stringify([{ id: knowledgeId }]), reportJson: '' };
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
  assert.deepEqual(filtered.leads, [lead]);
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
  const body = { agent_reference: { name: 'ethos-terminal-tender-researcher', version: '1' }, status: 'completed',
    output: [{ type: 'web_search_call' }, { type: 'message', content: [{ type: 'output_text',
      text: JSON.stringify(report), annotations: [{ type: 'url_citation', url: publicUrl }, { type: 'url_citation', url: portalUrl }] }] }] };
  const { result, updates } = await advanceWith(body, () => null, { step: 0 });
  assert.equal(result.state, 'finished');
  const saved = JSON.parse(decodeResearchReport(updates[0]));
  assert.equal(saved.leads.length, 1);
  assert.equal(saved.leads[0].sourceUrl, publicUrl);
  assert.equal(saved.sourcesChecked.length, 2);
  assert.match(saved.limitations[0], /1 potential lead was excluded/);
});
test('official closed records cannot survive as leads even when public evidence was cited', () => {
  const lead = { title: 'Synthetic tender', reason: 'A specific notice.', sourceUrl: officialUrl,
    evidence: { buyer: 'Synthetic buyer', procurementScope: 'Training', sourceQuote: 'Synthetic.',
      status: 'unknown', submissionDeadline: null } };
  const report = { iataCode: 'XXX', summary: 'Synthetic report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Official notice', url: officialUrl, outcome: 'read' }], notices: [], leads: [lead], limitations: [] };
  const official = { noticeId: '123456-2099', status: 'complete', publishedDate: '2026-01-01', submissionDeadline: null };
  assert.equal(qualifyTenderLeads(report, new Set([officialUrl]),
    new Map([['123456-2099', { ok: true, tender: official }]]), '2026-01-02').leads.length, 0);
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
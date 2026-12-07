import { describe, expect, it } from 'vitest';
import { parseTenderBatch, parseTenderReport, relevanceScore, tenderUrl } from '@rayfin-app/shared';

const airportId = '11111111-1111-4111-a111-111111111111';
const terminalId = '22222222-2222-4222-a222-222222222222';
const knowledgeId = '33333333-3333-4333-a333-333333333333';
const expected = { iataCode: 'LHR', terminalIds: [terminalId], verticals: ['people'] as const, knowledgeIds: [knowledgeId], asOf: '2026-12-07T00:00:00Z' };
const notice = {
  title: 'Synthetic unit-test notice', buyer: 'Synthetic test buyer', reference: 'TEST-1',
  summary: 'Synthetic test staffing procurement.', stage: 'open', scope: 'terminal', terminalIds: [terminalId], verticals: ['people'],
  sourceUrl: 'https://example.org/notices/test', sourceTitle: 'Synthetic test notice', sourceQuote: 'Synthetic test evidence.',
  publishedDate: '2026-12-01', submissionDeadline: '2027-01-15', deadlineText: '15 January 2027, noon UTC',
  contractStartDate: null, contractEndDate: null, score: { service: 40, scope: 20, evidence: 20, timing: 10 },
  relevanceReason: 'Test match only.', matchedKnowledgeIds: [knowledgeId], exclusionConcerns: '', eligibilityUnknowns: 'Not verified.',
};
function report(patch = {}) {
  return JSON.stringify({ iataCode: 'LHR', summary: 'Synthetic test report.', coverage: 'searched',
    sourcesChecked: [{ title: 'Synthetic test notice', url: notice.sourceUrl, outcome: 'read' }],
    notices: [{ ...notice, ...patch }], leads: [], limitations: [] });
}
describe('sourced procurement contracts', () => {
  it('retains exact known dates, unknown contract dates, source evidence and the score breakdown', () => {
    const saved = parseTenderReport(report(), expected).notices[0]!;
    expect(saved.submissionDeadline).toBe('2027-01-15');
    expect(saved.contractStartDate).toBeNull();
    expect(saved.deadlineText).toBe(notice.deadlineText);
    expect(relevanceScore(saved)).toBe(90);
  });
  it('rejects closed tenders, invented dates, invalid scores and truncated reports', () => {
    expect(() => parseTenderReport(report({ submissionDeadline: '2026-12-06' }), expected)).toThrow('closed tender');
    expect(() => parseTenderReport(report({ publishedDate: '2026-02-30' }), expected)).toThrow('date');
    expect(() => parseTenderReport(report({ score: { ...notice.score, service: 51 } }), expected)).toThrow('breakdown');
    expect(() => parseTenderReport(report().slice(0, -20), expected)).toThrow('JSON');
  });
  it('requires approved knowledge references and actual selected-terminal scope', () => {
    expect(() => parseTenderReport(report({ matchedKnowledgeIds: [airportId] }), expected)).toThrow('approved Company Knowledge');
    expect(() => parseTenderReport(report({ terminalIds: [airportId] }), expected)).toThrow('Terminal scope');
    expect(() => parseTenderReport(report({ scope: 'airport-wide' }), expected)).toThrow('Terminal scope');
  });
  it('does not accept an inaccessible notice as a substantiated tender', () => {
    const value = JSON.parse(report());
    value.sourcesChecked[0].outcome = 'blocked';
    expect(() => parseTenderReport(JSON.stringify(value), expected)).toThrow('readable notice sources');
  });
  it('caps selected airports at five and requires a vertical', () => {
    expect(() => parseTenderBatch(JSON.stringify({ batchId: airportId, airportIds: Array(6).fill(airportId), terminalIds: [], verticals: ['people'] }))).toThrow('oversized');
    expect(() => parseTenderBatch(JSON.stringify({ batchId: airportId, airportIds: [airportId], terminalIds: [], verticals: [] }))).toThrow('at least one vertical');
  });
  it('normalises tracking links but rejects executable or credential-bearing URLs', () => {
    expect(tenderUrl('https://example.org/notice?id=1&utm_source=test#part')).toBe('https://example.org/notice?id=1');
    expect(() => tenderUrl('javascript:alert(1)')).toThrow('HTTP');
    expect(() => tenderUrl('https://user:pass@example.org/notice')).toThrow('credentials');
  });
});

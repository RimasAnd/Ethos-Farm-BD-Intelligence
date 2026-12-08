import { describe, expect, it } from 'vitest';
import { tenderLeadKey, type TenderLeadRecord } from '@rayfin-app/shared';
import type { SavedTenderNotice, SavedTenderRun } from '@/services/tenders.service';
import { collectLeads } from './tender-leads';

const url = 'https://example.org/notice?utm_source=x';
const lead = { title: 'Synthetic lead', reason: 'Synthetic reason.', sourceUrl: 'https://example.org/notice' };
const report = (extra: Partial<NonNullable<SavedTenderRun['report']>> = {}) =>
  ({ iataCode: 'AAA', summary: 'Synthetic summary.', coverage: 'searched', notices: [], leads: [], sourcesChecked: [], limitations: [], ...extra }) as NonNullable<SavedTenderRun['report']>;
const run = (id: string, requestedAt: string, extra: Partial<SavedTenderRun> = {}) =>
  ({ id, airport_id: 'airport', iataCode: 'AAA', airportName: 'Synthetic airport', requestedAt, status: 'completed', errorMessage: '', report: report(), ...extra }) as SavedTenderRun;
const key = tenderLeadKey('airport', url);
const decision = (extra: Partial<TenderLeadRecord>) => new Map([[key, {
  id: 'd', leadKey: key, airport_id: 'airport', iataCode: 'AAA', airportName: 'Synthetic airport', sourceRunId: 'old', title: lead.title,
  sourceUrl: lead.sourceUrl, reason: lead.reason, status: 'verifying', verificationRunId: 'check', updatedAt: '2026-01-02T00:00:00Z', updatedBy: 'u', ...extra,
} as TenderLeadRecord]]);

describe('collectLeads', () => {
  it('merges the same source across searches using the newest wording and normalized URL', () => {
    const items = collectLeads([
      run('old', '2026-01-01T00:00:00Z', { report: report({ leads: [{ ...lead, reason: 'Old reason.' }] }) }),
      run('new', '2026-01-03T00:00:00Z', { report: report({ leads: [lead] }) }),
    ], [], new Map());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ key, runId: 'new', reason: 'Synthetic reason.', state: { kind: 'pending' } });
  });
  it('hides undecided leads already saved as tenders', () => {
    const notice = { id: 'n', airport_id: 'airport', sourceUrl: lead.sourceUrl, lastRunId: 'other' } as SavedTenderNotice;
    expect(collectLeads([run('old', '2026-01-01T00:00:00Z', { report: report({ leads: [lead] }) })], [notice], new Map())).toEqual([]);
  });
  it('derives confirmed, unconfirmed and failed outcomes from the verification run', () => {
    const source = run('old', '2026-01-01T00:00:00Z', { report: report({ leads: [lead] }) });
    const notice = { id: 'n', airport_id: 'airport', sourceUrl: 'https://official.example.org/n', lastRunId: 'check' } as SavedTenderNotice;
    const confirmed = run('check', '2026-01-02T00:00:00Z', { report: report({ notices: [{ sourceUrl: notice.sourceUrl } as never] }) });
    expect(collectLeads([confirmed, source], [notice], decision({}))[0]!.state).toEqual({ kind: 'confirmed', notices: [notice] });
    const unconfirmed = run('check', '2026-01-02T00:00:00Z', { report: report({ leads: [{ ...lead, reason: 'Contract already awarded.' }] }) });
    expect(collectLeads([unconfirmed, source], [], decision({}))[0]!.state).toEqual({ kind: 'unconfirmed', reason: 'Contract already awarded.' });
    const failed = run('check', '2026-01-02T00:00:00Z', { status: 'failed', report: null, errorMessage: 'Rate limited.' });
    expect(collectLeads([failed, source], [], decision({}))[0]!.state).toEqual({ kind: 'failed', message: 'Rate limited.' });
    expect(collectLeads([source], [], decision({}))[0]!.state).toEqual({ kind: 'pending' });
  });
});

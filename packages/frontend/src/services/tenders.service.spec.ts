import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmTenderLead, loadTenderWorkspace } from './tenders.service';

const api = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn(), runs: vi.fn(), notices: vi.fn() }));
vi.mock('@/lib/rayfin-client', () => ({
  getRayfinClient: async () => {
    const list = (items: () => unknown[]) => ({ where() { return this; }, orderBy() { return this; },
      first: () => ({ executePaginated: async () => ({ items: items(), hasNextPage: false }) }),
      findFirst: api.findFirst });
    return { data: { TenderSearchRun: { select: () => list(api.runs) },
      TenderNotice: { select: () => list(api.notices), create: api.create } } };
  },
}));

const lead = {
  key: 'synthetic-key', airportId: '11111111-1111-4111-a111-111111111111', iataCode: 'XXX',
  airportName: 'Synthetic airport', runId: '22222222-2222-4222-a222-222222222222',
  title: 'Synthetic link', sourceUrl: 'https://example.org', reason: 'Synthetic',
};
const notice = {
  kind: 'manual' as const, leadKey: lead.key, title: 'Synthetic tender', buyer: 'Synthetic buyer',
  sourceUrl: 'https://example.org/notice', stage: 'open' as const, scope: 'airport-wide' as const,
  terminalIds: [], submissionDeadline: null, confirmedBy: 'test user',
};
describe('manual tender confirmation', () => {
  beforeEach(() => { vi.resetAllMocks(); api.findFirst.mockResolvedValue(null); api.create.mockResolvedValue({}); });
  it('saves the official notice with no AI fit score and retains the source link association', async () => {
    await confirmTenderLead(lead, notice);
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({
      sourceUrl: notice.sourceUrl, relevanceScore: null, lastRunId: lead.runId,
      detailJson: expect.stringContaining('"leadKey":"synthetic-key"'),
    }));
  });
  it('rejects invalid URLs and already saved notices without creating a row', async () => {
    await expect(confirmTenderLead(lead, { ...notice, sourceUrl: 'javascript:alert(1)' })).rejects.toThrow('HTTP');
    api.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(confirmTenderLead(lead, notice)).rejects.toThrow('already in the procurement register');
    expect(api.create).not.toHaveBeenCalled();
  });
  it('reloads a saved manual confirmation without treating it as an AI assessment', async () => {
    api.runs.mockReturnValue([{ id: lead.runId, requestedAt: '2026-01-01T00:00:00Z', reportJson: '' }]);
    api.notices.mockReturnValue([{
      id: 'notice', lastRunId: lead.runId, detailJson: JSON.stringify(notice), detailPart02: '', detailPart03: '',
      relevanceScore: null, firstSeenAt: '2026-01-01T00:00:00Z', lastCheckedAt: '2026-01-01T00:00:00Z',
    }]);
    const loaded = await loadTenderWorkspace();
    expect(loaded.notices[0]).toMatchObject({ relevanceScore: null, detail: notice });
  });
});

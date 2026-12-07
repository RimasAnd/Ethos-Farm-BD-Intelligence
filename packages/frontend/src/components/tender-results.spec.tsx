import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNavigationContext } from '@/lib/navigation';
import type { SavedTenderNotice } from '@/services/tenders.service';
import { TenderResults } from './tender-results';
import { TerminalTenders } from './terminal-tenders';

const api = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('@/services/tenders.service', () => ({ loadTenderWorkspace: api.load, loadTenderTracking: async () => new Map() }));
const navigation = { openTender: vi.fn(), openTerminal: vi.fn() };
const date = new Date();
const yesterday = new Date(date.getTime() - 86400_000).toISOString().slice(0, 10);
const row: SavedTenderNotice = {
  id: 'synthetic', noticeKey: 'synthetic', airport_id: 'test-airport', airportName: 'Synthetic airport',
  iataCode: 'XXX', title: 'Synthetic validation notice', buyer: 'Synthetic buyer', reference: 'TEST-1',
  stage: 'open', scope: 'terminal', terminalIdsJson: '["selected"]', verticalsJson: '["people"]',
  sourceUrl: 'https://example.org/synthetic', publishedDate: '', submissionDeadline: yesterday,
  contractStartDate: '', contractEndDate: '', relevanceScore: 90, firstSeenAt: date.toISOString(),
  lastCheckedAt: date.toISOString(), lastRunId: 'test-run', detailJson: '', detailPart02: '', detailPart03: '',
  detail: {
    title: 'Synthetic validation notice', buyer: 'Synthetic buyer', reference: 'TEST-1',
    summary: 'Synthetic test evidence, never a real procurement.', stage: 'open', scope: 'terminal',
    terminalIds: ['selected'], verticals: ['people'], sourceUrl: 'https://example.org/synthetic',
    sourceTitle: 'Synthetic source', sourceQuote: 'Synthetic test quotation.', publishedDate: null,
    submissionDeadline: yesterday, deadlineText: 'Synthetic test deadline time', contractStartDate: null,
    contractEndDate: null, score: { service: 40, scope: 20, evidence: 20, timing: 10 },
    relevanceReason: 'Synthetic capability match.', matchedKnowledgeIds: ['knowledge'],
    exclusionConcerns: '', eligibilityUnknowns: 'Synthetic unverified requirements.',
  },
};
beforeEach(() => vi.resetAllMocks());
describe('saved procurement display', () => {
  it('shows deadline state, fit and pursuit status, and opens the tender page', () => {
    const onOpen = vi.fn();
    const tracking = new Map([[row.noticeKey, { id: 't', noticeKey: row.noticeKey, status: 'pursuing' as const, updatedAt: date.toISOString(), updatedBy: 'user@example.org' }]]);
    render(<TenderResults notices={[row]} tracking={tracking} onOpen={onOpen} />);
    expect(screen.getByText('Past deadline')).toBeVisible();
    expect(screen.getByText('90%')).toBeVisible();
    expect(screen.getByText('Pursuing')).toBeVisible();
    expect(screen.getByText('Synthetic airport')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: row.title }));
    expect(onOpen).toHaveBeenCalledWith(row);
  });
  it('shows airport-wide and selected-terminal notices, but not another terminal’s notice', async () => {
    api.load.mockResolvedValue({ runs: [], notices: [
      row,
      { ...row, id: 'wide', title: 'Synthetic airport-wide notice', scope: 'airport-wide', detail: { ...row.detail, scope: 'airport-wide', terminalIds: [] } },
      { ...row, id: 'other', title: 'Synthetic other-terminal notice', detail: { ...row.detail, terminalIds: ['other'] } },
    ] });
    render(<AppNavigationContext.Provider value={navigation}><TerminalTenders airportId="test-airport" terminalId="selected" /></AppNavigationContext.Provider>);
    const region = screen.getByRole('region', { name: 'Terminal procurement' });
    expect(await within(region).findByRole('button', { name: row.title })).toBeVisible();
    expect(within(region).getByRole('button', { name: 'Synthetic airport-wide notice' })).toBeVisible();
    expect(within(region).queryByRole('button', { name: 'Synthetic other-terminal notice' })).toBeNull();
    expect(api.load).toHaveBeenCalledWith('test-airport');
    fireEvent.click(within(region).getByRole('button', { name: 'Synthetic airport-wide notice' }));
    expect(navigation.openTender).toHaveBeenCalledWith('wide');
  });
});
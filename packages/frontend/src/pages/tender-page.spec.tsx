import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNavigationContext } from '@/lib/navigation';
import type { SavedTenderNotice } from '@/services/tenders.service';
import { TenderPage } from './tender-page';

const api = vi.hoisted(() => ({
  loadTenderWorkspace: vi.fn(), loadTenderTracking: vi.fn(), loadTenderNotes: vi.fn(),
  setTenderStatus: vi.fn(), addTenderNote: vi.fn(), deleteTenderNote: vi.fn(),
}));
vi.mock('@/services/tenders.service', () => api);
vi.mock('@/services/airport-database.service', () => ({
  loadAirportDatabase: vi.fn(async () => []),
  errorText: (error: unknown) => (error instanceof Error ? error.message : String(error)),
}));
vi.mock('@/hooks/auth.context', () => ({ useAuth: () => ({ session: { user: { email: 'user@example.org' } } }) }));

const now = new Date().toISOString();
const notice = {
  id: 'n1', noticeKey: 'key-1', airport_id: 'a1', airportName: 'Synthetic airport', iataCode: 'XXX',
  title: 'Synthetic validation notice', buyer: 'Synthetic buyer', stage: 'open', scope: 'airport-wide',
  publishedDate: '', submissionDeadline: '', relevanceScore: 80, firstSeenAt: now, lastCheckedAt: now,
  detail: {
    reference: '', summary: 'Synthetic test evidence.', terminalIds: [], verticals: [], sourceUrl: 'https://example.org',
    sourceTitle: 'Synthetic source', sourceQuote: '', deadlineText: '', contractStartDate: null, contractEndDate: null,
    score: { service: 40, scope: 20, evidence: 10, timing: 10 }, relevanceReason: '', exclusionConcerns: '', eligibilityUnknowns: '',
  },
} as unknown as SavedTenderNotice;
const note = { id: 'note-1', noticeKey: 'key-1', body: 'Synthetic follow-up note', author: 'user@example.org', createdAt: now };

function renderPage() {
  render(<AppNavigationContext.Provider value={{ openTender: vi.fn(), openTerminal: vi.fn() }}>
    <TenderPage noticeId="n1" onBack={vi.fn()} backLabel="Back to overview" />
  </AppNavigationContext.Provider>);
}

describe('tender page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.loadTenderWorkspace.mockResolvedValue({ runs: [], notices: [notice] });
    api.loadTenderTracking.mockResolvedValue(new Map());
    api.loadTenderNotes.mockResolvedValue([]);
  });

  it('saves a status change for the signed-in user and surfaces failures', async () => {
    api.setTenderStatus.mockResolvedValueOnce({ id: 't', noticeKey: 'key-1', status: 'pursuing', updatedAt: now, updatedBy: 'user@example.org' })
      .mockRejectedValueOnce(new Error('Permission denied.'));
    renderPage();
    const select = await screen.findByLabelText('Status');
    expect(select).toHaveValue('new');
    fireEvent.change(select, { target: { value: 'pursuing' } });
    expect(await screen.findByText(/Status set by user@example.org/)).toBeVisible();
    expect(api.setTenderStatus).toHaveBeenCalledWith('key-1', 'pursuing', 'user@example.org');
    fireEvent.change(select, { target: { value: 'lost' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Status not saved: Permission denied.');
  });

  it('adds a note and deletes it only after confirmation', async () => {
    api.addTenderNote.mockResolvedValue(note);
    api.deleteTenderNote.mockResolvedValue(undefined);
    renderPage();
    fireEvent.change(await screen.findByLabelText('Add a note'), { target: { value: note.body } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    expect(await screen.findByText(note.body)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Delete note from/ }));
    expect(api.deleteTenderNote).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete note' }));
    expect(await screen.findByText('No notes yet.')).toBeVisible();
    expect(api.deleteTenderNote).toHaveBeenCalledWith('note-1');
  });
  it('shows a manually confirmed tender without an AI assessment', async () => {
    api.loadTenderWorkspace.mockResolvedValue({ runs: [], notices: [{
      ...notice, relevanceScore: null, detail: { kind: 'manual', leadKey: 'key', title: notice.title, buyer: notice.buyer,
        sourceUrl: 'https://example.org/notice', stage: 'open', scope: 'airport-wide', terminalIds: [], submissionDeadline: null, confirmedBy: 'user@example.org' },
    }] });
    renderPage();
    expect(await screen.findByText('Not assessed')).toBeVisible();
    expect(screen.getByText(/Confirmed by user@example.org/)).toBeVisible();
    expect(screen.queryByText(/Why .* fit/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Open official notice' })).toHaveAttribute('href', 'https://example.org/notice');
  });
});

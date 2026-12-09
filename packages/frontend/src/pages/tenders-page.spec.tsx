import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tenderLeadKey } from '@rayfin-app/shared';
import { AppNavigationContext } from '@/lib/navigation';
import { TendersPage } from './tenders-page';

const api = vi.hoisted(() => ({ load: vi.fn(), create: vi.fn(), advance: vi.fn(), cancel: vi.fn(), remove: vi.fn(), leads: vi.fn(), confirm: vi.fn(), dismiss: vi.fn(), restore: vi.fn() }));
vi.mock('@/services/tenders.service', async importOriginal => ({
  runDeleteBlocker: (await importOriginal<typeof import('@/services/tenders.service')>()).runDeleteBlocker,
  loadTenderWorkspace: api.load, createTenderBatch: api.create, advanceTenderSearch: api.advance, cancelTenderSearch: api.cancel,
  loadTenderTracking: async () => new Map(), deleteTenderRun: api.remove,
  loadTenderLeads: api.leads, confirmTenderLead: api.confirm, dismissTenderLead: api.dismiss, restoreTenderLead: api.restore,
}));
vi.mock('@/hooks/auth.context', () => ({ useAuth: () => ({ session: { user: { email: 'user@example.org' } } }) }));
vi.mock('@/services/airport-database.service', () => ({
  errorText: (e: unknown) => e instanceof Error ? e.message : String(e),
  loadAirportDatabase: async () => Array.from({ length: 6 }, (_, index) => ({
    id: `airport-${index}`, iataCode: `A0${index}`, name: `Synthetic test airport ${index}`,
    region: index ? 'africa' : 'europe', countryName: index ? 'Synthetic country' : 'United Kingdom',
    passengerSize: index ? 'under-2m' : 'over-40m', countryCode: 'XX',
    terminals: [{ id: `terminal-${index}`, name: '1', airport_id: `airport-${index}` }],
  })),
}));
const navigation = { openTender: vi.fn(), openTerminal: vi.fn() };
const renderPage = () => render(<AppNavigationContext.Provider value={navigation}><TendersPage /></AppNavigationContext.Provider>);
const base = {
  id: 'run', airport_id: 'airport-0', iataCode: 'A00', airportName: 'Synthetic airport', verticalsJson: '["people"]',
  step: 0, reportJson: '', errorMessage: '', requestedAt: '2026-12-07T10:00:00Z', report: null,
};
beforeEach(() => {
  vi.resetAllMocks(); api.load.mockResolvedValue({ runs: [], notices: [] }); api.leads.mockResolvedValue(new Map());
});
describe('Tenders workspace', () => {
  it('combines airport filters and caps selection at five without starting paid work', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Tenders' });
    fireEvent.click(screen.getByRole('button', { name: 'Select first 5 matching airports' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next airports' }));
    expect(screen.getByLabelText('Select A05')).toBeDisabled();
    expect(api.create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear selected airports' }));
    fireEvent.change(screen.getByLabelText('Region'), { target: { value: 'europe' } });
    fireEvent.change(screen.getByLabelText('Airport annual passenger band'), { target: { value: 'under-2m' } });
    expect(screen.getByText('No airports match these combined filters.')).toBeVisible();
  });
  it('requires explicit confirmation and retains the selected scope on a backend failure', async () => {
    api.create.mockRejectedValueOnce(new Error('Approved knowledge is required.'));
    renderPage();
    fireEvent.click(await screen.findByLabelText('Select A00'));
    fireEvent.click(screen.getByRole('button', { name: 'Review this batch' }));
    expect(api.create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & start discovery' }));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({
      airportIds: ['airport-0'], terminalIds: ['terminal-0'], verticals: ['experience', 'learning', 'innovation', 'people'],
    })));
    expect(await screen.findByRole('alert')).toHaveTextContent('Approved knowledge is required.');
    expect(screen.getByLabelText('Select A00')).toBeChecked();
  });
  it('does not resume paid queued work just by opening the page', async () => {
    api.load.mockResolvedValue({ notices: [], runs: [{ ...base, status: 'queued' }] });
    renderPage();
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeEnabled();
    expect(api.advance).not.toHaveBeenCalled();
  });
  it('cancels every paused and queued request, retains history and never resumes it after reload', async () => {
    const runs = [{ ...base, status: 'running' }, { ...base, id: 'next', status: 'queued' }, { ...base, id: 'done', status: 'completed' }];
    api.load.mockImplementation(async () => ({ notices: [], runs: runs.map(run => ({ ...run })) }));
    api.cancel.mockImplementation(async (id: string) => { runs.find(run => run.id === id)!.status = 'cancelled'; });
    const page = renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel all runs' }));
    await waitFor(() => expect(api.cancel.mock.calls).toEqual([['run'], ['next']]));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Agent activity' })).toHaveTextContent('Search cancelled'));
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Tender run history' })).toHaveTextContent('Cancelled');
    expect(api.advance).not.toHaveBeenCalled();
    expect(api.remove).not.toHaveBeenCalled();
    page.unmount();
    renderPage();
    await screen.findByRole('heading', { name: 'Tenders' });
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel all runs' })).toBeNull();
    expect(api.advance).not.toHaveBeenCalled();
  });
  it('keeps cancelling other requests after one failure and offers an explicit retry', async () => {
    const runs = [{ ...base, status: 'running' }, { ...base, id: 'next', status: 'queued' }];
    api.load.mockImplementation(async () => ({ notices: [], runs: runs.map(run => ({ ...run })) }));
    api.cancel.mockImplementation(async (id: string) => {
      const run = runs.find(item => item.id === id)!;
      run.status = 'cancelled';
      if (id === 'run') { run.errorMessage = 'Provider unavailable.'; throw new Error(run.errorMessage); }
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel all runs' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Provider unavailable.');
    expect(api.cancel).toHaveBeenCalledWith('next');
    expect(screen.getByRole('button', { name: 'Retry cancellation' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    api.cancel.mockImplementation(async () => { runs[0]!.errorMessage = ''; });
    fireEvent.click(screen.getByRole('button', { name: 'Retry cancellation' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry cancellation' })).toBeNull());
    expect(api.cancel.mock.calls).toEqual([['run'], ['next'], ['run']]);
  });
  it('allows cancellation while a check is in flight and ignores its late UI result', async () => {
    const run = { ...base, status: 'running' };
    api.load.mockImplementation(async () => ({ notices: [], runs: [{ ...run }] }));
    let finish!: () => void;
    api.advance.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
    api.cancel.mockImplementation(async () => { run.status = 'cancelled'; });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(api.advance).toHaveBeenCalledWith('run'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel all runs' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Agent activity' })).toHaveTextContent('Search cancelled'));
    await act(async () => { finish(); });
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    expect(api.advance).toHaveBeenCalledTimes(1);
  });
  it('describes what the agent is doing in plain language and the final outcome', async () => {
    const report = { notices: [], leads: [{ title: 'Synthetic lead', reason: 'Synthetic reason.', sourceUrl: 'https://example.org/lead' }], sourcesChecked: [], limitations: [], summary: 'Synthetic saved report.' };
    api.load.mockResolvedValueOnce({ notices: [], runs: [{ ...base, status: 'queued' }] })
      .mockResolvedValueOnce({ notices: [], runs: [{ ...base, status: 'running' }] })
      .mockResolvedValue({ notices: [], runs: [{ ...base, status: 'partial', report }] });
    let finish!: () => void;
    api.advance.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    const activity = screen.getByRole('region', { name: 'Agent activity' });
    expect(await within(activity).findByText(/Searching airport, buyer and procurement websites/)).toBeVisible();
    expect(within(activity).getByRole('status')).toHaveTextContent('Agent is working');
    expect(within(activity).queryByRole('progressbar')).toBeNull();
    expect(api.advance).toHaveBeenCalledWith('run');
    await act(async () => { finish(); });
    await waitFor(() => expect(within(activity).getByRole('status')).toHaveTextContent('Search finished'));
    expect(within(activity).getByText(/Finished with gaps — 0 tenders saved, 1 to verify/)).toBeVisible();
    expect(within(activity).queryByRole('button', { name: 'Pause' })).toBeNull();
  });
  it('pauses visibly on a polling error instead of leaving a false running indicator', async () => {
    api.load.mockResolvedValue({ notices: [], runs: [{ ...base, status: 'running' }] });
    api.advance.mockRejectedValue(new Error('Search status unavailable.'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Search status unavailable.');
    const activity = screen.getByRole('region', { name: 'Agent activity' });
    expect(within(activity).getByRole('status')).toHaveTextContent('Checks paused');
    expect(within(activity).getByRole('button', { name: 'Resume' })).toBeEnabled();
  });
  it('lists history with airport names, keeps report text collapsed and describes leads as needing verification', async () => {
    api.load.mockResolvedValue({ notices: [], runs: [{
      ...base, status: 'partial', report: {
        summary: 'Synthetic long summary.', coverage: 'partial', notices: [],
        sourcesChecked: [{ title: 'Synthetic source', url: 'https://example.org/test', outcome: 'blocked' }],
        limitations: ['Synthetic limitation.'],
        leads: [{ title: 'Synthetic notice requiring verification', reason: 'Synthetic missing deadline.', sourceUrl: 'https://example.org/test' }],
      },
    }] });
    renderPage();
    const history = await screen.findByRole('region', { name: 'Tender run history' });
    expect(within(history).getByText('Synthetic test airport 0')).toBeVisible();
    fireEvent.click(within(history).getByRole('button', { name: 'Details' }));
    expect(within(history).getByRole('heading', { name: 'Needs verification (1)' })).toBeVisible();
    expect(within(history).getByText('Synthetic long summary.')).not.toBeVisible();
    expect(within(history).getByText('Synthetic missing deadline.')).not.toBeVisible();
    fireEvent.click(within(history).getByText('Synthetic notice requiring verification'));
    expect(within(history).getByRole('link', { name: 'Open source to verify' })).toHaveAttribute('href', 'https://example.org/test');
  });
  it('dismisses and restores a link, then confirms a tender with manually entered details', async () => {
    const lead = { title: 'Synthetic possible tender', reason: 'Synthetic deadline unknown.', sourceUrl: 'https://example.org/lead' };
    const sourceRun = { ...base, status: 'partial', report: { summary: 'S.', coverage: 'partial', notices: [], sourcesChecked: [], limitations: ['L.'], leads: [lead] } };
    const key = tenderLeadKey('airport-0', lead.sourceUrl);
    const decision = { id: 'lead-1', leadKey: key, airport_id: 'airport-0', iataCode: 'A00', airportName: 'Synthetic airport', sourceRunId: 'run',
      title: lead.title, sourceUrl: lead.sourceUrl, reason: lead.reason, updatedAt: '2026-12-07T11:00:00Z', updatedBy: 'user@example.org' };
    api.load.mockResolvedValue({ notices: [], runs: [sourceRun] });
    api.dismiss.mockResolvedValue({ ...decision, status: 'dismissed', verificationRunId: '' });
    api.restore.mockResolvedValue(undefined);
    renderPage();
    const leads = await screen.findByRole('region', { name: 'Links to review' });
    fireEvent.click(within(leads).getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(within(leads).getByRole('button', { name: 'Dismissed (1)' })).toBeVisible());
    expect(api.dismiss).toHaveBeenCalledWith(expect.objectContaining({ key, title: lead.title }), 'user@example.org');
    fireEvent.click(within(leads).getByRole('button', { name: 'Dismissed (1)' }));
    fireEvent.click(within(leads).getByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(within(leads).getByRole('button', { name: 'To verify (1)' })).toBeVisible());

    fireEvent.click(within(leads).getByRole('button', { name: 'To verify (1)' }));
    fireEvent.click(within(leads).getByRole('button', { name: 'Confirm' }));
    expect(api.confirm).not.toHaveBeenCalled();
    fireEvent.change(within(leads).getByLabelText('Tender title'), { target: { value: lead.title } });
    fireEvent.change(within(leads).getByLabelText('Buyer'), { target: { value: 'Synthetic buyer' } });
    fireEvent.change(within(leads).getByLabelText('Official notice URL'), { target: { value: 'https://example.org/official-notice' } });
    fireEvent.change(within(leads).getByLabelText('Stage'), { target: { value: 'open' } });
    fireEvent.change(within(leads).getByLabelText('Procurement scope'), { target: { value: 'airport-wide' } });
    const detail = { kind: 'manual', leadKey: key, title: lead.title, buyer: 'Synthetic buyer', sourceUrl: 'https://example.org/official-notice',
      stage: 'open', submissionDeadline: null, scope: 'airport-wide', terminalIds: [], confirmedBy: 'user@example.org' };
    api.confirm.mockResolvedValue(undefined);
    api.load.mockResolvedValue({ notices: [{
      id: 'notice', airport_id: 'airport-0', airportName: 'Synthetic airport', iataCode: 'A00',
      title: lead.title, buyer: detail.buyer, reference: '', sourceUrl: detail.sourceUrl, stage: 'open', scope: 'airport-wide',
      submissionDeadline: '', relevanceScore: null, noticeKey: 'notice-key', lastCheckedAt: base.requestedAt, detail,
    }], runs: [sourceRun] });
    fireEvent.click(within(leads).getByRole('button', { name: 'Save confirmed tender' }));
    await waitFor(() => expect(api.confirm).toHaveBeenCalledWith(expect.objectContaining({ key, runId: 'run' }), detail));
    await waitFor(() => expect(within(leads).getByRole('button', { name: 'Confirmed (1)' })).toBeVisible());
    expect(api.advance).not.toHaveBeenCalled();
  });
  it('deletes a finished search after confirmation but blocks searches that hold a saved tender', async () => {
    api.remove.mockResolvedValue(undefined);
    api.load.mockResolvedValue({
      notices: [],
      runs: [{ ...base, id: 'failed-run', status: 'failed', errorMessage: 'Synthetic failure.' }, { ...base, id: 'active-run', status: 'running' }],
    });
    renderPage();
    const history = await screen.findByRole('region', { name: 'Tender run history' });
    const [failed, running] = within(history).getAllByRole('button', { name: /^Delete A00 search/ });
    expect(running).toBeDisabled();
    fireEvent.click(failed!);
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(within(history).getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(expect.objectContaining({ id: 'failed-run' })));
    await waitFor(() => expect(within(history).getAllByRole('row')).toHaveLength(2));
  });
});

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNavigationContext } from '@/lib/navigation';
import { TendersPage } from './tenders-page';

const api = vi.hoisted(() => ({ load: vi.fn(), create: vi.fn(), advance: vi.fn(), remove: vi.fn() }));
vi.mock('@/services/tenders.service', async importOriginal => ({
  runDeleteBlocker: (await importOriginal<typeof import('@/services/tenders.service')>()).runDeleteBlocker,
  loadTenderWorkspace: api.load, createTenderBatch: api.create, advanceTenderSearch: api.advance,
  loadTenderTracking: async () => new Map(), deleteTenderRun: api.remove,
}));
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
  vi.resetAllMocks(); api.load.mockResolvedValue({ runs: [], notices: [] });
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
  it('describes what the agent is doing in plain language and the final outcome', async () => {
    const report = { notices: [], leads: [{}], sourcesChecked: [], limitations: [], summary: 'Synthetic saved report.' };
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
    expect(screen.getByRole('heading', { name: 'Needs verification (1)' })).toBeVisible();
    expect(screen.getByText('Synthetic long summary.')).not.toBeVisible();
    expect(screen.getByText('Synthetic missing deadline.')).not.toBeVisible();
    fireEvent.click(screen.getByText('Synthetic notice requiring verification'));
    expect(screen.getByRole('link', { name: 'Open source to verify' })).toHaveAttribute('href', 'https://example.org/test');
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

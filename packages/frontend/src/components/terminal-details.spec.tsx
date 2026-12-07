import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeResearchReport, type TerminalResearchReport } from '@rayfin-app/shared';
import type { SavedTerminalResearch } from '@/services/terminal-research.service';
import type { ReactNode } from 'react';
import { AppNavigationContext } from '@/lib/navigation';
import { TerminalDetails } from './terminal-details';

const service = vi.hoisted(() => ({
  loadTerminalResearch: vi.fn(),
  startTerminalResearch: vi.fn(),
  checkTerminalResearch: vi.fn(),
}));
vi.mock('@/services/terminal-research.service', () => service);
vi.mock('@/services/tenders.service', () => ({
  loadTenderWorkspace: vi.fn(async () => ({ runs: [], notices: [] })),
  loadTenderTracking: vi.fn(async () => new Map()),
}));
const navigation = { openTender: vi.fn(), openTerminal: vi.fn() };
const wrapper = ({ children }: { children: ReactNode }) => <AppNavigationContext.Provider value={navigation}>{children}</AppNavigationContext.Provider>;

const terminal = { id: 't5', name: '5', terminalKey: 'LHR|5', airport_id: 'lhr',
  domestic: true, international: true, schengen: false, transborder: false };
const airport = { id: 'lhr', name: 'Heathrow', iataCode: 'LHR', region: 'europe' as const,
  passengerSize: 'over-40m' as const, countryCode: 'GB', countryName: 'United Kingdom', terminals: [terminal] };
const output: TerminalResearchReport = {
  iataCode: 'LHR', terminalKey: 'LHR|5', coverage: 'complete', summary: 'Yesterday’s research summary.',
  limitations: [], findings: [{ key: 'project', title: 'Terminal refurbishment', category: 'development',
    scope: 'terminal', evidence: 'source-backed', summary: 'Work at the selected terminal.',
    businessRelevance: 'Passenger service changes.', eventDate: null,
    sources: [{ title: 'Official announcement', url: 'https://example.org/announcement', publishedDate: null }] }],
};
function run(id: string, requestedAt: string, report: TerminalResearchReport): SavedTerminalResearch {
  return { id, requestedAt, report, ...encodeResearchReport(JSON.stringify(report)), terminal_id: terminal.id,
    activeKey: id, airportName: airport.name, iataCode: 'LHR', terminalName: '5', terminalKey: terminal.terminalKey,
    completedAt: requestedAt, since: '2025-12-07T00:00:00Z', status: 'completed', responseId: '',
    step: 0, agentVersion: '7', errorMessage: '' };
}
const yesterday = run('old', '2026-12-06T10:00:00Z', output);
const today = run('new', '2026-12-07T10:00:00Z', { ...output, summary: 'No new developments today.', findings: [] });

describe('terminal research workspace', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    service.loadTerminalResearch.mockResolvedValue([today, yesterday]);
    service.startTerminalResearch.mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows retained developments and lets the user inspect both dated reports', async () => {
    render(<TerminalDetails airport={airport} terminal={terminal} onBack={vi.fn()} onSelectTerminal={vi.fn()} />, { wrapper });
    expect(await screen.findByRole('heading', { name: 'Terminal refurbishment' })).toBeVisible();
    expect(screen.getByText('No new developments today.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /6 Dec 2026/ }));
    expect(screen.getByText('Yesterday’s research summary.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /7 Dec 2026/ }));
    expect(screen.queryByRole('heading', { name: 'Terminal refurbishment' })).toBeNull();
    expect(screen.getByText('No developments in this report')).toBeVisible();
  });

  it('starts research for the canonical selected terminal and surfaces a failure', async () => {
    service.startTerminalResearch.mockRejectedValueOnce(new Error('Research permission denied.'));
    render(<TerminalDetails airport={airport} terminal={terminal} onBack={vi.fn()} onSelectTerminal={vi.fn()} />, { wrapper });
    await screen.findByRole('heading', { name: 'Terminal refurbishment' });
    fireEvent.click(screen.getByRole('button', { name: 'Run terminal research' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Research permission denied.');
    expect(service.startTerminalResearch).toHaveBeenCalledWith({ airport, terminal });
  });

  it('refreshes failed polling history and releases the run button', async () => {
    const active: SavedTerminalResearch = { ...yesterday, status: 'running', report: null, reportJson: '' };
    const failed: SavedTerminalResearch = { ...active, status: 'failed', errorMessage: 'The provider could not finish.' };
    service.loadTerminalResearch.mockResolvedValueOnce([active]).mockResolvedValue([failed]);
    service.checkTerminalResearch.mockRejectedValueOnce(new Error(failed.errorMessage));
    render(<TerminalDetails airport={airport} terminal={terminal} onBack={vi.fn()} onSelectTerminal={vi.fn()} />, { wrapper });
    expect(await screen.findByRole('alert')).toHaveTextContent(failed.errorMessage);
    expect(await screen.findByRole('button', { name: /failed · 0 developments/i })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Run terminal research' })).toBeEnabled();
  });
});

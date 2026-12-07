import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { TerminalRecord } from '@rayfin-app/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/App';
import type { DatabaseAirport } from '@/services/airport-database.service';

const service = vi.hoisted(() => ({ loadAirportDatabase: vi.fn() }));
vi.mock('@/services/airport-database.service', () => ({
  loadAirportDatabase: service.loadAirportDatabase,
  errorText: (error: unknown) => (error instanceof Error ? error.message : String(error)),
}));
vi.mock('@/services/terminal-research.service', () => ({
  loadTerminalResearch: vi.fn(async () => []),
  startTerminalResearch: vi.fn(async () => {}),
  checkTerminalResearch: vi.fn(async () => 'answered'),
}));
vi.mock('@/services/tenders.service', () => ({
  loadTenderWorkspace: vi.fn(async () => ({ runs: [], notices: [] })),
  loadTenderTracking: vi.fn(async () => new Map()),
  loadAirportActivity: vi.fn(async () => new Map()),
}));

function renderAirports() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Airports database' }));
}

function terminal(id: string, name: string, airportId: string, traffic: Partial<TerminalRecord> = {}): TerminalRecord {
  return {
    id,
    name,
    terminalKey: `${airportId}|${name}`,
    domestic: false,
    international: true,
    schengen: false,
    transborder: false,
    airport_id: airportId,
    ...traffic,
  };
}

const heathrow: DatabaseAirport = {
  id: 'lhr',
  iataCode: 'LHR',
  name: 'Heathrow Airport',
  passengerSize: 'over-40m',
  region: 'europe',
  countryCode: 'GB',
  countryName: 'United Kingdom',
  terminals: [terminal('lhr-2', '2', 'lhr', { domestic: true }), terminal('lhr-5', '5', 'lhr')],
};

const abidjan: DatabaseAirport = {
  id: 'abj',
  iataCode: 'ABJ',
  name: 'Felix Houphouet-Boign Airport',
  passengerSize: '2-5m',
  region: 'africa',
  countryCode: 'CI',
  countryName: "Cote d'Ivoire",
  terminals: [terminal('abj-1', 'Main', 'abj')],
};

describe('Airports database', () => {
  beforeEach(() => {
    service.loadAirportDatabase.mockResolvedValue([heathrow, abidjan]);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('lists airports with totals and filters them by search', async () => {
    renderAirports();
    expect(await screen.findByRole('button', { name: 'Heathrow Airport' })).toBeVisible();
    expect(screen.getByLabelText('Database totals')).toHaveTextContent('Airports2Terminals3Countries2');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'abj' } });
    expect(screen.queryByRole('button', { name: 'Heathrow Airport' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Felix Houphouet-Boign Airport' })).toBeVisible();
  });

  it('opens terminal details from an expanded airport and navigates back', async () => {
    renderAirports();
    fireEvent.click(await screen.findByRole('button', { name: 'Heathrow Airport' }));
    const list = screen.getByRole('list', { name: 'Heathrow Airport terminals' });
    fireEvent.click(within(list).getByRole('button', { name: /Terminal 2/ }));

    expect(screen.getByRole('heading', { level: 1, name: 'Terminal 2' })).toHaveFocus();
    expect(screen.getByText('Domestic, International')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Terminal 5/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Terminal 5' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: /Back to airports database/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Airports database' })).toBeVisible();
  });

  it('pages the all-terminals view', async () => {
    renderAirports();
    await screen.findByRole('button', { name: 'Heathrow Airport' });
    fireEvent.click(screen.getByRole('button', { name: 'All terminals' }));
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '5' } });
    expect(screen.getByText('Showing 1–3 of 3 terminals')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('shows a load failure with a retry', async () => {
    service.loadAirportDatabase.mockRejectedValueOnce(new Error('Permission denied.'));
    renderAirports();
    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied.');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Try again' })));
    expect(await screen.findByRole('button', { name: 'Heathrow Airport' })).toBeVisible();
  });
});

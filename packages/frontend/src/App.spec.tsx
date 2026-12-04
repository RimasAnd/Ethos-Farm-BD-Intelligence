import { fireEvent, render, screen } from '@testing-library/react';
import { parseAirportResearchReport } from '@rayfin-app/shared';
import { describe, expect, it, vi } from 'vitest';

import App from '@/App';
import type { AirportResearchService } from '@/services/airport-research.service';

const runResearch = vi.hoisted(() => vi.fn<AirportResearchService['run']>());

vi.mock('@/services/airport-research.service', () => ({
  foundryAirportResearchService: { run: runResearch },
}));

describe('BD intelligence application', () => {
  it('navigates to the tender register and filters demonstration records', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Tenders & Procurement' }));
    expect(
      screen.getByRole('heading', { name: 'Tenders & Procurement' })
    ).toBeVisible();
    expect(screen.getByText('Illustrative records only.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Search demo tenders'), {
      target: { value: 'Alderwick' },
    });

    expect(
      screen.getByText('DEMO - Passenger experience improvement services')
    ).toBeVisible();
    expect(
      screen.queryByText('DEMO - Terminal customer service training')
    ).toBeNull();
  });

  it('updates shortlist and bid decisions in the demo tender state', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Tenders & Procurement' }));

    const tenderTitle = 'DEMO - Passenger experience improvement services';
    fireEvent.change(screen.getByLabelText(`Bid decision for ${tenderTitle}`), {
      target: { value: 'Bid' },
    });
    expect(
      screen.getByLabelText(`Bid decision for ${tenderTitle}`)
    ).toHaveValue('Bid');

    fireEvent.click(screen.getByRole('button', { name: `Shortlist ${tenderTitle}` }));
    expect(screen.getByText('1 shortlisted')).toBeVisible();
  });

  it('allows editing company knowledge as a session-only draft', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Company Knowledge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit knowledge' }));
    fireEvent.change(screen.getByLabelText('Company name'), {
      target: { value: 'Ethos Farm Demo' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(screen.getByLabelText('Company name')).toHaveValue('Ethos Farm Demo');
    expect(
      screen.getByText('Draft updated for this browser session only.')
    ).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Overview' }));
    fireEvent.click(screen.getByRole('button', { name: 'Company Knowledge' }));
    expect(screen.getByLabelText('Company name')).toHaveValue('Ethos Farm Demo');
  });

  it('runs airport research and shows cited findings as unverified', async () => {
    runResearch.mockImplementation(async (_query, { onProgress }) => {
      onProgress('in_progress');
      const parsed = parseAirportResearchReport(
        JSON.stringify({
          scope: 'Heathrow terminals',
          coverage: 'partial',
          airports: [
            {
              name: 'London Heathrow',
              iataCode: 'LHR',
              passengerService: 'both',
              findings: [],
              terminals: [
                {
                  name: 'Terminal 5',
                  findings: [
                    {
                      field: 'operator',
                      value: 'Example operator',
                      status: 'Verified',
                      evidence: [{ url: 'https://example.com/t5', title: 'Example source' }],
                    },
                  ],
                },
              ],
            },
          ],
        })
      );
      if (!parsed.ok) throw new Error(parsed.reason);
      return { runId: 'resp_test', report: parsed.report, truncated: false, inputTokens: 1, outputTokens: 2 };
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'AI Research' }));
    fireEvent.change(screen.getByLabelText('Your research question'), {
      target: { value: 'Heathrow terminal operators' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run research' }));

    expect(await screen.findByRole('heading', { name: 'Terminal 5' })).toBeVisible();
    expect(screen.getByText('Unverified - human review required')).toBeVisible();
    expect(screen.getByRole('link', { name: /Example source/ })).toHaveAttribute(
      'href',
      'https://example.com/t5'
    );
    expect(runResearch).toHaveBeenCalledWith('Heathrow terminal operators', expect.anything());
  });

  it('surfaces research failures instead of inventing a result', async () => {
    runResearch.mockRejectedValue(
      new Error('This app identity is not authorised to use the Foundry research agent.')
    );
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'AI Research' }));
    fireEvent.change(screen.getByLabelText('Your research question'), {
      target: { value: 'Find Heathrow terminals' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run research' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This app identity is not authorised to use the Foundry research agent.'
    );
    expect(screen.queryByText('Agent report')).toBeNull();
  });
});

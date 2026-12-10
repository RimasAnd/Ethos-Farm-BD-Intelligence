import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { matchingTenderPortals, validateTenderPortal, type TenderPortalRecord } from '@rayfin-app/shared';
import { TenderPortalsPage } from './tender-portals-page';

const api = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('@/services/tender-portals.service', () => ({ tenderPortalsApi: api }));
const portal: TenderPortalRecord = {
  id: 'portal-1', name: 'Synthetic portal', url: 'https://example.org/notices', description: 'Synthetic test source.',
  coverage: 'countries', region: '', countryCodes: 'GB', airportCodes: '', languages: 'English', notes: '',
  status: 'enabled', updatedAt: '2026-12-10T08:00:00Z',
};
beforeEach(() => { vi.resetAllMocks(); api.list.mockResolvedValue([]); });
describe('Tender portal directory', () => {
  it('creates a portal, keeps it visible under old filters, and reloads the saved entry', async () => {
    api.create.mockResolvedValue(portal);
    render(<TenderPortalsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add portal' }));
    const form = screen.getByRole('form', { name: 'New portal' });
    fireEvent.change(within(form).getByLabelText('Portal name'), { target: { value: portal.name } });
    fireEvent.change(within(form).getByLabelText('Public portal URL'), { target: { value: portal.url } });
    fireEvent.change(within(form).getByLabelText('Geographic coverage'), { target: { value: 'countries' } });
    fireEvent.change(within(form).getByLabelText(/^Country codes/), { target: { value: 'gb' } });
    fireEvent.change(screen.getByLabelText('Search portals'), { target: { value: 'excluded' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save portal' }));
    expect(await screen.findByText('Portal saved.')).toBeVisible();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ countryCodes: 'GB', url: portal.url }));
    expect(screen.getByRole('link', { name: portal.name })).toBeVisible();
    api.list.mockResolvedValue([portal]);
    fireEvent.click(screen.getByRole('button', { name: 'Reload directory' }));
    expect(await screen.findByRole('link', { name: portal.name })).toBeVisible();
  });
  it('retains failed edits and supports geographic filtering, disable and confirmed delete', async () => {
    api.list.mockResolvedValue([portal, { ...portal, id: 'global', name: 'Synthetic global', coverage: 'worldwide', countryCodes: '' }]);
    api.update.mockRejectedValueOnce(new Error('Permission denied.'));
    api.remove.mockResolvedValue(undefined);
    render(<TenderPortalsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Synthetic portal' }));
    const form = screen.getByRole('form', { name: 'Edit portal' });
    fireEvent.change(within(form).getByLabelText('Portal name'), { target: { value: 'Changed portal' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save portal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied.');
    expect(within(form).getByLabelText('Portal name')).toHaveValue('Changed portal');
    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
    fireEvent.change(screen.getByLabelText('Country code filter'), { target: { value: 'gb' } });
    expect(screen.queryByRole('link', { name: 'Synthetic global' })).toBeNull();
    api.update.mockResolvedValue({ status: 'disabled' });
    fireEvent.click(screen.getByRole('button', { name: 'Disable Synthetic portal' }));
    await screen.findByRole('button', { name: 'Enable Synthetic portal' });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Synthetic portal' }));
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('portal-1'));
  });
  it('surfaces a directory load failure and recovers on retry', async () => {
    api.list.mockRejectedValueOnce(new Error('Portal schema unavailable.'));
    render(<TenderPortalsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Portal schema unavailable.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Add portal' })).toBeEnabled();
  });
  it('uses compact rows, hides long details, paginates ten at a time and resets on filtering', async () => {
    api.list.mockResolvedValue(Array.from({ length: 12 }, (_, index) => ({ ...portal, id: `portal-${index}`, name: `Synthetic portal ${index}` })));
    render(<TenderPortalsPage />);
    const table = await screen.findByRole('table', { name: 'Tender portal directory' });
    expect(within(table).getAllByRole('row')).toHaveLength(11);
    expect(screen.getByText('Showing 1-10 of 12 portals')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getAllByText(portal.description)[0]).not.toBeVisible();
    fireEvent.click(screen.getByLabelText('Details for Synthetic portal 0'));
    expect(screen.getAllByText(portal.description)[0]).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText('Showing 11-12 of 12 portals')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Search portals'), { target: { value: 'Synthetic portal 0' } });
    expect(screen.getByRole('link', { name: 'Synthetic portal 0' })).toBeVisible();
    expect(screen.getByText('Page 1 of 1')).toBeVisible();
  });
  it('returns to a valid page when deleting the last row on the final page', async () => {
    api.list.mockResolvedValue(Array.from({ length: 11 }, (_, index) => ({ ...portal, id: `portal-${index}`, name: `Synthetic portal ${index}` })));
    api.remove.mockResolvedValue(undefined);
    render(<TenderPortalsPage />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Synthetic portal 10' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getByText('Showing 1-10 of 10 portals')).toBeVisible());
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  });
});
describe('Portal validation and airport matching', () => {
  it('normalizes codes and URLs and rejects credentials, local URLs and invalid coverage', () => {
    expect(validateTenderPortal({ ...portal, countryCodes: ' gb, IE, gb ', url: `${portal.url}?utm_source=test` })).toMatchObject({ countryCodes: 'GB, IE', url: portal.url });
    for (const url of ['https://user:secret@example.org', 'http://example.org', 'https://127.0.0.1', 'https://localhost', 'javascript:alert(1)']) {
      expect(() => validateTenderPortal({ ...portal, url })).toThrow();
    }
    expect(() => validateTenderPortal({ ...portal, countryCodes: 'United Kingdom' })).toThrow('2-letter');
    expect(() => validateTenderPortal({ ...portal, coverage: 'region', region: '' })).toThrow('Choose a region');
  });
  it('uses only enabled geographic matches, restricts airport-specific entries and prioritises them', () => {
    const rows: TenderPortalRecord[] = [
      { ...portal, id: 'world', name: 'Worldwide', coverage: 'worldwide', countryCodes: '' },
      { ...portal, id: 'region', coverage: 'region', region: 'europe', countryCodes: '' },
      portal,
      { ...portal, id: 'airport', airportCodes: 'LHR' },
      { ...portal, id: 'other', airportCodes: 'LGW' },
      { ...portal, id: 'disabled', status: 'disabled' },
      { ...portal, id: 'foreign', countryCodes: 'US' },
    ];
    expect(matchingTenderPortals(rows, { iataCode: 'LHR', region: 'europe', countryCode: 'GB' }).map(row => row.id)).toEqual(['airport', 'portal-1', 'region', 'world']);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listTenderPortals, tenderPortalsApi } from './tender-portals.service';

const api = vi.hoisted(() => ({ page: vi.fn(), find: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('@/lib/rayfin-client', () => ({
  getRayfinClient: async () => ({ data: { TenderPortal: {
    select: () => ({ where() { return this; }, orderBy() { return this; }, findFirst: api.find,
      first: () => ({ executePaginated: api.page, after() { return this; } }) }),
    create: api.create, update: api.update, delete: api.remove,
  } } }),
}));
const row = { id: 'portal', name: 'Synthetic portal', url: 'https://example.org/notices', description: '',
  coverage: 'countries' as const, region: '' as const, countryCodes: 'GB', airportCodes: '', languages: '', notes: '',
  status: 'enabled' as const, updatedAt: '2026-12-10T08:00:00.000Z' };
beforeEach(() => { vi.resetAllMocks(); });
describe('portal persistence service', () => {
  it('reads all pages and normalizes dates without silently accepting missing cursors', async () => {
    api.page.mockResolvedValueOnce({ items: [{ ...row, updatedAt: new Date(row.updatedAt) }], hasNextPage: true, endCursor: 'next' })
      .mockResolvedValueOnce({ items: [{ ...row, id: 'second' }], hasNextPage: false });
    expect(await listTenderPortals()).toEqual([row, { ...row, id: 'second' }]);
    api.page.mockResolvedValueOnce({ items: [], hasNextPage: true });
    await expect(listTenderPortals()).rejects.toThrow('no next-page cursor');
  });
  it('saves normalized fields and rejects duplicate URLs before creating a row', async () => {
    api.find.mockResolvedValueOnce(null);
    api.create.mockImplementation(async value => value);
    expect(await tenderPortalsApi.create({ ...row, countryCodes: 'gb' })).toMatchObject({ countryCodes: 'GB', url: row.url });
    api.find.mockResolvedValueOnce({ id: 'other' });
    await expect(tenderPortalsApi.create(row)).rejects.toThrow('already in the directory');
    expect(api.create).toHaveBeenCalledTimes(1);
  });
  it('validates merged updates and does not change a missing or duplicate portal', async () => {
    api.find.mockResolvedValueOnce(row);
    api.update.mockResolvedValue({ status: 'disabled', updatedAt: new Date(row.updatedAt) });
    expect(await tenderPortalsApi.update(row.id, { status: 'disabled' })).toEqual({ status: 'disabled', updatedAt: row.updatedAt });
    api.find.mockResolvedValueOnce(row).mockResolvedValueOnce({ id: 'duplicate' });
    await expect(tenderPortalsApi.update(row.id, { url: 'https://example.org/other' })).rejects.toThrow('already in the directory');
    api.find.mockResolvedValueOnce(null);
    await expect(tenderPortalsApi.update(row.id, { status: 'disabled' })).rejects.toThrow('no longer exists');
    expect(api.update).toHaveBeenCalledTimes(1);
  });
});

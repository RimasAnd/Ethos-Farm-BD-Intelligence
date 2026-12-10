import { tenderPortalFields, validateTenderPortal, type TenderPortalRecord } from '@rayfin-app/shared';
import type { CrudApi } from '@/components/useCrud';
import { getRayfinClient } from '@/lib/rayfin-client';

function normalize(row: Omit<TenderPortalRecord, 'updatedAt'> & { updatedAt: Date | string }): TenderPortalRecord {
  return { ...row, ...validateTenderPortal(row), updatedAt: new Date(row.updatedAt).toISOString() };
}
export async function listTenderPortals(): Promise<TenderPortalRecord[]> {
  const query = (await getRayfinClient()).data.TenderPortal.select([...tenderPortalFields]).orderBy({ name: 'asc' });
  const rows: TenderPortalRecord[] = [];
  let cursor: string | undefined;
  do {
    const page = await (cursor ? query.first(100).after(cursor) : query.first(100)).executePaginated();
    rows.push(...page.items.map(normalize));
    if (page.hasNextPage && !page.endCursor) throw new Error('Portal pagination returned no next-page cursor.');
    cursor = page.hasNextPage ? page.endCursor ?? undefined : undefined;
  } while (cursor);
  return rows;
}
export const tenderPortalsApi: CrudApi<TenderPortalRecord> = {
  list: listTenderPortals,
  create: async input => {
    const values = validateTenderPortal(input);
    const table = (await getRayfinClient()).data.TenderPortal;
    if (await table.select(['id']).where({ url: { eq: values.url } }).findFirst()) throw new Error('This portal URL is already in the directory.');
    return normalize(await table.create({ ...values, id: crypto.randomUUID(), updatedAt: new Date().toISOString() }));
  },
  update: async (id, patch) => {
    const table = (await getRayfinClient()).data.TenderPortal;
    const current = await table.select([...tenderPortalFields]).where({ id: { eq: id } }).findFirst();
    if (!current) throw new Error('This portal no longer exists. Reload the directory.');
    const values = validateTenderPortal({ ...current, ...patch });
    if (values.url !== current.url) {
      const duplicate = await table.select(['id']).where({ url: { eq: values.url } }).findFirst();
      if (duplicate && duplicate.id !== id) throw new Error('This portal URL is already in the directory.');
    }
    const saved = await table.update({ id }, { ...values, updatedAt: new Date().toISOString() });
    return { ...saved, ...(saved.updatedAt === undefined ? {} : { updatedAt: new Date(saved.updatedAt).toISOString() }) };
  },
  remove: async id => { await (await getRayfinClient()).data.TenderPortal.delete({ id }); },
};

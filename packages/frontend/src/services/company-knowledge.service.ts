import { validateKnowledge, type CompanyKnowledgeEntryRecord, type KnowledgeInput } from '@rayfin-app/shared';
import { getRayfinClient } from '@/lib/rayfin-client';

const fields = ['id', 'entryKey', 'vertical', 'kind', 'title', 'details', 'sourceUrl', 'sourceCheckedOn', 'status', 'updatedAt'] as const;
type WireEntry = Omit<CompanyKnowledgeEntryRecord, 'updatedAt'> & { updatedAt: Date | string };
const normalize = (row: WireEntry): CompanyKnowledgeEntryRecord => ({ ...row, ...validateKnowledge(row), updatedAt: new Date(row.updatedAt).toISOString() });

export async function listCompanyKnowledge(): Promise<CompanyKnowledgeEntryRecord[]> {
  const client = await getRayfinClient();
  const query = client.data.CompanyKnowledgeEntry.select([...fields]).orderBy({ id: 'asc' });
  const rows: CompanyKnowledgeEntryRecord[] = [];
  let cursor: string | undefined;
  do {
    const page = await (cursor ? query.first(100).after(cursor) : query.first(100)).executePaginated();
    rows.push(...page.items.map(normalize));
    if (page.hasNextPage && !page.endCursor) throw new Error('Company Knowledge pagination did not return a cursor.');
    cursor = page.hasNextPage ? page.endCursor ?? undefined : undefined;
  } while (cursor);
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export async function createKnowledge(input: KnowledgeInput, origin?: { entryKey: string; sourceCheckedOn: string }) {
  const values = validateKnowledge(input);
  const id = crypto.randomUUID();
  const row: CompanyKnowledgeEntryRecord = {
    ...values, id, entryKey: origin?.entryKey ?? id, sourceCheckedOn: origin?.sourceCheckedOn ?? '',
    status: 'draft', updatedAt: new Date().toISOString(),
  };
  return normalize(await (await getRayfinClient()).data.CompanyKnowledgeEntry.create(row));
}
export async function deleteKnowledge(id: string) {
  await (await getRayfinClient()).data.CompanyKnowledgeEntry.delete({ id });
}
export const companyKnowledgeApi = {
  list: listCompanyKnowledge,
  create: (input: Omit<CompanyKnowledgeEntryRecord, 'id'>) =>
    createKnowledge(input, { entryKey: input.entryKey, sourceCheckedOn: input.sourceCheckedOn }),
  update: async (id: string, patch: Partial<Omit<CompanyKnowledgeEntryRecord, 'id'>>): Promise<Partial<CompanyKnowledgeEntryRecord>> => {
    const saved = await (await getRayfinClient()).data.CompanyKnowledgeEntry.update({ id }, patch);
    return { ...saved, ...(saved.updatedAt === undefined ? {} : { updatedAt: new Date(saved.updatedAt).toISOString() }) };
  },
  remove: deleteKnowledge,
};

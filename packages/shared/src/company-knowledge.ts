export const knowledgeVerticals = [
  { id: 'experience', name: 'Customer & Employee Experience (CX / EX) Consultancy' },
  { id: 'learning', name: 'Learning' },
  { id: 'innovation', name: 'Innovations, Data & Insights' },
  { id: 'people', name: 'People Solutions' },
] as const;
export type KnowledgeVertical = typeof knowledgeVerticals[number]['id'];
export const knowledgeKinds = {
  capability: 'Services & capabilities',
  keywords: 'Tender search terms',
  exclusion: 'Exclusions & boundaries',
  'case-study': 'Case study',
} as const;
export interface CompanyKnowledgeEntryRecord {
  id: string;
  entryKey: string;
  vertical: KnowledgeVertical;
  kind: keyof typeof knowledgeKinds;
  title: string;
  details: string;
  sourceUrl: string;
  sourceCheckedOn: string;
  status: 'draft' | 'approved';
  updatedAt: string;
}
export type KnowledgeInput = Pick<CompanyKnowledgeEntryRecord, 'vertical' | 'kind' | 'title' | 'details' | 'sourceUrl'>;

export function validateKnowledge(input: KnowledgeInput): KnowledgeInput {
  if (!knowledgeVerticals.some(item => item.id === input.vertical) || !Object.hasOwn(knowledgeKinds, input.kind)) {
    throw new Error('Choose a valid service area and entry type.');
  }
  const title = input.title.trim();
  const details = input.details.trim();
  const sourceUrl = input.sourceUrl.trim();
  if (!title || title.length > 200 || !details || details.length > 4000 || sourceUrl.length > 2000) {
    throw new Error('Enter a title (up to 200 characters) and details (up to 4000 characters). Source URLs can be up to 2000 characters.');
  }
  if (sourceUrl) {
    let url: URL;
    try { url = new URL(sourceUrl); } catch { throw new Error('Enter a valid HTTPS source URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Enter a valid HTTPS source URL without credentials.');
  }
  if (input.kind === 'case-study' && !sourceUrl) throw new Error('Case studies need a source URL.');
  return { ...input, title, details, sourceUrl };
}

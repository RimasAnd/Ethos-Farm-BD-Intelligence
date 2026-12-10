import { FIND_A_TENDER_ORIGIN, isClosedOfficialTender, parseOfficialTender, type OfficialTender } from './find-a-tender.js';

const listingPath = '/api/1.0/ocdsReleasePackages';
const maxPages = 3;
const maxRecords = 5;
const maxResponseBytes = 2_000_000;
const windowDays = 30;

export interface OfficialDiscovery {
  status: 'complete' | 'partial' | 'unavailable';
  sourceUrl: string;
  plannedStageSourceUrls: string[];
  queriedSourceUrls: string[];
  checkedAt: string;
  updatedFrom: string;
  pagesRead: number;
  releasesScanned: number;
  duplicateReleases: number;
  airportMatches: number;
  exclusions: { unrelatedAirport: number; closedOrExpired: number; unusableRecord: number };
  records: OfficialTender[];
  limitations: string[];
}
function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function normalized(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
function airportPhrases(name: string): string[] {
  const full = normalized(name);
  const distinctive = full.split(' ').filter(word => !['the', 'international', 'airport', 'airports', 'limited', 'ltd'].includes(word)).join(' ');
  if (!distinctive) return [];
  return [...new Set([full, distinctive, distinctive.replace(/^london /, '')])].filter(Boolean);
}
function nextPage(value: unknown): URL | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new Error('The official API returned invalid pagination.');
  const url = new URL(value);
  const allowed = ['limit', 'cursor', 'updatedFrom', 'updatedTo', 'stages'];
  if (url.origin !== FIND_A_TENDER_ORIGIN || url.pathname !== listingPath || url.username || url.password ||
      [...url.searchParams.keys()].some(key => !allowed.includes(key)) ||
      !['planning', 'tender'].includes(url.searchParams.get('stages') ?? '')) {
    throw new Error('The official API returned an unexpected next-page URL.');
  }
  return url;
}
async function readPackage(response: Response): Promise<unknown> {
  if (!response.body) throw new Error('The official API returned an empty response.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxResponseBytes) {
        await reader.cancel();
        throw new Error('The official API response exceeded the safe size limit.');
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}
export async function discoverOfficialTenders(airportName: string, asOf: string): Promise<OfficialDiscovery> {
  const date = new Date(asOf);
  if (!Number.isFinite(date.getTime()) || !airportName.trim()) throw new Error('Official discovery needs a valid airport name and research date.');
  const researchDate = date.toISOString();
  const updatedFrom = new Date(date.getTime() - windowDays * 86_400_000).toISOString();
  const first = new URL(listingPath, FIND_A_TENDER_ORIGIN);
  first.search = new URLSearchParams({ limit: '100', stages: 'tender', updatedFrom: updatedFrom.slice(0, 19), updatedTo: researchDate.slice(0, 19) }).toString();
  const planning = new URL(first);
  planning.searchParams.set('stages', 'planning');
  const result: OfficialDiscovery = {
    status: 'complete', sourceUrl: first.href, plannedStageSourceUrls: [first.href, planning.href], queriedSourceUrls: [],
    checkedAt: new Date().toISOString(), updatedFrom,
    pagesRead: 0, releasesScanned: 0, duplicateReleases: 0, airportMatches: 0,
    exclusions: { unrelatedAirport: 0, closedOrExpired: 0, unusableRecord: 0 }, records: [],
    limitations: [`Official discovery scans at most ${maxPages * 100} Find a Tender planning/tender releases updated in the last ${windowDays} days. Older unchanged notices and group-only buyer names may be missed; targeted web searches are still required.`],
  };
  const phrases = airportPhrases(airportName);
  if (!phrases.length) {
    result.status = 'unavailable';
    result.limitations.push('The saved airport name is too generic to filter official notices safely.');
    return result;
  }
  const seenIds = new Set<string>();
  const seenPages = new Set<string>();
  const pages = [first, planning];
  try {
    while (pages.length && result.pagesRead < maxPages && result.records.length < maxRecords) {
      const url = pages.shift()!;
      if (seenPages.has(url.href)) throw new Error('The official API repeated a pagination page.');
      seenPages.add(url.href);
      result.queriedSourceUrls.push(url.href);
      const response = await fetch(url.href, { headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(6_000) });
      if (!response.ok) {
        const retry = response.headers.get('Retry-After');
        throw new Error(`Find a Tender discovery returned HTTP ${response.status}.${retry ? ` Retry-After: ${retry.slice(0, 80)}; no immediate retry was made.` : ''}`);
      }
      const body = object(await readPackage(response));
      if (!body || !Array.isArray(body.releases) || body.releases.length > 100) throw new Error('The official API returned an invalid release package.');
      result.pagesRead++;
      for (const raw of body.releases) {
        result.releasesScanned++;
        const release = object(raw);
        const id = release?.id;
        if (typeof id !== 'string' || !/^\d{6}-20\d{2}$/.test(id)) { result.exclusions.unusableRecord++; continue; }
        if (seenIds.has(id)) { result.duplicateReleases++; continue; }
        seenIds.add(id);
        const record = parseOfficialTender(id, { releases: [raw] });
        if (!record) { result.exclusions.unusableRecord++; continue; }
        const text = normalized([record.buyer, record.title, record.description, ...(record.lotDescriptions ?? [])].join(' '));
        if (!/\bairports?\b/.test(text) || !phrases.some(phrase => ` ${text} `.includes(` ${phrase} `))) { result.exclusions.unrelatedAirport++; continue; }
        if (isClosedOfficialTender(record, researchDate) || record.publishedDate > researchDate.slice(0, 10)) { result.exclusions.closedOrExpired++; continue; }
        result.airportMatches++;
        if (result.records.length < maxRecords) result.records.push(record);
      }
      const next = nextPage(object(body.links)?.next);
      if (next) pages.push(next);
    }
    if (pages.length || result.records.length === maxRecords) {
      result.status = 'partial';
      result.limitations.push('The official discovery page/candidate limit was reached. This is not a complete search of the notice catalogue.');
    }
  } catch (error) {
    result.status = result.pagesRead ? 'partial' : 'unavailable';
    result.limitations.push(`Official discovery could not complete: ${error instanceof Error ? error.message : 'unknown retrieval failure'}`);
  }
  return result;
}

export const tenderDiscoveryGuidance = 'Use a buyer-first, candidate-first workflow within the existing 20-search ceiling. ' +
  'First resolve this airport\'s public aliases, legal buyer, owner/operator and any group procurement organisation from cited public evidence. Never invent them. ' +
  'Group procurement is not automatically procurement for this airport or a selected terminal; verify the scope before including it. ' +
  'Then find individual notices using the verified names, relevant approved service terms, procurement terminology and the matching portal domains. ' +
  'Use short, varied queries: airport/buyer plus one service family or solicitation term, followed by exact titles/references for promising candidates. ' +
  'Do not require the current year in every query: older notices can still be open. Read actual deadlines and amendments instead. ' +
  'Reserve searches for verifying candidates and finding alternative public evidence when a source cannot be read. Do not repeatedly search the same inaccessible portal. ' +
  'The optional officialDiscovery JSON contains actual records retrieved by the application, not invented findings; check their buyer, scope and approved service fit before recommending them. ' +
  'Report its status, bounds and retrieval limitations honestly. Official API records may support evidence even when an HTML page is inaccessible. ' +
  'Explain the discovery funnel in summary/limitations: distinct candidates found, retained notices/leads and exclusions for unrelated buyer/scope, expired/awarded status or missing evidence. Do not invent counts. ' +
  'For sources whose page text was not obtained, distinguish search-result-only evidence, confirmed HTTP/login failures and not-checked sources in the source title/limitations. A missing page text alone is not proof of an access denial. ';

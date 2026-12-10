import type { TenderNotice, TenderSearchReport } from '@rayfin-app/shared';

// UK Find a Tender pages block automated browsing, but its public OCDS data API is the official source.
export const FIND_A_TENDER_ORIGIN = 'https://www.find-tender.service.gov.uk';
const MAX_OFFICIAL_LOOKUPS = 5;
const noticeIdPattern = /^\d{6}-20\d{2}$/;
const urlIdPattern = /find-tender\.service\.gov\.uk\/Notice\/(\d{6}-20\d{2})/gi;
const textIdPattern = /\b(\d{6}-20\d{2})\b/g;

export interface OfficialTender {
  noticeId: string;
  url: string;
  title: string;
  buyer: string;
  reference: string;
  status: string;
  stage: 'open' | 'upcoming';
  description: string;
  lotDescriptions?: string[];
  procedure: string;
  publishedDate: string;
  submissionDeadline: string | null;
  submissionDeadlineInstant: string | null;
  deadlineText: string;
  contractStartDate: string | null;
  contractEndDate: string | null;
  contractDurationDays: number | null;
}
export type OfficialLookup = { ok: true; tender: OfficialTender } | { ok: false; noticeId: string; message: string };

export function findTenderNoticeUrl(noticeId: string): string {
  return `${FIND_A_TENDER_ORIGIN}/Notice/${noticeId}`;
}
export function findTenderNoticeId(url: string): string | null {
  const match = /^https?:\/\/(?:www\.)?find-tender\.service\.gov\.uk\/Notice\/(\d{6}-20\d{2})(?:[/?#]|$)/i.exec(url);
  return match ? match[1]! : null;
}
export function findTenderIds(report: TenderSearchReport | null, citedUrls: Iterable<string> = []): string[] {
  const ids = new Set<string>();
  const scan = (value: string, allowBareIds: boolean) => {
    for (const match of value.matchAll(urlIdPattern)) ids.add(match[1]!);
    if (allowBareIds) for (const match of value.matchAll(textIdPattern)) ids.add(match[1]!);
  };
  for (const notice of report?.notices ?? []) scan(notice.sourceUrl, false);
  for (const lead of report?.leads ?? []) {
    scan(lead.sourceUrl, false);
    const text = `${lead.title} ${lead.reason}`;
    scan(text, /find a tender/i.test(text));
  }
  for (const source of report?.sourcesChecked ?? []) scan(source.url, false);
  for (const url of citedUrls) scan(url, false);
  return [...ids].filter(id => noticeIdPattern.test(id)).slice(0, MAX_OFFICIAL_LOOKUPS);
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function str(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function londonDate(iso: string): string | null {
  const parsed = new Date(iso);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso) || !Number.isFinite(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(parsed);
}
function londonDeadline(iso: string): string {
  const parsed = new Date(iso);
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hour12: false, timeZoneName: 'short',
  }).format(parsed);
  return `${text} (official Find a Tender deadline)`;
}
function latestRelease(body: unknown): Record<string, unknown> | null {
  const releases = record(body)?.releases;
  if (!Array.isArray(releases)) return null;
  return releases.map(record).filter((item): item is Record<string, unknown> => item !== null)
    .sort((a, b) => str(b.date, 40).localeCompare(str(a.date, 40)))[0] ?? null;
}

export function parseOfficialTender(noticeId: string, body: unknown): OfficialTender | null {
  const release = latestRelease(body);
  const tender = record(release?.tender);
  if (!release || !tender) return null;
  const tags = Array.isArray(release.tag) ? release.tag.filter((tag): tag is string => typeof tag === 'string') : [];
  const parties = Array.isArray(release.parties) ? release.parties.map(record) : [];
  const buyerParty = parties.find(party => Array.isArray(party?.roles) && party.roles.includes('buyer'));
  const buyer = str(record(release.buyer)?.name, 250) || str(buyerParty?.name, 250);
  const title = str(tender.title, 250);
  const publishedDate = londonDate(str(release.date, 40));
  if (!title || !buyer || !publishedDate) return null;
  const deadlineIso = str(record(tender.tenderPeriod)?.endDate, 40);
  const lots = Array.isArray(tender.lots) ? tender.lots.map(record) : [];
  const periods = [record(tender.contractPeriod), ...lots.map(lot => record(lot?.contractPeriod))]
    .filter((period): period is Record<string, unknown> => period !== null);
  const startIso = periods.map(period => str(period.startDate, 40)).find(Boolean) ?? '';
  const endIso = periods.map(period => str(period.endDate, 40)).find(Boolean) ?? '';
  const duration = periods.map(period => period.durationInDays).find(value => typeof value === 'number' && Number.isInteger(value) && value > 0);
  return {
    noticeId, url: findTenderNoticeUrl(noticeId), title, buyer,
    reference: str(tender.id, 160), status: str(tender.status, 40),
    stage: tags.includes('planning') && !tags.includes('tender') ? 'upcoming' : 'open',
    description: str(tender.description, 1500), procedure: str(tender.procurementMethodDetails, 200),
    lotDescriptions: lots.map(lot => str(lot?.description, 800)).filter(Boolean).slice(0, 8),
    publishedDate, submissionDeadline: deadlineIso ? londonDate(deadlineIso) : null,
    submissionDeadlineInstant: /(?:Z|[+-]\d{2}:\d{2})$/i.test(deadlineIso) && Number.isFinite(Date.parse(deadlineIso)) ? deadlineIso : null,
    deadlineText: deadlineIso && londonDate(deadlineIso) ? londonDeadline(deadlineIso) : '',
    contractStartDate: startIso ? londonDate(startIso) : null, contractEndDate: endIso ? londonDate(endIso) : null,
    contractDurationDays: typeof duration === 'number' ? duration : null,
  };
}

export async function lookupOfficialTender(noticeId: string): Promise<OfficialLookup> {
  if (!noticeIdPattern.test(noticeId)) return { ok: false, noticeId, message: 'Invalid Find a Tender notice ID.' };
  let response: Response;
  try {
    response = await fetch(`${FIND_A_TENDER_ORIGIN}/api/1.0/ocdsReleasePackages/${noticeId}`, {
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, noticeId, message: `Official Find a Tender record ${noticeId} could not be reached.` };
  }
  if (!response.ok) return { ok: false, noticeId, message: `Official Find a Tender record ${noticeId} returned HTTP ${response.status}.` };
  let body: unknown;
  try { body = await response.json() as unknown; } catch {
    return { ok: false, noticeId, message: `Official Find a Tender record ${noticeId} was unreadable.` };
  }
  const tender = parseOfficialTender(noticeId, body);
  return tender ? { ok: true, tender } : { ok: false, noticeId, message: `Official Find a Tender record ${noticeId} had no usable tender data.` };
}

export function isLiveOfficialTender(tender: OfficialTender, asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return ['active', 'planning', 'planned'].includes(tender.status) &&
    !isClosedOfficialTender(tender, asOf) && tender.publishedDate <= day &&
    (tender.status !== 'active' || tender.stage === 'upcoming' || !!tender.submissionDeadline);
}

export function isClosedOfficialTender(tender: OfficialTender, asOf: string): boolean {
  return ['complete', 'cancelled', 'unsuccessful', 'withdrawn'].includes(tender.status) ||
    (!!tender.submissionDeadline && tender.submissionDeadline < asOf.slice(0, 10)) ||
    (!!tender.submissionDeadlineInstant && Number.isFinite(Date.parse(asOf)) &&
      Date.parse(tender.submissionDeadlineInstant) < Date.parse(asOf));
}

/** Official dates and identifiers always override the agent's copy for Find a Tender notices. */
export function applyOfficialTender(notice: TenderNotice, tender: OfficialTender): TenderNotice {
  const quoted = notice.sourceQuote.trim();
  const officialQuote = quoted && [tender.description, ...(tender.lotDescriptions ?? [])].some(text => text.includes(quoted));
  return {
    ...notice, title: tender.title, buyer: tender.buyer, reference: tender.reference || notice.reference,
    stage: tender.stage, sourceUrl: tender.url, sourceTitle: `Find a Tender notice ${tender.noticeId}`,
    sourceQuote: (officialQuote ? quoted : tender.description || tender.lotDescriptions?.[0] || notice.sourceQuote).slice(0, 800),
    publishedDate: tender.publishedDate, submissionDeadline: tender.submissionDeadline,
    deadlineText: tender.deadlineText, contractStartDate: tender.contractStartDate, contractEndDate: tender.contractEndDate,
  };
}

export function officialContext(tenders: OfficialTender[]): string {
  return JSON.stringify(tenders.map(t => ({
    noticeId: t.noticeId, sourceUrl: t.url, title: t.title, buyer: t.buyer, reference: t.reference, status: t.status,
    stage: t.stage, procedure: t.procedure, description: t.description, lotDescriptions: t.lotDescriptions, publishedDate: t.publishedDate,
    submissionDeadline: t.submissionDeadline, deadlineText: t.deadlineText, contractStartDate: t.contractStartDate,
    contractEndDate: t.contractEndDate, contractDurationDays: t.contractDurationDays,
  })));
}

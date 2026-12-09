import { knowledgeVerticals, type KnowledgeVertical } from './company-knowledge.js';
import { reportPartFields, type ReportParts } from './terminal-research.js';

export const MAX_TENDER_AIRPORTS = 5;
export const MAX_TENDER_SEARCHES = 20;
export type TenderRunStatus = 'queued' | 'running' | 'completed' | 'partial' | 'failed' | 'cancelled';
export interface TenderBatchInput {
  batchId: string;
  airportIds: string[];
  terminalIds: string[];
  verticals: KnowledgeVertical[];
}
export interface TenderSearchRunRecord extends ReportParts {
  id: string;
  batchId: string;
  airport_id: string;
  activeKey: string;
  airportName: string;
  iataCode: string;
  verticalsJson: string;
  terminalIdsJson: string;
  criteriaJson: string;
  requestedAt: string;
  completedAt: string;
  status: TenderRunStatus;
  responseId: string;
  step: number;
  agentVersion: string;
  errorMessage: string;
}
export interface TenderSearchStepRecord {
  id: string;
  operationKey: string;
  responseId: string;
  createdAt: string;
}
export interface TenderNotice {
  title: string;
  buyer: string;
  reference: string;
  summary: string;
  stage: 'open' | 'upcoming';
  scope: 'terminal' | 'airport-wide';
  terminalIds: string[];
  verticals: KnowledgeVertical[];
  sourceUrl: string;
  sourceTitle: string;
  sourceQuote: string;
  publishedDate: string | null;
  submissionDeadline: string | null;
  deadlineText: string;
  contractStartDate: string | null;
  contractEndDate: string | null;
  score: { service: number; scope: number; evidence: number; timing: number };
  relevanceReason: string;
  matchedKnowledgeIds: string[];
  exclusionConcerns: string;
  eligibilityUnknowns: string;
}
export interface ManualTenderNotice {
  kind: 'manual';
  leadKey: string;
  title: string;
  buyer: string;
  sourceUrl: string;
  stage: 'open' | 'upcoming';
  submissionDeadline: string | null;
  scope: 'terminal' | 'airport-wide';
  terminalIds: string[];
  confirmedBy: string;
}
export function isManualTender(detail: TenderNotice | ManualTenderNotice): detail is ManualTenderNotice {
  return 'kind' in detail && detail.kind === 'manual';
}
export interface TenderLeadEvidence {
  buyer: string;
  procurementScope: string;
  sourceQuote: string;
  status: 'open' | 'upcoming' | 'unknown' | 'closed' | 'awarded';
  submissionDeadline: string | null;
  /** How the quote was obtained; absent on older reports, which required a readable page. */
  sourceAccess?: 'page' | 'search-result';
}
export interface TenderSearchReport {
  iataCode: string;
  summary: string;
  coverage: 'searched' | 'partial' | 'blocked';
  sourcesChecked: { title: string; url: string; outcome: 'read' | 'blocked' | 'no-notices' }[];
  notices: TenderNotice[];
  leads: { title: string; reason: string; sourceUrl: string; evidence?: TenderLeadEvidence }[];
  limitations: string[];
}
export interface TenderNoticeRecord {
  id: string;
  noticeKey: string;
  airport_id: string;
  airportName: string;
  iataCode: string;
  title: string;
  buyer: string;
  reference: string;
  stage: 'open' | 'upcoming';
  scope: 'terminal' | 'airport-wide';
  terminalIdsJson: string;
  verticalsJson: string;
  sourceUrl: string;
  publishedDate: string;
  submissionDeadline: string;
  contractStartDate: string;
  contractEndDate: string;
  relevanceScore: number | null;
  firstSeenAt: string;
  lastCheckedAt: string;
  lastRunId: string;
  detailJson: string;
  detailPart02: string;
  detailPart03: string;
}
export const tenderPursuitStatuses = ['new', 'reviewing', 'pursuing', 'bid-submitted', 'won', 'lost', 'not-pursuing'] as const;
export type TenderPursuitStatus = typeof tenderPursuitStatuses[number];
export const tenderPursuitLabels: Record<TenderPursuitStatus, string> = {
  new: 'New', reviewing: 'Reviewing', pursuing: 'Pursuing', 'bid-submitted': 'Bid submitted',
  won: 'Won', lost: 'Lost', 'not-pursuing': 'Not pursuing',
};
/** Human pursuit status for a saved notice, keyed by the stable notice key. */
export interface TenderTrackingRecord {
  id: string;
  noticeKey: string;
  status: TenderPursuitStatus;
  updatedAt: string;
  updatedBy: string;
}
export interface TenderNoteRecord {
  id: string;
  noticeKey: string;
  body: string;
  author: string;
  createdAt: string;
}
export const MAX_TENDER_NOTE_LENGTH = 4000;
/** Stored lead decisions. Confirmed or unconfirmed outcomes are derived from the linked verification run. */
export type TenderLeadStatus = 'dismissed' | 'verifying';
export interface TenderLeadRecord {
  id: string;
  leadKey: string;
  airport_id: string;
  iataCode: string;
  airportName: string;
  sourceRunId: string;
  title: string;
  sourceUrl: string;
  reason: string;
  status: TenderLeadStatus;
  verificationRunId: string;
  updatedAt: string;
  updatedBy: string;
}
export const tenderLeadFields = [
  'id', 'leadKey', 'airport_id', 'iataCode', 'airportName', 'sourceRunId', 'title', 'sourceUrl', 'reason',
  'status', 'verificationRunId', 'updatedAt', 'updatedBy',
] as const;
export const MAX_LEAD_VERIFICATION_SEARCHES = 8;
export type VerifyTenderLeadResult = { ok: true; runId: string } | TenderFailure;
/** Same lead across searches at one airport: airport id plus a 64-bit hash of the normalized source URL. */
export function tenderLeadKey(airportId: string, sourceUrl: string): string {
  const url = tenderUrl(sourceUrl);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < url.length; i++) {
    const code = url.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${airportId}:${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}`;
}
export type TenderFailure = { ok: false; message: string };
export type CreateTenderBatchResult = { ok: true; runIds: string[] } | TenderFailure;
export type CancelTenderSearchResult = { ok: true; runId: string } | TenderFailure;
export type AdvanceTenderSearchResult = { ok: true; runId: string; state: 'running' | 'finished' } | TenderFailure;
export const tenderRunFields = [
  'id', 'batchId', 'airport_id', 'activeKey', 'airportName', 'iataCode', 'verticalsJson',
  'terminalIdsJson', 'criteriaJson', 'requestedAt', 'completedAt', 'status', 'responseId',
  'step', 'agentVersion', ...reportPartFields, 'errorMessage',
] as const;
export const tenderNoticeFields = [
  'id', 'noticeKey', 'airport_id', 'airportName', 'iataCode', 'title', 'buyer', 'reference',
  'stage', 'scope', 'terminalIdsJson', 'verticalsJson', 'sourceUrl', 'publishedDate',
  'submissionDeadline', 'contractStartDate', 'contractEndDate', 'relevanceScore',
  'firstSeenAt', 'lastCheckedAt', 'lastRunId', 'detailJson', 'detailPart02', 'detailPart03',
] as const;
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class TenderReportError extends Error {}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TenderReportError('Expected an object in the tender report.');
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number, empty = false): string {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) {
    throw new TenderReportError('A tender field is missing or exceeds its saved length limit.');
  }
  return value.trim();
}
function choice<T extends string>(value: unknown, choices: readonly T[]): T {
  if (typeof value !== 'string' || !choices.includes(value as T)) throw new TenderReportError('Invalid tender classification.');
  return value as T;
}
function list<T>(value: unknown, max: number, parse: (item: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length > max) throw new TenderReportError('Invalid or oversized tender list.');
  return value.map(parse);
}
export function tenderUrl(value: unknown): string {
  const raw = text(value, 2000);
  let url: URL;
  try { url = new URL(raw); } catch { throw new TenderReportError('Invalid procurement source URL.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new TenderReportError('Procurement sources must be public HTTP(S) links without credentials.');
  }
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}
function date(value: unknown): string | null {
  if (value === null) return null;
  const result = text(value, 10);
  const parsed = new Date(`${result}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== result) {
    throw new TenderReportError('Invalid published procurement date.');
  }
  return result;
}
function ids(value: unknown, max = 100): string[] {
  return [...new Set(list(value, max, item => {
    const id = text(item, 36);
    if (!uuidPattern.test(id)) throw new TenderReportError('A tender references an invalid saved record.');
    return id;
  }))];
}
export function parseManualTenderNotice(value: unknown): ManualTenderNotice {
  const notice = object(value);
  if (notice.kind !== 'manual') throw new TenderReportError('Invalid manual tender record.');
  const scope = choice(notice.scope, ['terminal', 'airport-wide']);
  const terminalIds = ids(notice.terminalIds);
  if ((scope === 'terminal' && !terminalIds.length) || (scope === 'airport-wide' && terminalIds.length)) {
    throw new TenderReportError('Choose the correct airport or terminal scope.');
  }
  return {
    kind: 'manual', leadKey: text(notice.leadKey, 64), title: text(notice.title, 250),
    buyer: text(notice.buyer, 250), sourceUrl: tenderUrl(notice.sourceUrl),
    stage: choice(notice.stage, ['open', 'upcoming']), submissionDeadline: date(notice.submissionDeadline),
    scope, terminalIds, confirmedBy: text(notice.confirmedBy, 320),
  };
}
export function parseTenderBatch(raw: string): TenderBatchInput {
  if (typeof raw !== 'string' || raw.length > 10_000) throw new TenderReportError('The selected scope is too large.');
  let value: unknown;
  try { value = JSON.parse(raw) as unknown; } catch { throw new TenderReportError('The tender scope is not valid JSON.'); }
  const input = object(value);
  const batchId = ids([input.batchId], 1)[0]!;
  const airportIds = ids(input.airportIds, MAX_TENDER_AIRPORTS);
  const terminalIds = ids(input.terminalIds);
  const verticals = [...new Set(list(input.verticals, 4, item => choice(item, knowledgeVerticals.map(v => v.id))))];
  if (!airportIds.length || !verticals.length) throw new TenderReportError('Select one to five airports and at least one vertical.');
  return { batchId, airportIds, terminalIds, verticals };
}
export function relevanceScore(notice: Pick<TenderNotice, 'score'>): number {
  return notice.score.service + notice.score.scope + notice.score.evidence + notice.score.timing;
}
export function parseTenderReport(raw: string, expected: {
  iataCode: string; terminalIds: readonly string[]; verticals: readonly KnowledgeVertical[];
  knowledgeIds: readonly string[]; asOf: string;
}, options: { dropExpiredNotices?: boolean } = {}): TenderSearchReport {
  let expiredNotices = 0;
  if (raw.length > 60_000) throw new TenderReportError('The tender report is too large to save.');
  let parsed: unknown;
  try { parsed = JSON.parse(raw) as unknown; } catch { throw new TenderReportError('The agent did not return valid final JSON.'); }
  const value = object(parsed);
  if (value.iataCode !== expected.iataCode) throw new TenderReportError('The tender report belongs to another airport.');
  const rawNotices = Array.isArray(value.notices) && options.dropExpiredNotices
    ? value.notices.filter(item => {
      const deadline = item && typeof item === 'object' ? (item as Record<string, unknown>).submissionDeadline : null;
      const expired = typeof deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadline < expected.asOf.slice(0, 10);
      if (expired) expiredNotices++;
      return !expired;
    })
    : value.notices;
  const notices = list(rawNotices, 8, item => {
    const n = object(item);
    const score = object(n.score);
    const component = (key: string, max: number): number => {
      const number = score[key];
      if (typeof number !== 'number' || !Number.isInteger(number) || number < 0 || number > max) {
        throw new TenderReportError('The tender relevance breakdown is invalid.');
      }
      return number;
    };
    const terminalIds = ids(n.terminalIds);
    const scope = choice(n.scope, ['terminal', 'airport-wide']);
    if ((scope === 'terminal' && !terminalIds.length) || (scope === 'airport-wide' && terminalIds.length) ||
        terminalIds.some(id => !expected.terminalIds.includes(id))) {
      throw new TenderReportError('Terminal scope is not supported by the selected airport database records.');
    }
    const verticals = [...new Set(list(n.verticals, 4, v => choice(v, expected.verticals)))];
    const matchedKnowledgeIds = ids(n.matchedKnowledgeIds);
    if (!verticals.length || !matchedKnowledgeIds.length || matchedKnowledgeIds.some(id => !expected.knowledgeIds.includes(id))) {
      throw new TenderReportError('Tender fit must cite approved Company Knowledge supplied to this run.');
    }
    const submissionDeadline = date(n.submissionDeadline);
    const publishedDate = date(n.publishedDate);
    const contractStartDate = date(n.contractStartDate);
    const contractEndDate = date(n.contractEndDate);
    if (submissionDeadline && submissionDeadline < expected.asOf.slice(0, 10)) throw new TenderReportError('A closed tender was returned as open or upcoming.');
    if (publishedDate && publishedDate > expected.asOf.slice(0, 10)) throw new TenderReportError('The notice publication date is in the future.');
    if (contractStartDate && contractEndDate && contractEndDate < contractStartDate) throw new TenderReportError('The contract date range is reversed.');
    const notice: TenderNotice = {
      title: text(n.title, 250), buyer: text(n.buyer, 250), reference: text(n.reference, 160, true),
      summary: text(n.summary, 1200), stage: choice(n.stage, ['open', 'upcoming']), scope, terminalIds, verticals,
      sourceUrl: tenderUrl(n.sourceUrl), sourceTitle: text(n.sourceTitle, 250), sourceQuote: text(n.sourceQuote, 800),
      publishedDate, submissionDeadline, deadlineText: text(n.deadlineText, 200, true), contractStartDate, contractEndDate,
      score: { service: component('service', 50), scope: component('scope', 20), evidence: component('evidence', 20), timing: component('timing', 10) },
      relevanceReason: text(n.relevanceReason, 1200), matchedKnowledgeIds,
      exclusionConcerns: text(n.exclusionConcerns, 800, true), eligibilityUnknowns: text(n.eligibilityUnknowns, 800),
    };
    if (JSON.stringify(notice).length > 12_000) throw new TenderReportError('A tender detail exceeds its saved length limit.');
    return notice;
  });
  const report: TenderSearchReport = {
    iataCode: expected.iataCode, summary: text(value.summary, 1500),
    coverage: choice(value.coverage, ['searched', 'partial', 'blocked']),
    sourcesChecked: list(value.sourcesChecked, 30, item => {
      const source = object(item);
      return { title: text(source.title, 250), url: tenderUrl(source.url), outcome: choice(source.outcome, ['read', 'blocked', 'no-notices']) };
    }),
    notices,
    leads: list(value.leads, 8, item => {
      const lead = object(item);
      const evidence = lead.evidence === undefined ? undefined : object(lead.evidence);
      return {
        title: text(lead.title, 250), reason: text(lead.reason, 1000), sourceUrl: tenderUrl(lead.sourceUrl),
        ...(evidence ? { evidence: {
          buyer: text(evidence.buyer, 250), procurementScope: text(evidence.procurementScope, 800),
          sourceQuote: text(evidence.sourceQuote, 800),
          status: choice(evidence.status, ['open', 'upcoming', 'unknown', 'closed', 'awarded']),
          submissionDeadline: date(evidence.submissionDeadline),
          ...(evidence.sourceAccess === undefined ? {} : { sourceAccess: choice(evidence.sourceAccess, ['page', 'search-result'] as const) }),
        } } : {}),
      };
    }),
    limitations: list(value.limitations, 10, item => text(item, 1000)),
  };
  if (expiredNotices) {
    report.limitations = [...report.limitations.slice(0, 9),
      `${expiredNotices} returned ${expiredNotices === 1 ? 'notice had' : 'notices had'} a submission deadline already passed and ${expiredNotices === 1 ? 'was' : 'were'} excluded.`];
  }
  if ((report.coverage !== 'searched' && !report.limitations.length) ||
      (report.coverage === 'blocked' && notices.length) ||
      (report.coverage === 'searched' && !report.sourcesChecked.some(source => source.outcome !== 'blocked')) ||
      notices.some(notice => !report.sourcesChecked.some(source => source.url === notice.sourceUrl && source.outcome === 'read'))) {
    throw new TenderReportError('The report must disclose coverage gaps and readable notice sources.');
  }
  return report;
}

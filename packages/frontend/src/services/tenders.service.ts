import {
  decodeResearchReport, MAX_TENDER_NOTE_LENGTH, parseManualTenderNotice, parseTenderBatch, parseTenderReport, tenderLeadFields, tenderNoticeFields, tenderPursuitStatuses, tenderRunFields,
  type ManualTenderNotice, type TenderBatchInput, type TenderLeadRecord, type TenderLeadStatus, type TenderNotice, type TenderNoticeRecord, type TenderNoteRecord, type TenderPursuitStatus,
  type TenderSearchReport, type TenderSearchRunRecord, type TenderTrackingRecord,
} from '@rayfin-app/shared';
import { getRayfinClient } from '@/lib/rayfin-client';
import type { AirportActivity } from '@/lib/airport-database';
import type { LeadCandidate } from '@/lib/tender-leads';

export interface SavedTenderRun extends TenderSearchRunRecord { report: TenderSearchReport | null }
export interface SavedTenderNotice extends TenderNoticeRecord { detail: TenderNotice | ManualTenderNotice }
interface Paged<T> {
  first(size: number): {
    executePaginated(): Promise<{ items: T[]; hasNextPage: boolean; endCursor?: string | null }>;
    after(cursor: string): { executePaginated(): Promise<{ items: T[]; hasNextPage: boolean; endCursor?: string | null }> };
  };
}
async function readAll<T>(query: Paged<T>): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | undefined;
  do {
    const q = query.first(100);
    const page = await (cursor ? q.after(cursor) : q).executePaginated();
    rows.push(...page.items);
    if (page.hasNextPage && !page.endCursor) throw new Error('Tender history returned no next-page cursor.');
    cursor = page.hasNextPage ? page.endCursor ?? undefined : undefined;
  } while (cursor);
  return rows;
}
function expected(run: TenderSearchRunRecord) {
  const input = parseTenderBatch(JSON.stringify({
    batchId: run.batchId, airportIds: [run.airport_id], terminalIds: JSON.parse(run.terminalIdsJson) as unknown,
    verticals: JSON.parse(run.verticalsJson) as unknown,
  }));
  const revisions: unknown = JSON.parse(run.criteriaJson);
  if (!Array.isArray(revisions) || revisions.some(value => !value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string')) {
    throw new Error('Saved tender criteria revisions are unreadable.');
  }
  return { iataCode: run.iataCode, terminalIds: input.terminalIds, verticals: input.verticals,
    knowledgeIds: revisions.map((value: { id: string }) => value.id), asOf: new Date(run.requestedAt).toISOString() };
}
export async function loadTenderWorkspace(airportId?: string): Promise<{ runs: SavedTenderRun[]; notices: SavedTenderNotice[] }> {
  const client = await getRayfinClient();
  const runQuery = client.data.TenderSearchRun.select([...tenderRunFields]).orderBy({ requestedAt: 'desc' });
  const noticeQuery = client.data.TenderNotice.select([...tenderNoticeFields]).orderBy({ lastCheckedAt: 'desc' });
  const [records, notices] = await Promise.all([
    readAll(airportId ? runQuery.where({ airport_id: { eq: airportId } }) : runQuery),
    readAll(airportId ? noticeQuery.where({ airport_id: { eq: airportId } }) : noticeQuery),
  ]);
  const runs = records.map(run => ({
    ...run, requestedAt: new Date(run.requestedAt).toISOString(),
    report: run.reportJson ? parseTenderReport(decodeResearchReport(run), expected(run)) : null,
  }));
  return {
    runs,
    notices: notices.map(row => {
      const run = runs.find(item => item.id === row.lastRunId);
      if (!run) throw new Error('A saved tender is missing its assessment run. Refresh or ask an administrator to inspect its history.');
      const value: unknown = JSON.parse(row.detailJson + row.detailPart02 + row.detailPart03);
      if (value && typeof value === 'object' && 'kind' in value && value.kind === 'manual') {
        const detail = parseManualTenderNotice(value);
        return { ...row, firstSeenAt: new Date(row.firstSeenAt).toISOString(), lastCheckedAt: new Date(row.lastCheckedAt).toISOString(), detail };
      }
      const report = parseTenderReport(JSON.stringify({
        iataCode: row.iataCode, summary: 'Saved procurement assessment.', coverage: 'searched',
        sourcesChecked: [{ title: row.title, url: row.sourceUrl, outcome: 'read' }],
        notices: [value], leads: [], limitations: [],
      }), expected(run));
      return { ...row, firstSeenAt: new Date(row.firstSeenAt).toISOString(), lastCheckedAt: new Date(row.lastCheckedAt).toISOString(), detail: report.notices[0]! };
    }),
  };
}
export async function createTenderBatch(input: TenderBatchInput): Promise<string[]> {
  const result = await (await getRayfinClient()).functions.createTenderBatch.invoke({ requestJson: JSON.stringify(input) });
  if (!result.ok) throw new Error(result.message);
  return result.runIds;
}
export async function advanceTenderSearch(runId: string): Promise<void> {
  const result = await (await getRayfinClient()).functions.advanceTenderSearch.invoke({ runId });
  if (!result.ok) throw new Error(result.message);
}
export async function cancelTenderSearch(runId: string): Promise<void> {
  const result = await (await getRayfinClient()).functions.cancelTenderSearch.invoke({ runId });
  if (!result.ok) throw new Error(result.message);
}

type LeadSnapshot = Pick<LeadCandidate, 'key' | 'airportId' | 'iataCode' | 'airportName' | 'runId' | 'title' | 'reason' | 'sourceUrl'>;
const leadRow = (row: Dated<TenderLeadRecord, 'updatedAt'>): TenderLeadRecord => ({ ...row, updatedAt: new Date(row.updatedAt).toISOString() });
export async function loadTenderLeads(): Promise<Map<string, TenderLeadRecord>> {
  const client = await getRayfinClient();
  const rows = await readAll(client.data.TenderLead.select([...tenderLeadFields]).orderBy({ leadKey: 'asc' }));
  return new Map(rows.map(row => [row.leadKey, leadRow(row)]));
}
async function saveLeadDecision(lead: LeadSnapshot, status: TenderLeadStatus, updatedBy: string): Promise<TenderLeadRecord> {
  const table = (await getRayfinClient()).data.TenderLead;
  const fields = {
    airport_id: lead.airportId, iataCode: lead.iataCode, airportName: lead.airportName.slice(0, 200), sourceRunId: lead.runId,
    title: lead.title.slice(0, 250), sourceUrl: lead.sourceUrl, reason: lead.reason.slice(0, 1000), status,
    updatedAt: new Date().toISOString(), updatedBy: updatedBy.slice(0, 320),
  };
  const existing = await table.select([...tenderLeadFields]).where({ leadKey: { eq: lead.key } }).findFirst();
  if (existing) return leadRow({ ...existing, ...(await table.update({ id: existing.id }, fields)), ...fields });
  return leadRow(await table.create({ id: crypto.randomUUID(), leadKey: lead.key, verificationRunId: '', ...fields }));
}
export function dismissTenderLead(lead: LeadSnapshot, user: string): Promise<TenderLeadRecord> {
  return saveLeadDecision(lead, 'dismissed', user);
}
/** Restoring removes the decision, so the lead returns to the verification queue. */
export async function restoreTenderLead(decision: TenderLeadRecord): Promise<void> {
  await (await getRayfinClient()).data.TenderLead.delete({ id: decision.id });
}
export async function confirmTenderLead(lead: LeadSnapshot, input: ManualTenderNotice): Promise<void> {
  const detail = parseManualTenderNotice(input);
  if (detail.leadKey !== lead.key) throw new Error('This confirmation belongs to another lead.');
  if (detail.submissionDeadline && detail.submissionDeadline < new Date().toISOString().slice(0, 10)) {
    throw new Error('The submission deadline has passed; this cannot be saved as an open or upcoming tender.');
  }
  const table = (await getRayfinClient()).data.TenderNotice;
  const existing = await table.select(['id']).where({ airport_id: { eq: lead.airportId }, sourceUrl: { eq: detail.sourceUrl } }).findFirst();
  if (existing) throw new Error('This notice is already in the procurement register.');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${lead.airportId}|${detail.sourceUrl}`));
  const noticeKey = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  const now = new Date().toISOString();
  const json = JSON.stringify(detail);
  await table.create({
    id: crypto.randomUUID(), noticeKey, airport_id: lead.airportId, airportName: lead.airportName,
    iataCode: lead.iataCode, title: detail.title, buyer: detail.buyer, reference: '', stage: detail.stage,
    scope: detail.scope, terminalIdsJson: JSON.stringify(detail.terminalIds), verticalsJson: '[]',
    sourceUrl: detail.sourceUrl, publishedDate: '', submissionDeadline: detail.submissionDeadline ?? '',
    contractStartDate: '', contractEndDate: '', relevanceScore: null, firstSeenAt: now, lastCheckedAt: now,
    lastRunId: lead.runId, detailJson: json.slice(0, 4000), detailPart02: json.slice(4000, 8000), detailPart03: json.slice(8000, 12000),
  });
}

const trackingFields = ['id', 'noticeKey', 'status', 'updatedAt', 'updatedBy'] as const;
const noteFields = ['id', 'noticeKey', 'body', 'author', 'createdAt'] as const;
type Dated<T, K extends keyof T> = Omit<T, K> & { [P in K]: string | Date };
const trackingRow = (row: Dated<TenderTrackingRecord, 'updatedAt'>): TenderTrackingRecord =>
  ({ ...row, updatedAt: new Date(row.updatedAt).toISOString() });
const noteRow = (row: Dated<TenderNoteRecord, 'createdAt'>): TenderNoteRecord =>
  ({ ...row, createdAt: new Date(row.createdAt).toISOString() });

/** Human pursuit status per notice key. Notices without a row are treated as New. */
export async function loadTenderTracking(): Promise<Map<string, TenderTrackingRecord>> {
  const client = await getRayfinClient();
  const rows = await readAll(client.data.TenderTracking.select([...trackingFields]).orderBy({ noticeKey: 'asc' }));
  return new Map(rows.map(row => [row.noticeKey, trackingRow(row)]));
}
export async function setTenderStatus(noticeKey: string, status: TenderPursuitStatus, updatedBy: string): Promise<TenderTrackingRecord> {
  if (!tenderPursuitStatuses.includes(status)) throw new Error('Choose a valid tender status.');
  const table = (await getRayfinClient()).data.TenderTracking;
  const patch = { status, updatedAt: new Date().toISOString(), updatedBy: updatedBy.slice(0, 320) };
  const existing = await table.select(['id']).where({ noticeKey: { eq: noticeKey } }).findFirst();
  if (existing) return trackingRow({ ...(await table.update({ id: existing.id }, patch)), id: existing.id, noticeKey, ...patch });
  return trackingRow(await table.create({ id: crypto.randomUUID(), noticeKey, ...patch }));
}
export async function loadTenderNotes(noticeKey: string): Promise<TenderNoteRecord[]> {
  const client = await getRayfinClient();
  const rows = await readAll(client.data.TenderNote.select([...noteFields]).where({ noticeKey: { eq: noticeKey } }).orderBy({ createdAt: 'desc' }));
  return rows.map(noteRow);
}
export async function addTenderNote(noticeKey: string, body: string, author: string): Promise<TenderNoteRecord> {
  const text = body.trim();
  if (!text) throw new Error('Write a note before saving.');
  if (text.length > MAX_TENDER_NOTE_LENGTH) throw new Error(`Notes are limited to ${MAX_TENDER_NOTE_LENGTH} characters.`);
  const row = { id: crypto.randomUUID(), noticeKey, body: text, author: author.slice(0, 320), createdAt: new Date().toISOString() };
  return noteRow(await (await getRayfinClient()).data.TenderNote.create(row));
}
export async function deleteTenderNote(id: string): Promise<void> {
  await (await getRayfinClient()).data.TenderNote.delete({ id });
}

/** Why a saved search cannot be deleted, or null when it can. */
export function runDeleteBlocker(run: Pick<TenderSearchRunRecord, 'id' | 'status' | 'errorMessage'>, notices: readonly TenderNoticeRecord[]): string | null {
  if (run.status === 'cancelled' && run.errorMessage) return 'Retry cancellation before deleting this search.';
  if (run.status === 'queued' || run.status === 'running') return 'Searches still in progress cannot be deleted.';
  const kept = notices.filter(notice => notice.lastRunId === run.id).length;
  return kept ? `Holds the latest assessment for ${kept} saved tender${kept === 1 ? '' : 's'}.` : null;
}
export async function deleteTenderRun(run: TenderSearchRunRecord): Promise<void> {
  const client = await getRayfinClient();
  const [current, referenced] = await Promise.all([
    client.data.TenderSearchRun.select(['id', 'status', 'errorMessage']).where({ id: { eq: run.id } }).findFirst(),
    client.data.TenderNotice.select(['id']).where({ lastRunId: { eq: run.id } }).findFirst(),
  ]);
  if (!current) return;
  if (current.status === 'cancelled' && current.errorMessage) throw new Error('Retry cancellation before deleting this search.');
  if (current.status === 'queued' || current.status === 'running') throw new Error('This search is still in progress and cannot be deleted.');
  if (referenced) throw new Error('This search holds the latest assessment for a saved tender and cannot be deleted.');
  const steps = await readAll(client.data.TenderSearchStep.select(['id']).where({ operationKey: { startsWith: `${run.id}:` } }).orderBy({ id: 'asc' }));
  for (const step of steps) await client.data.TenderSearchStep.delete({ id: step.id });
  await client.data.TenderSearchRun.delete({ id: run.id });
}

/** Latest finished terminal research and newest saved tender per airport, from lightweight columns only. */
export async function loadAirportActivity(terminalAirports: ReadonlyMap<string, string>): Promise<Map<string, AirportActivity>> {
  const client = await getRayfinClient();
  const [research, notices] = await Promise.all([
    readAll(client.data.TerminalResearchRun.select(['id', 'terminal_id', 'completedAt', 'status'])
      .where({ status: { in: ['completed', 'partial'] } }).orderBy({ id: 'asc' })),
    readAll(client.data.TenderNotice.select(['id', 'airport_id', 'firstSeenAt', 'submissionDeadline']).orderBy({ id: 'asc' })),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const activity = new Map<string, AirportActivity>();
  const entry = (id: string) => activity.get(id) ?? activity.set(id, { researchAt: null, tenderAt: null, openTenders: 0 }).get(id)!;
  for (const run of research) {
    const airportId = terminalAirports.get(run.terminal_id);
    if (!airportId || !run.completedAt) continue;
    const item = entry(airportId);
    if (!item.researchAt || run.completedAt > item.researchAt) item.researchAt = new Date(run.completedAt).toISOString();
  }
  for (const notice of notices) {
    const item = entry(notice.airport_id);
    const seen = new Date(notice.firstSeenAt).toISOString();
    if (!item.tenderAt || seen > item.tenderAt) item.tenderAt = seen;
    if (!notice.submissionDeadline || notice.submissionDeadline >= today) item.openTenders++;
  }
  return activity;
}

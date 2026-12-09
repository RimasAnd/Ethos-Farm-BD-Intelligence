import { isManualTender, tenderLeadKey, type TenderLeadRecord } from '@rayfin-app/shared';
import type { SavedTenderNotice, SavedTenderRun } from '@/services/tenders.service';

export interface LeadCandidate {
  key: string;
  airportId: string;
  iataCode: string;
  airportName: string;
  runId: string;
  title: string;
  reason: string;
  sourceUrl: string;
  foundAt: string;
}
export type LeadState =
  | { kind: 'pending' }
  | { kind: 'verifying'; runId: string }
  | { kind: 'failed'; message: string }
  | { kind: 'unconfirmed'; reason: string }
  | { kind: 'confirmed'; notices: SavedTenderNotice[] }
  | { kind: 'dismissed' };
export interface LeadItem extends LeadCandidate { decision?: TenderLeadRecord; state: LeadState }
export type LeadView = 'open' | 'confirmed' | 'dismissed';

function state(lead: LeadCandidate, decision: TenderLeadRecord | undefined, runs: readonly SavedTenderRun[], notices: readonly SavedTenderNotice[]): LeadState {
  const manual = notices.filter(notice => notice.detail && isManualTender(notice.detail) && notice.detail.leadKey === lead.key);
  if (manual.length) return { kind: 'confirmed', notices: manual };
  if (!decision) return { kind: 'pending' };
  if (decision.status === 'dismissed') return { kind: 'dismissed' };
  const run = runs.find(item => item.id === decision.verificationRunId);
  if (!run) return { kind: 'pending' };
  if (run.status === 'cancelled') return { kind: 'failed', message: run.errorMessage || 'The verification run was cancelled.' };
  if (run.status === 'queued' || run.status === 'running') return { kind: 'verifying', runId: run.id };
  if (run.status === 'failed' || !run.report) return { kind: 'failed', message: run.errorMessage || 'The verification run saved no report.' };
  const urls = new Set(run.report.notices.map(notice => notice.sourceUrl));
  if (run.report.notices.length) {
    return { kind: 'confirmed', notices: notices.filter(notice => notice.lastRunId === run.id || (notice.airport_id === lead.airportId && urls.has(notice.sourceUrl))) };
  }
  const update = run.report.leads.find(item => tenderLeadKey(run.airport_id, item.sourceUrl) === lead.key);
  return { kind: 'unconfirmed', reason: update?.reason ?? run.report.summary };
}
/** Unique leads across saved searches (newest wording wins), merged with stored decisions. */
export function collectLeads(runs: readonly SavedTenderRun[], notices: readonly SavedTenderNotice[], decisions: ReadonlyMap<string, TenderLeadRecord>): LeadItem[] {
  const candidates = new Map<string, LeadCandidate>();
  for (const run of [...runs].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))) {
    for (const lead of run.report?.leads ?? []) {
      const key = tenderLeadKey(run.airport_id, lead.sourceUrl);
      if (!candidates.has(key)) {
        candidates.set(key, { key, airportId: run.airport_id, iataCode: run.iataCode, airportName: run.airportName, runId: run.id,
          title: lead.title, reason: lead.reason, sourceUrl: lead.sourceUrl, foundAt: run.requestedAt });
      }
    }
  }
  for (const decision of decisions.values()) {
    if (!candidates.has(decision.leadKey)) {
      candidates.set(decision.leadKey, { key: decision.leadKey, airportId: decision.airport_id, iataCode: decision.iataCode,
        airportName: decision.airportName, runId: decision.sourceRunId, title: decision.title, reason: decision.reason,
        sourceUrl: decision.sourceUrl, foundAt: decision.updatedAt });
    }
  }
  const items: LeadItem[] = [];
  for (const lead of candidates.values()) {
    const decision = decisions.get(lead.key);
    const current = state(lead, decision, runs, notices);
    if (!decision && current.kind !== 'confirmed' && notices.some(notice => notice.airport_id === lead.airportId && notice.sourceUrl === lead.sourceUrl)) continue;
    items.push({ ...lead, decision, state: current });
  }
  return items.sort((a, b) => b.foundAt.localeCompare(a.foundAt));
}
export function leadView(item: LeadItem): LeadView {
  return item.state.kind === 'dismissed' ? 'dismissed' : item.state.kind === 'confirmed' ? 'confirmed' : 'open';
}

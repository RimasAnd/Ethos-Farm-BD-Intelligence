import type { TenderSearchRunRecord } from '@rayfin-app/shared';

type ActivityRun = Pick<TenderSearchRunRecord, 'status' | 'step' | 'reportJson' | 'errorMessage' | 'airportName' | 'iataCode'> & {
  report: { notices: readonly unknown[]; leads: readonly unknown[] } | null;
};
export interface RunActivity { state: 'waiting' | 'working' | 'done' | 'stopped'; text: string }

/** Plain-language description of what the tender agent is doing for one airport, derived from saved run state. */
export function describeRunActivity(run: ActivityRun, checking: boolean): RunActivity {
  const found = run.report ? `${run.report.notices.length} tender${run.report.notices.length === 1 ? '' : 's'} saved${run.report.leads.length ? `, ${run.report.leads.length} to verify` : ''}` : '';
  switch (run.status) {
    case 'cancelled':
      return { state: 'stopped', text: run.errorMessage ? `Cancellation needs attention — ${run.errorMessage}` : 'Cancelled — no further searches will run; saved results retained' };
    case 'queued':
      return { state: 'waiting', text: checking ? 'Waiting for its turn' : 'Waiting — resume checks to start' };
    case 'running':
      if (!checking) return { state: 'waiting', text: 'Paused here — the agent may still be finishing its current step' };
      if (!run.step) return { state: 'working', text: 'Searching airport, buyer and procurement websites for current notices' };
      return run.reportJson
        ? { state: 'working', text: 'Cross-checking official UK Find a Tender records and dates' }
        : { state: 'working', text: 'Checking evidence and scoring fit against Company Knowledge' };
    case 'completed':
      return { state: 'done', text: `Finished — ${found || 'no tenders found'}` };
    case 'partial':
      return { state: 'done', text: `Finished with gaps — ${found || 'no tenders found'}` };
    case 'failed':
      return { state: 'stopped', text: `Stopped — ${run.errorMessage || 'no valid report was saved'}` };
  }
}

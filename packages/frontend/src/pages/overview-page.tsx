import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { tenderPursuitLabels, tenderPursuitStatuses, type TenderPursuitStatus, type TenderTrackingRecord } from '@rayfin-app/shared';
import { useAppNavigation } from '@/lib/navigation';
import { researchDate } from '@/lib/terminal-research';
import { errorText } from '@/services/airport-database.service';
import { loadTenderTracking, loadTenderWorkspace, type SavedTenderNotice, type SavedTenderRun } from '@/services/tenders.service';
import { daysUntil, tenderButton } from '@/lib/tender-format';
import { TenderResults } from '@/components/tender-results';

const control = 'rounded-md border border-border bg-background px-300 py-200 text-200 text-foreground focus-visible:outline-2 focus-visible:outline-primary';
type Data = { runs: SavedTenderRun[]; notices: SavedTenderNotice[]; tracking: Map<string, TenderTrackingRecord> };
const closed: TenderPursuitStatus[] = ['won', 'lost', 'not-pursuing'];

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <div className="grid gap-100 rounded-lg border border-border bg-card p-400">
    <span className="text-200 text-muted-foreground">{label}</span>
    <strong className="font-numeric text-600 font-semibold leading-600">{value}</strong>
    {hint && <span className="text-200 text-muted-foreground">{hint}</span>}
  </div>;
}
export function OverviewPage({ onSearch }: { onSearch(): void }) {
  const { openTender } = useAppNavigation();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | TenderPursuitStatus>('active');
  const [sort, setSort] = useState<'deadline' | 'fit'>('deadline');
  const [includePast, setIncludePast] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadTenderWorkspace(), loadTenderTracking()]).then(([workspace, tracking]) => {
      if (active) { setData({ ...workspace, tracking }); setError(''); }
    }, (reason: unknown) => { if (active) setError(errorText(reason)); });
    return () => { active = false; };
  }, [attempt]);

  const statusOf = (row: SavedTenderNotice) => data?.tracking.get(row.noticeKey)?.status ?? 'new';
  const today = new Date().toISOString().slice(0, 10);
  const available = useMemo(() => data?.notices.filter(row => !row.submissionDeadline || row.submissionDeadline >= today) ?? [], [data, today]);
  const rows = useMemo(() => {
    if (!data) return [];
    const base = includePast ? data.notices : available;
    return base.filter(row => {
      const s = data.tracking.get(row.noticeKey)?.status ?? 'new';
      return statusFilter === 'all' || (statusFilter === 'active' ? !closed.includes(s) : s === statusFilter);
    }).sort((a, b) => sort === 'fit'
      ? (b.relevanceScore ?? -1) - (a.relevanceScore ?? -1)
      : (a.submissionDeadline || '9999').localeCompare(b.submissionDeadline || '9999') || (b.relevanceScore ?? -1) - (a.relevanceScore ?? -1));
  }, [data, available, includePast, statusFilter, sort]);

  if (error) return <div role="alert" className="grid justify-items-start gap-300"><p>{error}</p>
    <button className={tenderButton} onClick={() => { setError(''); setAttempt(n => n + 1); }} type="button">Retry overview</button></div>;
  if (!data) return <p role="status">Loading overview…</p>;

  const closingSoon = available.filter(row => row.submissionDeadline && daysUntil(row.submissionDeadline) <= 30).length;
  const highFit = available.filter(row => row.relevanceScore !== null && row.relevanceScore >= 70).length;
  const pursuing = data.notices.filter(row => ['pursuing', 'bid-submitted'].includes(statusOf(row))).length;
  const lastRun = data.runs.find(run => run.status !== 'queued');
  const counts = new Map(tenderPursuitStatuses.map(s => [s, data.notices.filter(row => statusOf(row) === s).length]));

  return <section className="grid gap-500 text-300">
    <header className="flex flex-wrap items-center justify-between gap-300">
      <h1 className="font-heading text-600 font-semibold">Overview</h1>
      <div className="flex flex-wrap gap-200">
        <button className={tenderButton} onClick={() => { setData(null); setAttempt(n => n + 1); }} type="button"><RefreshCw aria-hidden="true" className="icon-size-200" />Refresh</button>
        <button className={`${tenderButton} bg-primary text-primary-foreground`} onClick={onSearch} type="button"><Search aria-hidden="true" className="icon-size-200" />New tender search</button>
      </div>
    </header>
    <div className="grid gap-300 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Available tenders" value={available.length} hint={`${data.notices.length} saved in total`} />
      <Stat label="Closing within 30 days" value={closingSoon} />
      <Stat label="High fit (70%+)" value={highFit} hint="Open or upcoming" />
      <Stat label="Pursuing or bid submitted" value={pursuing} hint={lastRun ? `Last search ${researchDate(lastRun.requestedAt)}` : 'No searches yet'} />
    </div>
    <section aria-labelledby="overview-tenders" className="grid gap-300">
      <div className="flex flex-wrap items-end justify-between gap-300">
        <h2 id="overview-tenders" className="font-heading text-400 font-semibold">Tenders <span className="text-muted-foreground">({rows.length})</span></h2>
        <div className="flex flex-wrap items-end gap-300">
          <label className="grid gap-100 text-200">Status<select className={control} value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}>
            <option value="active">Open pipeline (excl. won, lost, not pursuing)</option><option value="all">All statuses</option>
            {tenderPursuitStatuses.map(s => <option key={s} value={s}>{tenderPursuitLabels[s]} ({counts.get(s)})</option>)}</select></label>
          <label className="grid gap-100 text-200">Sort<select className={control} value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
            <option value="deadline">Closing soonest</option><option value="fit">Best fit</option></select></label>
          <label className="flex items-center gap-200 py-200 text-200"><input checked={includePast} onChange={e => setIncludePast(e.target.checked)} type="checkbox" />Include past deadline</label>
        </div>
      </div>
      <div className="flex flex-wrap gap-200 text-200" aria-label="Tenders by status">
        {tenderPursuitStatuses.map(s => <button aria-pressed={statusFilter === s} className={`rounded-md border px-200 py-100 focus-visible:outline-2 focus-visible:outline-primary ${statusFilter === s ? 'border-primary bg-primary/10' : 'border-border'}`}
          key={s} onClick={() => setStatusFilter(statusFilter === s ? 'active' : s)} type="button">{tenderPursuitLabels[s]} <strong className="font-numeric">{counts.get(s)}</strong></button>)}
      </div>
      {data.notices.length
        ? <TenderResults key={`${statusFilter}-${sort}-${includePast}`} notices={rows} tracking={data.tracking} onOpen={row => openTender(row.id)} />
        : <div className="grid justify-items-start gap-200 rounded-lg border border-border p-400"><p>No tenders saved yet.</p>
          <button className={tenderButton} onClick={onSearch} type="button">Run a tender search</button></div>}
    </section>
  </section>;
}

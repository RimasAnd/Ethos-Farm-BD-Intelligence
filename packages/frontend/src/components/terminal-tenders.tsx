import { useEffect, useState } from 'react';
import type { TenderTrackingRecord } from '@rayfin-app/shared';
import { loadTenderTracking, loadTenderWorkspace, type SavedTenderNotice } from '@/services/tenders.service';
import { errorText } from '@/services/airport-database.service';
import { useAppNavigation } from '@/lib/navigation';
import { tenderButton } from '@/lib/tender-format';
import { TenderResults } from './tender-results';

export function TerminalTenders({ airportId, terminalId }: { airportId: string; terminalId: string }) {
  const { openTender } = useAppNavigation();
  const [notices, setNotices] = useState<SavedTenderNotice[]>([]);
  const [tracking, setTracking] = useState<Map<string, TenderTrackingRecord>>(new Map());
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([loadTenderWorkspace(airportId), loadTenderTracking()]).then(([result, statuses]) => {
      if (!active) return;
      setNotices(result.notices.filter(row => row.scope === 'airport-wide' || row.detail.terminalIds.includes(terminalId))
        .sort((a, b) => (b.relevanceScore ?? -1) - (a.relevanceScore ?? -1)));
      setTracking(statuses);
      setStatus('ready');
    }, (reason: unknown) => { if (active) { setError(errorText(reason)); setStatus('error'); } });
    return () => { active = false; };
  }, [airportId, terminalId, attempt]);
  return <section aria-label="Terminal procurement" className="grid gap-300 border-t border-border pt-500">
    <div className="flex flex-wrap items-center justify-between gap-200"><h2 className="font-heading text-500 font-semibold">Tenders & upcoming procurement</h2>
      <button className={tenderButton} disabled={status === 'loading'} onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }} type="button">Refresh tenders</button></div>
    <p className="text-200 text-muted-foreground">Airport-wide notices are shown for context and may not apply to this terminal specifically.</p>
    {status === 'loading' && <p role="status">Loading saved procurement…</p>}
    {status === 'error' && <p role="alert">{error}</p>}
    {status === 'ready' && <TenderResults notices={notices} tracking={tracking} onOpen={row => openTender(row.id)} pageSize={5} />}
  </section>;
}

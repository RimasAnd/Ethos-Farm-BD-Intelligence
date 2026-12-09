import { useEffect, useMemo, useRef, useState } from 'react';
import {
  airportRegions, airportRegionLabels, isManualTender, passengerSizeBands, passengerSizeLabels, knowledgeVerticals,
  MAX_TENDER_AIRPORTS, MAX_TENDER_SEARCHES, type KnowledgeVertical, type ManualTenderNotice, type TenderLeadRecord, type TenderTrackingRecord,
} from '@rayfin-app/shared';
import { ChevronDown, Pause, Play, RefreshCw, Search, Square, Trash2 } from 'lucide-react';
import { emptyFilters, filterAirports, terminalDisplayName, type AirportFilters } from '@/lib/airport-database';
import { useAppNavigation } from '@/lib/navigation';
import { describeRunActivity } from '@/lib/tender-activity';
import { researchDate } from '@/lib/terminal-research';
import { errorText, loadAirportDatabase, type DatabaseAirport } from '@/services/airport-database.service';
import {
  advanceTenderSearch, cancelTenderSearch, confirmTenderLead, createTenderBatch, deleteTenderRun, dismissTenderLead, loadTenderLeads, loadTenderTracking, loadTenderWorkspace,
  restoreTenderLead, runDeleteBlocker, type SavedTenderRun, type SavedTenderNotice,
} from '@/services/tenders.service';
import { tenderButton } from '@/lib/tender-format';
import { TenderResults } from '@/components/tender-results';
import { TenderLeads } from '@/components/tender-leads';
import { collectLeads, leadView, type LeadItem } from '@/lib/tender-leads';
import { useAuth } from '@/hooks/auth.context';

const control = 'w-full rounded-md border border-border bg-background px-300 py-200 text-200 text-foreground focus-visible:outline-2 focus-visible:outline-primary';
const disclosure = 'cursor-pointer rounded-sm text-200 font-semibold focus-visible:outline-2 focus-visible:outline-primary';
const airportPageSize = 5;
const historyPageSize = 10;
const runStatusLabels: Record<SavedTenderRun['status'], string> = { queued: 'Queued', running: 'Running', completed: 'Completed', partial: 'Partial', failed: 'Failed', cancelled: 'Cancelled' };
type Workspace = { runs: SavedTenderRun[]; notices: SavedTenderNotice[] };
export function TendersPage() {
  const [airports, setAirports] = useState<DatabaseAirport[]>([]);
  const [filters, setFilters] = useState<AirportFilters>(emptyFilters);
  const [verticals, setVerticals] = useState<KnowledgeVertical[]>(knowledgeVerticals.map(v => v.id));
  const [airportIds, setAirportIds] = useState<string[]>([]);
  const [terminalIds, setTerminalIds] = useState<string[]>([]);
  const [workspace, setWorkspace] = useState<Workspace>({ runs: [], notices: [] });
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [resultQuery, setResultQuery] = useState('');
  const [resultStage, setResultStage] = useState('active');
  const [resultVertical, setResultVertical] = useState('');
  const [minimumScore, setMinimumScore] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [airportPage, setAirportPage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [scopeOpen, setScopeOpen] = useState(true);
  const [trackedRunIds, setTrackedRunIds] = useState<string[]>([]);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [tracking, setTracking] = useState<Map<string, TenderTrackingRecord>>(new Map());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingRunId, setDeletingRunId] = useState<string | null>(null);
  const [leadDecisions, setLeadDecisions] = useState<Map<string, TenderLeadRecord>>(new Map());
  const [leadBusyKey, setLeadBusyKey] = useState<string | null>(null);
  const { session } = useAuth();
  const user = session?.user?.email || session?.user?.id || 'Signed-in user';
  const { openTender, openTerminal } = useAppNavigation();
  const alive = useRef(false);
  const polling = useRef(false);
  const stopRequested = useRef(false);

  useEffect(() => {
    alive.current = true;
    Promise.all([loadAirportDatabase(), loadTenderWorkspace(), loadTenderTracking(), loadTenderLeads()]).then(([database, data, statuses, decisions]) => {
      if (alive.current) { setAirports(database); setWorkspace(data); setTracking(statuses); setLeadDecisions(decisions); setStatus('ready'); }
    }, (reason: unknown) => {
      if (alive.current) { setError(errorText(reason)); setStatus('error'); }
    });
    return () => { alive.current = false; };
  }, [attempt]);
  useEffect(() => {
    if (!checking) return;
    let stopped = false;
    const check = async () => {
      if (polling.current) return;
      polling.current = true;
      try {
        const fresh = await loadTenderWorkspace();
        if (stopped || stopRequested.current) return;
        setWorkspace(fresh);
        setLastCheckedAt(Date.now());
        const active = [...fresh.runs].reverse().find(run => run.status === 'running') ??
          [...fresh.runs].reverse().find(run => run.status === 'queued');
        if (active) await advanceTenderSearch(active.id);
        const next = await loadTenderWorkspace();
        if (!stopped) {
          setWorkspace(next);
          setLastCheckedAt(Date.now());
          if (!next.runs.some(run => ['queued', 'running'].includes(run.status))) setChecking(false);
        }
      } catch (reason) {
        if (!stopped) {
          setError(errorText(reason)); setChecking(false);
          try {
            const saved = await loadTenderWorkspace();
            if (!stopped) setWorkspace(saved);
          } catch (refreshError) {
            if (!stopped) setError(`${errorText(reason)} Saved-state refresh also failed: ${errorText(refreshError)}`);
          }
        }
      } finally { polling.current = false; }
    };
    void check();
    const timer = window.setInterval(() => { void check(); }, 6000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [checking]);
  const matching = useMemo(() => filterAirports(airports, filters), [airports, filters]);
  const selectedAirports = airports.filter(airport => airportIds.includes(airport.id));
  const countries = [...new Set(airports.map(airport => airport.countryName))].sort();
  const selectedTerminals = selectedAirports.flatMap(airport => airport.terminals);
  const selectedRun = workspace.runs.find(run => run.id === selectedRunId);
  const queued = workspace.runs.filter(run => ['queued', 'running'].includes(run.status));
  const cancellable = workspace.runs.filter(run => ['queued', 'running'].includes(run.status) || (run.status === 'cancelled' && run.errorMessage));
  const trackedRuns = workspace.runs.filter(run => trackedRunIds.includes(run.id));
  const activityRuns = [...(trackedRuns.length ? trackedRuns : cancellable)].reverse();
  const airportById = useMemo(() => new Map(airports.map(airport => [airport.id, airport])), [airports]);
  const historyPages = Math.max(1, Math.ceil(workspace.runs.length / historyPageSize));
  const safeHistoryPage = Math.min(historyPage, historyPages - 1);
  const leads = useMemo(() => collectLeads(workspace.runs, workspace.notices, leadDecisions), [workspace, leadDecisions]);
  const openLeads = leads.filter(lead => leadView(lead) === 'open').length;
  const verifyingTitles = new Map(leads.flatMap(lead => lead.state.kind === 'verifying' ? [[lead.state.runId, lead.title] as const] : []));
  async function leadAction(lead: LeadItem, action: () => Promise<void>, failure: string) {
    setLeadBusyKey(lead.key); setError('');
    try { await action(); }
    catch (reason) { if (alive.current) setError(`${failure}: ${errorText(reason)}`); }
    finally { if (alive.current) setLeadBusyKey(null); }
  }
  async function confirmLead(lead: LeadItem, notice: ManualTenderNotice): Promise<boolean> {
    setLeadBusyKey(lead.key); setError('');
    let saved = false;
    try {
      const airport = airportById.get(lead.airportId);
      if (!airport || notice.terminalIds.some(id => !airport.terminals.some(terminal => terminal.id === id))) {
        throw new Error('The selected airport or terminal is no longer available.');
      }
      await confirmTenderLead(lead, notice);
      saved = true;
      const fresh = await loadTenderWorkspace();
      if (alive.current) setWorkspace(fresh);
    } catch (reason) {
      if (alive.current) setError(`${saved ? 'Tender saved, but refresh failed' : 'Tender not saved'}: ${errorText(reason)}`);
    } finally { if (alive.current) setLeadBusyKey(null); }
    return saved;
  }
  const dismissLead = (lead: LeadItem) => leadAction(lead, async () => {
    const decision = await dismissTenderLead(lead, user);
    if (alive.current) setLeadDecisions(current => new Map(current).set(lead.key, decision));
  }, 'Lead not dismissed');
  const restoreLead = (lead: LeadItem) => leadAction(lead, async () => {
    if (!lead.decision) return;
    await restoreTenderLead(lead.decision);
    if (alive.current) setLeadDecisions(current => { const next = new Map(current); next.delete(lead.key); return next; });
  }, 'Lead not restored');
  async function removeRun(run: SavedTenderRun) {
    setDeletingRunId(run.id); setError('');
    try {
      await deleteTenderRun(run);
      if (!alive.current) return;
      setWorkspace(current => ({ ...current, runs: current.runs.filter(item => item.id !== run.id) }));
      if (selectedRunId === run.id) setSelectedRunId(null);
      setConfirmDeleteId(null);
    } catch (reason) {
      if (alive.current) setError(`Search not deleted: ${errorText(reason)}`);
    } finally { if (alive.current) setDeletingRunId(null); }
  }
  function resume() {
    stopRequested.current = false;
    setTrackedRunIds(queued.map(run => run.id));
    setError(''); setChecking(true);
  }
  async function cancelRuns() {
    stopRequested.current = true;
    setChecking(false); setCancelling(true); setError('');
    const failures: string[] = [];
    try {
      const fresh = await loadTenderWorkspace();
      const targets = fresh.runs.filter(run => ['queued', 'running'].includes(run.status) || (run.status === 'cancelled' && run.errorMessage));
      if (alive.current) setTrackedRunIds(targets.map(run => run.id));
      for (const run of targets) {
        try { await cancelTenderSearch(run.id); }
        catch (reason) { failures.push(`${run.iataCode}: ${errorText(reason)}`); }
      }
      const saved = await loadTenderWorkspace();
      if (alive.current) setWorkspace(saved);
    } catch (reason) { failures.push(`Saved-state refresh failed: ${errorText(reason)}`); }
    finally {
      if (alive.current) {
        setCancelling(false);
        if (failures.length) setError(`Cancellation needs attention: ${failures.join(' ')}`);
      }
    }
  }
  const resultRows = useMemo(() => {
    const needle = resultQuery.trim().toLowerCase();
    const today = new Date().toISOString().slice(0, 10);
    return workspace.notices.filter(row => {
      const expired = row.submissionDeadline && row.submissionDeadline < today;
      return (!needle || [row.title, row.buyer, row.airportName, row.iataCode, row.reference].some(value => value.toLowerCase().includes(needle))) &&
        (!resultVertical || (!isManualTender(row.detail) && row.detail.verticals.includes(resultVertical as KnowledgeVertical))) &&
        (minimumScore === 0 || (row.relevanceScore !== null && row.relevanceScore >= minimumScore)) &&
        (resultStage === 'all' || (resultStage === 'expired' ? expired : !expired && (resultStage === 'active' || row.stage === resultStage)));
    }).sort((a, b) => (b.relevanceScore ?? -1) - (a.relevanceScore ?? -1));
  }, [workspace.notices, resultQuery, resultVertical, minimumScore, resultStage]);
  function updateFilter<K extends keyof AirportFilters>(key: K, value: AirportFilters[K]) {
    setFilters(current => ({ ...current, [key]: value })); setAirportPage(0); setConfirming(false);
  }
  function toggleAirport(id: string) {
    setAirportIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
    setTerminalIds([]); setConfirming(false);
  }
  async function start() {
    stopRequested.current = false;
    setBusy(true); setError('');
    try {
      const effectiveTerminals = selectedAirports.flatMap(airport => {
        const specific = airport.terminals.filter(terminal => terminalIds.includes(terminal.id));
        return (specific.length ? specific : airport.terminals).map(terminal => terminal.id);
      });
      const ids = await createTenderBatch({ batchId: crypto.randomUUID(), airportIds, terminalIds: effectiveTerminals, verticals });
      if (!alive.current) return;
      const saved = await loadTenderWorkspace();
      if (!alive.current) return;
      setWorkspace(saved);
      setTrackedRunIds(saved.runs.filter(run => ['queued', 'running'].includes(run.status)).map(run => run.id));
      setSelectedRunId(ids[0] ?? null); setConfirming(false); setScopeOpen(false); setChecking(true);
    } catch (reason) {
      if (alive.current) { setError(errorText(reason)); setAttempt(n => n + 1); }
    } finally { if (alive.current) setBusy(false); }
  }
  if (status === 'loading') return <p role="status">Loading tender workspace and airport scope…</p>;
  if (status === 'error') return <div role="alert" className="grid gap-300"><p>{error}</p><button className={tenderButton} onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }} type="button">Retry tender workspace</button></div>;
  return <section className="grid gap-400 text-300">
    <header className="flex flex-wrap items-center justify-between gap-200">
      <div className="flex items-baseline gap-300">
        <h1 className="font-heading text-600 font-semibold">Tenders</h1>
        <span className="text-200 text-muted-foreground">{workspace.notices.length} saved notices{openLeads ? ` · ${openLeads} links to review` : ''}</span>
      </div>
      <button className={tenderButton} type="button" aria-expanded={scopeOpen} aria-controls="tender-search-panel" onClick={() => setScopeOpen(open => !open)}>
        <Search aria-hidden="true" className="icon-size-200" />{scopeOpen ? 'Hide search' : 'New search'}
        <ChevronDown aria-hidden="true" className={`icon-size-200 ${scopeOpen ? 'rotate-180' : ''}`} />
      </button>
    </header>
    {error && <div role="alert" className="rounded-md border border-destructive p-300">{error}<button className={`${tenderButton} ml-300`} onClick={() => { setError(''); setAttempt(n => n + 1); }} type="button">Refresh saved state</button></div>}
    {(busy || cancelling || cancellable.length > 0 || trackedRuns.length > 0) && <section aria-label="Agent activity" className="grid gap-200 rounded-lg border border-primary bg-card p-300 text-200">
      <div className="flex flex-wrap items-center justify-between gap-200">
        <p role="status"><strong>{cancelling ? 'Cancelling runs' : busy ? 'Saving the search batch' : checking ? 'Agent is working' : queued.length ? 'Checks paused' : cancellable.length ? 'Cancellation needs attention' : trackedRuns.some(run => run.status === 'cancelled') ? 'Search cancelled' : 'Search finished'}</strong>
          {!!activityRuns.length && <span className="text-muted-foreground"> · {activityRuns.filter(run => !['queued', 'running'].includes(run.status)).length} of {activityRuns.length} airports done</span>}
          {checking && lastCheckedAt !== null && <span className="text-muted-foreground"> · updated {new Date(lastCheckedAt).toLocaleTimeString()}</span>}</p>
        <div className="flex flex-wrap gap-200">
          {checking ? <button className={tenderButton} type="button" onClick={() => setChecking(false)}><Pause aria-hidden="true" className="icon-size-200" />Pause</button>
            : !!queued.length && !busy && <button className={tenderButton} type="button" disabled={cancelling} onClick={resume}><Play aria-hidden="true" className="icon-size-200" />Resume</button>}
          {(cancellable.length > 0 || cancelling) && <button className={tenderButton} type="button" disabled={busy || cancelling} onClick={() => { void cancelRuns(); }}>
            <Square aria-hidden="true" className="icon-size-200" />{cancelling ? 'Cancelling…' : cancellable.some(run => run.status === 'cancelled') ? 'Retry cancellation' : 'Cancel all runs'}
          </button>}
        </div>
      </div>
      <ul className="grid gap-100">{activityRuns.map(run => {
        const activity = describeRunActivity(run, checking);
        return <li className="flex flex-wrap gap-x-200" key={run.id}>
          <span className={`font-semibold ${activity.state === 'working' ? 'text-primary' : activity.state === 'stopped' ? 'text-destructive' : ''}`}>{activity.state === 'working' ? 'Now' : activity.state === 'waiting' ? 'Next' : activity.state === 'done' ? 'Done' : 'Stopped'}</span>
          <span>{run.airportName} ({run.iataCode}){verifyingTitles.has(run.id) && <> · verifying lead “{verifyingTitles.get(run.id)}”</>}</span>
          <span className="text-muted-foreground">— {activity.text}</span>
        </li>;
      })}</ul>
      {(checking || queued.length > 0) && <p className="text-muted-foreground">Keep this page open while the agent works. Each airport takes a few minutes.</p>}
      {cancellable.length > 0 && <p className="text-muted-foreground">Cancel all runs stops every queued search and requests cancellation of submitted work. Saved results and history are retained.</p>}
    </section>}
    <div id="tender-search-panel" hidden={!scopeOpen}>
      <section aria-labelledby="tender-scope" className="grid gap-300 rounded-lg border border-border bg-card p-300">
        <div className="flex flex-wrap items-center justify-between gap-200">
          <h2 id="tender-scope" className="font-heading text-400 font-semibold">Search scope</h2>
          <span className="text-200 text-muted-foreground">Up to {MAX_TENDER_AIRPORTS} airports per batch</span>
        </div>
          <fieldset><legend className="sr-only">Company verticals</legend>
            <div className="flex flex-wrap gap-200">{knowledgeVerticals.map(vertical => <label key={vertical.id} className={`flex items-center gap-200 rounded-md border px-200 py-100 text-200 ${verticals.includes(vertical.id) ? 'border-primary bg-primary/10' : 'border-border'}`}>
              <input checked={verticals.includes(vertical.id)} onChange={() => { setVerticals(current => current.includes(vertical.id) ? current.filter(v => v !== vertical.id) : [...current, vertical.id]); setConfirming(false); }} type="checkbox" />
              {vertical.name}</label>)}
              <button className="text-200 text-primary underline focus-visible:outline-2 focus-visible:outline-primary" type="button" onClick={() => { setVerticals(knowledgeVerticals.map(v => v.id)); setConfirming(false); }}>Select all four verticals</button>
            </div>
          </fieldset>
          <div className="grid gap-200 sm:grid-cols-2 xl:grid-cols-4">
            <label className="grid gap-100 text-200">Search airport, IATA or terminal<input className={control} type="search" value={filters.query} onChange={event => updateFilter('query', event.target.value)} /></label>
            <label className="grid gap-100 text-200">Region<select className={control} value={filters.region} onChange={event => updateFilter('region', event.target.value as AirportFilters['region'])}><option value="">All regions</option>{airportRegions.map(region => <option value={region} key={region}>{airportRegionLabels[region]}</option>)}</select></label>
            <label className="grid gap-100 text-200">Country<select className={control} value={filters.country} onChange={event => updateFilter('country', event.target.value)}><option value="">All countries</option>{countries.map(country => <option key={country}>{country}</option>)}</select></label>
            <label className="grid gap-100 text-200">Airport annual passenger band<select className={control} value={filters.size} onChange={event => updateFilter('size', event.target.value as AirportFilters['size'])}><option value="">All sizes</option>{passengerSizeBands.map(size => <option value={size} key={size}>{passengerSizeLabels[size]}</option>)}</select></label>
          </div>
          <div className="grid items-start gap-300 lg:grid-cols-3">
          <div className="grid gap-200 lg:col-span-2">
            <div className="flex flex-wrap justify-between gap-200 text-200"><p>{matching.length} matching airports · {airportIds.length}/{MAX_TENDER_AIRPORTS} selected</p>
              <button className="text-primary underline focus-visible:outline-2 focus-visible:outline-primary" onClick={() => { setFilters(emptyFilters); setAirportPage(0); }} type="button">Clear airport filters</button></div>
            <div className="divide-y divide-border border-y border-border">
            {matching.slice(airportPage * airportPageSize, (airportPage + 1) * airportPageSize).map(airport => <label className="flex flex-wrap items-center justify-between gap-100 py-200 text-200" key={airport.id}>
              <span className="flex items-center gap-200"><input aria-label={`Select ${airport.iataCode}`} type="checkbox" checked={airportIds.includes(airport.id)}
                disabled={!airportIds.includes(airport.id) && airportIds.length >= MAX_TENDER_AIRPORTS} onChange={() => toggleAirport(airport.id)} />
                <span><strong>{airport.iataCode}</strong> · {airport.name}</span></span>
                <span className="text-muted-foreground">{airport.countryName} · {passengerSizeLabels[airport.passengerSize]}</span>
            </label>)}
            {!matching.length && <p className="py-400 text-200 text-muted-foreground">No airports match these combined filters.</p>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-200"><button className={tenderButton} type="button"
            disabled={!matching.length} onClick={() => { setAirportIds(matching.slice(0, MAX_TENDER_AIRPORTS).map(a => a.id)); setTerminalIds([]); setConfirming(false); }}>Select first {Math.min(MAX_TENDER_AIRPORTS, matching.length)} matching airports</button>
            <nav aria-label="Airport scope pagination" className="flex items-center gap-200"><button className={tenderButton} disabled={!airportPage} onClick={() => setAirportPage(n => n - 1)} type="button" aria-label="Previous airports">Previous</button>
              <span className="text-200">{airportPage + 1}/{Math.max(1, Math.ceil(matching.length / airportPageSize))}</span>
              <button className={tenderButton} disabled={(airportPage + 1) * airportPageSize >= matching.length} onClick={() => setAirportPage(n => n + 1)} type="button" aria-label="Next airports">Next</button></nav></div>
          </div>
          <aside className="grid gap-200 rounded-md bg-muted p-300">
            <h3 className="text-200 font-semibold">Review & run</h3>
            <p className="text-200"><strong>{selectedAirports.map(a => a.iataCode).join(', ') || 'No airports selected'}</strong> · {verticals.length} of 4 verticals</p>
            <p className="text-200 text-muted-foreground">{terminalIds.length ? `${terminalIds.length} specific terminal selections; all terminals at other airports` : 'All terminals at selected airports'}</p>
            {!!airportIds.length && <button className="justify-self-start text-200 text-primary underline focus-visible:outline-2 focus-visible:outline-primary" type="button" onClick={() => { setAirportIds([]); setTerminalIds([]); setConfirming(false); }}>Clear selected airports</button>}
            <p className="text-200 text-muted-foreground">Paid search · up to {MAX_TENDER_SEARCHES} web searches per airport.</p>
            {!confirming ? <button className={`${tenderButton} bg-primary text-primary-foreground`} disabled={!airportIds.length || !verticals.length || busy || checking || cancelling}
              type="button" onClick={() => setConfirming(true)}><Search aria-hidden="true" className="icon-size-200" />Review this batch</button>
              : <div className="grid gap-200"><p className="text-200">Start paid discovery for {selectedAirports.map(a => a.iataCode).join(', ')} · {verticals.length} verticals?</p>
                <button className={`${tenderButton} bg-primary text-primary-foreground`} disabled={busy || checking || cancelling} onClick={() => { void start(); }} type="button">{busy ? 'Saving batch…' : 'Confirm & start discovery'}</button>
                <button className={tenderButton} disabled={busy} onClick={() => setConfirming(false)} type="button">Cancel batch</button></div>}
          </aside>
          </div>
          {!!selectedAirports.length && <details className="border-t border-border pt-200"><summary className={disclosure}>Choose specific terminals ({terminalIds.length || 'all'})</summary>
            <fieldset className="mt-200 grid gap-200"><legend className="sr-only">Terminal scope</legend>
            <p className="text-200 text-muted-foreground">Unchecked means all terminals at that airport. Airport-wide notices stay labelled separately.</p>
            <div className="flex flex-wrap gap-200">{selectedTerminals.map(terminal => <label className="flex items-center gap-200 rounded-md border border-border px-200 py-100 text-200" key={terminal.id}>
              <input type="checkbox" checked={terminalIds.includes(terminal.id)} onChange={() => { setTerminalIds(current => current.includes(terminal.id) ? current.filter(id => id !== terminal.id) : [...current, terminal.id]); setConfirming(false); }} />
              {selectedAirports.find(a => a.id === terminal.airport_id)?.iataCode} · {terminalDisplayName(terminal.name)}</label>)}</div>
            </fieldset>
          </details>}
          <details className="border-t border-border pt-200"><summary className={disclosure}>How search works</summary>
            <div className="mt-200 grid gap-200 text-200 text-muted-foreground">
              <p>Uses approved Company Knowledge and saved developments. Missing development research does not block discovery.</p>
              <p>Filters combine. Each airport gets a separate report. Search-call limits are not a currency spending cap; bounded formatting retries may add cost.</p>
              <p>Keep this page open to check and save results. Leaving pauses checks and further launches, not already submitted provider requests. Return and explicitly resume; opening this page never starts paid work.</p>
              <p>Public sources only. Coverage may be incomplete. No private portal login, buyer contact or bid submission.</p>
            </div>
          </details>
      </section>
    </div>
    <section aria-label="Saved tender results" className="grid gap-300">
      <div className="flex flex-wrap items-center justify-between gap-200"><h2 className="font-heading text-400 font-semibold">Procurement register <span className="text-muted-foreground">({resultRows.length})</span></h2>
        <button className={tenderButton} type="button" onClick={() => setAttempt(n => n + 1)}><RefreshCw aria-hidden="true" className="icon-size-200" />Refresh saved tenders</button></div>
      <div className="grid gap-200 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-100 text-200">Search saved tenders<input className={control} type="search" value={resultQuery} onChange={e => setResultQuery(e.target.value)} /></label>
        <label className="grid gap-100 text-200">Notice stage<select className={control} value={resultStage} onChange={e => setResultStage(e.target.value)}>{[['active', 'Open & upcoming'], ['open', 'Open'], ['upcoming', 'Official upcoming'], ['expired', 'Past deadline'], ['all', 'All saved notices']].map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label className="grid gap-100 text-200">Matched vertical<select className={control} value={resultVertical} onChange={e => setResultVertical(e.target.value)}><option value="">All verticals</option>{knowledgeVerticals.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label className="grid gap-100 text-200">Minimum relevance<select className={control} value={minimumScore} onChange={e => setMinimumScore(Number(e.target.value))}>{[0, 25, 50, 75, 90].map(score => <option key={score} value={score}>{score}%</option>)}</select></label>
      </div>
      <TenderResults notices={resultRows} tracking={tracking} onOpen={row => openTender(row.id)} />
    </section>
    <TenderLeads leads={leads} airports={airports} busyKey={leadBusyKey} user={user}
      onConfirm={confirmLead} onDismiss={lead => { void dismissLead(lead); }} onRestore={lead => { void restoreLead(lead); }}
      onOpenTender={notice => openTender(notice.id)} />
    <section aria-label="Tender run history" className="grid gap-300 border-t border-border pt-300">
      <h2 className="font-heading text-400 font-semibold">Search history <span className="text-muted-foreground">({workspace.runs.length})</span></h2>
      {!workspace.runs.length ? <p className="text-200 text-muted-foreground">No tender searches have run yet.</p> : <>
      <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-200">
        <caption className="sr-only">Tender search history</caption>
        <thead className="border-y border-border bg-muted"><tr>{['Airport', 'Started', 'Verticals', 'Status', 'Results', ''].map((label, i) => <th className="p-300 font-semibold" key={i} scope="col">{label || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{workspace.runs.slice(safeHistoryPage * historyPageSize, (safeHistoryPage + 1) * historyPageSize).map(run => {
          const blocker = runDeleteBlocker(run, workspace.notices);
          const runVerticals = JSON.parse(run.verticalsJson) as KnowledgeVertical[];
          const airport = airportById.get(run.airport_id);
          return <tr className={`align-top ${selectedRunId === run.id ? 'bg-muted' : ''}`} key={run.id}>
            <td className="p-300"><span className="font-semibold">{airport?.name ?? run.airportName}</span><p className="text-muted-foreground">{run.iataCode}{airport ? ` · ${airport.countryName}` : ''}</p></td>
            <td className="whitespace-nowrap p-300">{researchDate(run.requestedAt)}</td>
            <td className="p-300">{runVerticals.length === knowledgeVerticals.length ? 'All 4' : knowledgeVerticals.filter(v => runVerticals.includes(v.id)).map(v => v.name).join(', ')}</td>
            <td className={`p-300 ${run.status === 'failed' ? 'text-destructive' : ''}`}>{runStatusLabels[run.status]}</td>
            <td className="whitespace-nowrap p-300">{run.report ? `${run.report.notices.length} tenders${run.report.leads.length ? ` · ${run.report.leads.length} to verify` : ''}` : '—'}</td>
            <td className="p-300"><div className="flex flex-wrap justify-end gap-200">
              <button aria-pressed={selectedRunId === run.id} className={tenderButton} onClick={() => setSelectedRunId(selectedRunId === run.id ? null : run.id)} type="button">{selectedRunId === run.id ? 'Hide' : 'Details'}</button>
              {confirmDeleteId === run.id
                ? <><button className={`${tenderButton} border-destructive text-destructive`} disabled={deletingRunId === run.id} onClick={() => { void removeRun(run); }} type="button">{deletingRunId === run.id ? 'Deleting…' : 'Confirm delete'}</button>
                  <button className={tenderButton} disabled={deletingRunId === run.id} onClick={() => setConfirmDeleteId(null)} type="button">Cancel</button></>
                : <button aria-label={`Delete ${run.iataCode} search from ${researchDate(run.requestedAt)}`} className={tenderButton} disabled={!!blocker} onClick={() => setConfirmDeleteId(run.id)}
                  title={blocker ?? 'Delete this search record'} type="button"><Trash2 aria-hidden="true" className="icon-size-200" /></button>}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>
      <nav aria-label="Tender history pagination" className="flex flex-wrap items-center justify-between gap-200">
        <p className="text-200 text-muted-foreground">Showing {safeHistoryPage * historyPageSize + 1}–{Math.min(workspace.runs.length, (safeHistoryPage + 1) * historyPageSize)} of {workspace.runs.length} · searches holding a saved tender's latest assessment cannot be deleted</p>
        {historyPages > 1 && <div className="flex items-center gap-200"><button className={tenderButton} disabled={!safeHistoryPage} onClick={() => setHistoryPage(safeHistoryPage - 1)} type="button">Newer</button>
          <span className="text-200">{safeHistoryPage + 1}/{historyPages}</span>
          <button className={tenderButton} disabled={safeHistoryPage + 1 >= historyPages} onClick={() => setHistoryPage(safeHistoryPage + 1)} type="button">Older</button></div>}
      </nav></>}
      {selectedRun && <article key={selectedRun.id} className="grid gap-200 rounded-lg border border-border p-300 text-200">
        <h3 className="font-heading text-400 font-semibold">{selectedRun.airportName} ({selectedRun.iataCode}) · {runStatusLabels[selectedRun.status]}</h3>
        <p>{researchDate(selectedRun.requestedAt)} · Agent version {selectedRun.agentVersion}</p>
        {selectedRun.errorMessage && <p role="alert">{selectedRun.errorMessage}</p>}
        {!selectedRun.report && <p>{selectedRun.status === 'queued' ? 'Queued. Resume saved batch checks to launch this airport.' : selectedRun.status === 'running' ? 'Provider search submitted. Resume checks to finalise and save it.' : 'No valid report was saved for this attempt.'}</p>}
        {selectedRun.report && <><p><strong>{selectedRun.report.notices.length} notices</strong> · {selectedRun.report.leads.length} need verification · {selectedRun.report.sourcesChecked.length} sources · Coverage: {selectedRun.report.coverage}</p>
          <details className="border-t border-border pt-200"><summary className={disclosure}>Run summary</summary><p className="mt-200">{selectedRun.report.summary}</p></details>
          {!!selectedRun.report.notices.length && <><h4 className="font-semibold">This run’s notice snapshots</h4>{selectedRun.report.notices.map((notice, i) => <details className="border-t border-border pt-200" key={i}><summary className="cursor-pointer font-semibold">{notice.title}</summary><p className="mt-200">{notice.summary}</p><p className="mt-200">{notice.relevanceReason}</p><a className="text-primary underline" href={notice.sourceUrl} target="_blank" rel="noreferrer">Original notice</a></details>)}</>}
          {!!selectedRun.report.leads.length && <div className="grid gap-200 border-t border-border pt-200">
            <h4 className="font-semibold">Needs verification ({selectedRun.report.leads.length})</h4>
            <p className="text-muted-foreground">Review or dismiss these in Links to review.</p>
            {selectedRun.report.leads.map((lead, i) => <details key={i}><summary className={`${disclosure} text-primary`}>{lead.title}</summary>
              <div className="mt-200 grid gap-200"><p>{lead.reason}</p><a className="justify-self-start text-primary underline" href={lead.sourceUrl} target="_blank" rel="noreferrer">Open source to verify</a></div>
            </details>)}
          </div>}
          <details className="border-t border-border pt-200"><summary className={disclosure}>Sources & limitations ({selectedRun.report.sourcesChecked.length})</summary>
            <div className="mt-200 grid gap-200">
              <p className="text-muted-foreground">Finished means this bounded pass ended, not that every portal was accessible.</p>
              <ul className="grid gap-100">{selectedRun.report.sourcesChecked.map((source, i) => <li key={i}><a className="text-primary underline" href={source.url} target="_blank" rel="noreferrer">{source.title}</a> · {source.outcome}</li>)}</ul>
              {selectedRun.report.limitations.map((limitation, i) => <p className="border-l-2 border-border pl-300" key={i}>{limitation}</p>)}
            </div>
          </details>
        </>}
        <div className="flex flex-wrap items-center gap-200 border-t border-border pt-200"><span className="text-muted-foreground">Terminals</span>{airports.find(a => a.id === selectedRun.airport_id)?.terminals.map(terminal => <button key={terminal.id} type="button" className={tenderButton}
          onClick={() => { const airport = airportById.get(selectedRun.airport_id); if (airport) openTerminal({ airport, terminal }); }}>{terminalDisplayName(terminal.name)}</button>)}</div>
      </article>}
    </section>
  </section>;
}

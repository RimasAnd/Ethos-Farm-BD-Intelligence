import {
  airportRegionLabels, passengerSizeLabels, trafficTypeLabels,
  type TerminalDevelopment, type TerminalRecord,
} from '@rayfin-app/shared';
import { ArrowLeft, ExternalLink, History, Play, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTerminalResearch } from '@/hooks/use-terminal-research';
import { terminalDisplayName, terminalTraffic } from '@/lib/airport-database';
import { latestDevelopments, researchDate } from '@/lib/terminal-research';
import type { DatabaseAirport } from '@/services/airport-database.service';
import type { SavedTerminalResearch } from '@/services/terminal-research.service';
import { TerminalTenders } from './terminal-tenders';

const buttonClass = 'inline-flex items-center justify-center gap-200 rounded-md border border-border px-300 py-200 text-200 font-semibold focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50';

export function TerminalDetails({
  airport, terminal, onBack, onSelectTerminal,
}: {
  airport: DatabaseAirport;
  terminal: TerminalRecord;
  onBack: () => void;
  onSelectTerminal: (terminal: TerminalRecord) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [selectedRun, setSelectedRun] = useState<string | null>(null);
  const [scope, setScope] = useState<'all' | 'terminal'>('all');
  const research = useTerminalResearch({ airport, terminal });
  const latest = useMemo(() => latestDevelopments(research.history), [research.history]);
  const saved = research.history.find((run) => run.id === selectedRun);
  const findings = saved
    ? (saved.report?.findings ?? []).map((finding) => ({ finding, run: saved, change: null }))
    : latest;
  const visible = findings.filter(({ finding }) => scope === 'all' || finding.scope === 'terminal');
  const lastCompleted = research.history.find((run) => run.status === 'completed');
  const newestReport = research.history.find((run) => run.report);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [terminal.id]);

  return (
    <section aria-label="Terminal details" className="grid gap-400 text-300 leading-300">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-200 text-200 text-muted-foreground">
        <button className="inline-flex items-center gap-200 text-primary hover:underline" onClick={onBack} type="button">
          <ArrowLeft aria-hidden="true" className="icon-size-200" /> Back to airports database
        </button>
        <span aria-hidden="true">/</span><span>{airport.iataCode}</span>
      </nav>
      <header className="grid gap-300 border-b border-border pb-400">
        <div className="flex flex-wrap items-center justify-between gap-300">
          <div>
            <p className="text-200 text-muted-foreground">{airport.name} · {airport.iataCode}</p>
            <h1 className="font-heading text-hero-600 font-semibold text-foreground" ref={heading} tabIndex={-1}>
              {terminalDisplayName(terminal.name)}
            </h1>
          </div>
          <button
            className={`${buttonClass} bg-primary text-primary-foreground`}
            disabled={research.loading || research.starting || !!research.active}
            onClick={() => { setSelectedRun(null); void research.start(); }}
            type="button"
          >
            <Play aria-hidden="true" className="icon-size-200" />
            {research.starting ? 'Starting research…' : research.active ? 'Research running' : 'Run terminal research'}
          </button>
        </div>
        <dl className="flex flex-wrap gap-x-500 gap-y-200 text-200">
          <Fact label="Country" value={`${airport.countryName} (${airport.countryCode})`} />
          <Fact label="Region" value={airportRegionLabels[airport.region]} />
          <Fact label="Airport annual passengers" value={passengerSizeLabels[airport.passengerSize]} />
          <Fact label="Traffic served" value={terminalTraffic(terminal).map((type) => trafficTypeLabels[type]).join(', ')} />
        </dl>
        {airport.terminals.length > 1 && (
          <nav aria-label="Airport terminals" className="flex flex-wrap items-center gap-200 text-200">
            <span className="text-muted-foreground">Terminals:</span>
            {airport.terminals.map((item) => (
              <button
                aria-current={item.id === terminal.id ? 'page' : undefined}
                className={`rounded-sm px-200 py-100 ${item.id === terminal.id ? 'bg-primary text-primary-foreground' : 'text-primary hover:bg-muted'}`}
                key={item.id} onClick={() => onSelectTerminal(item)} type="button"
              >{terminalDisplayName(item.name)}</button>
            ))}
          </nav>
        )}
      </header>

      {research.error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-300 rounded-md border border-destructive p-300">
          <p>{research.error}</p>
          <button className={buttonClass} onClick={research.refresh} type="button">
            <RefreshCw aria-hidden="true" className="icon-size-200" /> Check saved run
          </button>
        </div>
      )}
      {research.active && (
        <div className="rounded-md border border-border bg-muted p-300 text-200" role="status">
          Research started {researchDate(research.active.requestedAt)}. Checking public sources for this terminal.
          <p className="mt-100 text-muted-foreground">You can leave this view. Reopen the terminal to resume checking and save the final report.</p>
        </div>
      )}

      <TerminalTenders key={terminal.id} airportId={airport.id} terminalId={terminal.id} />
      <div className="grid items-start gap-500 lg:grid-cols-4">
        <div className="min-w-0 lg:col-span-3">
          <div className="mb-300 flex flex-wrap items-center justify-between gap-200">
            <h2 className="font-heading text-500 font-semibold">
              {saved ? `Research report · ${researchDate(saved.requestedAt)}` : 'Latest developments'}
            </h2>
            <label className="flex items-center gap-200 text-200">
              <span className="text-muted-foreground">Show</span>
              <select className="rounded-md border border-border bg-background px-200 py-100" value={scope}
                onChange={(event) => setScope(event.target.value === 'terminal' ? 'terminal' : 'all')}>
                <option value="all">All relevant developments</option>
                <option value="terminal">Terminal-specific only</option>
              </select>
            </label>
          </div>
          <p className="mb-400 text-200 text-muted-foreground">
            AI research — not human verified. Airport-wide news is labelled separately. Passenger figures above are airport bands, not terminal counts.
          </p>
          {research.loading && <p role="status">Loading saved research…</p>}
          {!research.loading && (saved ?? newestReport)?.report && (
            <ReportSummary run={(saved ?? newestReport)!} />
          )}
          {saved?.status === 'failed' && <p role="alert" className="mb-300">{saved.errorMessage}</p>}
          {!research.loading && !visible.length && (
            <div className="border-y border-border py-500">
              <h3 className="font-semibold">{saved ? 'No developments in this report' : 'No saved developments yet'}</h3>
              <p className="mt-200 text-200 text-muted-foreground">
                {scope === 'terminal' && findings.length
                  ? 'The saved findings are airport-wide or have uncertain terminal applicability.'
                  : saved || newestReport
                    ? 'No source-backed developments were returned for this view. Check the report summary and research limitations.'
                    : 'Run terminal research to collect sourced developments, procurement signals and commercial changes.'}
              </p>
            </div>
          )}
          <div className="divide-y divide-border">
            {visible.map(({ finding, run, change }) => (
              <Development key={finding.key} finding={finding} run={run} change={change} />
            ))}
          </div>
        </div>
        <aside aria-label="Research history" className="min-w-0 rounded-md border border-border bg-card p-300">
          <h2 className="mb-200 inline-flex items-center gap-200 text-300 font-semibold">
            <History aria-hidden="true" className="icon-size-200" /> Run history
          </h2>
          <p className="mb-300 text-200 text-muted-foreground">
            {lastCompleted ? `Last successful check: ${researchDate(lastCompleted.requestedAt)}.` : 'First run covers the past 12 months and ongoing projects.'}
            {' '}New runs keep previous reports.
          </p>
          <button aria-pressed={!selectedRun} className={`${buttonClass} mb-200 w-full ${!selectedRun ? 'bg-muted' : ''}`}
            onClick={() => setSelectedRun(null)} type="button">Latest developments</button>
          {!research.history.length && !research.loading && <p className="text-200 text-muted-foreground">No runs recorded.</p>}
          <ol className="grid gap-100">
            {research.history.map((run) => (
              <li key={run.id}>
                <button aria-pressed={selectedRun === run.id}
                  className={`grid w-full gap-100 rounded-sm border px-200 py-200 text-left text-200 ${selectedRun === run.id ? 'border-primary bg-muted' : 'border-transparent hover:bg-muted'}`}
                  onClick={() => setSelectedRun(run.id)} type="button">
                  <span className="font-semibold">{researchDate(run.requestedAt)}</span>
                  <span className="capitalize text-muted-foreground">{run.status} · {run.report?.findings.length ?? 0} developments</span>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-muted-foreground">{label}</dt><dd className="font-medium text-foreground">{value}</dd></div>;
}

function ReportSummary({ run }: { run: SavedTerminalResearch }) {
  return (
    <div className="mb-300 border-l-2 border-primary bg-muted/40 p-300 text-200">
      <p>{run.report?.summary}</p>
      <p className="mt-200 text-muted-foreground">Checked {researchDate(run.requestedAt)} · Since {researchDate(run.since)} · {run.status}</p>
      {!!run.report?.limitations.length && (
        <details className="mt-200">
          <summary className="cursor-pointer font-semibold">Research limitations</summary>
          <ul className="mt-200 list-disc space-y-100 pl-400">{run.report.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

function Development({ finding, run, change }: {
  finding: TerminalDevelopment; run: SavedTerminalResearch; change: string | null;
}) {
  return (
    <article className="py-400">
      <div className="mb-200 flex flex-wrap items-center gap-200 text-200">
        <span className="font-semibold uppercase text-primary">{finding.category}</span>
        <span className="rounded-sm bg-muted px-200 py-100">
          {finding.scope === 'terminal' ? 'Terminal-specific' : finding.scope === 'airport-wide' ? 'Airport-wide' : 'Terminal applicability uncertain'}
        </span>
        <span className="text-muted-foreground">{finding.evidence === 'source-backed' ? 'Source-backed · AI unverified' : finding.evidence}</span>
        {change && <span className="capitalize text-muted-foreground">{change}</span>}
      </div>
      <h3 className="mb-200 text-400 font-semibold text-foreground">{finding.title}</h3>
      <p className="whitespace-pre-wrap">{finding.summary}</p>
      <p className="mt-200 text-200"><strong>Business relevance: </strong>{finding.businessRelevance}</p>
      <p className="mt-200 text-200 text-muted-foreground">
        {finding.eventDate ? `Event: ${finding.eventDate} · ` : ''}Recorded {researchDate(run.requestedAt)}
      </p>
      <ul aria-label="Sources" className="mt-200 grid gap-100 text-200">
        {finding.sources.map((source) => (
          <li key={source.url}>
            <a className="inline-flex items-center gap-100 break-all text-primary hover:underline" href={source.url} rel="noopener noreferrer" target="_blank">
              {source.title}<ExternalLink aria-hidden="true" className="icon-size-100 shrink-0" />
            </a>
            <span className="ml-200 text-muted-foreground">{source.publishedDate ?? 'Publication date not recorded'}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

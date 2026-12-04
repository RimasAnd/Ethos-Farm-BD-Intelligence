import { Bot, CircleAlert, ExternalLink, Send, ShieldCheck, Square } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AIRPORT_RESEARCH_QUERY_MAX_LENGTH,
  AIRPORT_RESEARCH_QUERY_MIN_LENGTH,
  type AirportResearchFinding,
} from '@rayfin-app/shared';

import { PageHeading, Panel, StatusPill } from '../components/ui';
import {
  foundryAirportResearchService,
  type CompletedAirportResearch,
  type ResearchProgress,
} from '../services/airport-research.service';

const exampleRequests = [
  'List the passenger terminals at London Heathrow and who operates each one.',
  'Research the passenger terminals at Dubai International and their operators.',
  'Which terminals at Paris Charles de Gaulle handle international passengers?',
  'Identify the owner and operator of Manchester Airport Terminal 2.',
];

const progressLabels: Record<ResearchProgress, string> = {
  starting: 'Starting the Foundry research agent...',
  queued: 'Queued in Foundry...',
  in_progress: 'Researching public web sources...',
  completed: 'Validating the agent report...',
  failed: 'Run failed.',
  cancelled: 'Run cancelled.',
  incomplete: 'Run stopped early.',
};

function FindingList({ findings }: { findings: AirportResearchFinding[] }) {
  if (findings.length === 0) {
    return <p className="research-muted">No sourced findings returned.</p>;
  }
  return (
    <ul className="research-findings">
      {findings.map((finding, index) => (
        <li key={`${finding.field}-${String(index)}`}>
          <div className="research-finding-head">
            <strong>{finding.field}</strong>
            {finding.status === 'Inferred' ? (
              <StatusPill tone="blue">Inferred - human review required</StatusPill>
            ) : (
              <StatusPill tone="amber">Unverified - human review required</StatusPill>
            )}
          </div>
          <p>{finding.value}</p>
          <ul className="research-evidence">
            {finding.evidence.map((evidence) => (
              <li key={evidence.url}>
                <a href={evidence.url} rel="noopener noreferrer" target="_blank">
                  {evidence.title || evidence.url}
                  <ExternalLink aria-hidden="true" size={11} />
                </a>
                {evidence.quote && <q>{evidence.quote}</q>}
                {(evidence.publishedAt ?? evidence.retrievedAt) && (
                  <span>
                    {evidence.publishedAt && `Published ${evidence.publishedAt}`}
                    {evidence.publishedAt && evidence.retrievedAt && ' · '}
                    {evidence.retrievedAt && `Retrieved ${evidence.retrievedAt}`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function ResearchReport({ result }: { result: CompletedAirportResearch }) {
  const { report } = result;
  return (
    <Panel
      title="Agent report"
      subtitle="AI-generated from public web sources. Nothing here is verified until a person checks the cited sources."
      className="research-report"
    >
      <div className="research-report-meta">
        <span>Scope: {report.scope || 'Not stated'}</span>
        <span>Coverage: {report.coverage === 'partial' ? 'Partial' : 'Complete for request'}</span>
        {result.inputTokens !== null && result.outputTokens !== null && (
          <span>
            Tokens: {result.inputTokens.toLocaleString()} in / {result.outputTokens.toLocaleString()} out
          </span>
        )}
      </div>
      {result.truncated && (
        <div className="error-message" role="note">
          <CircleAlert aria-hidden="true" size={16} />
          The agent response was truncated; some findings may be missing.
        </div>
      )}
      {report.airports.length === 0 ? (
        <p className="research-muted">The agent returned no in-scope passenger airports.</p>
      ) : (
        report.airports.map((airport) => (
          <article className="research-airport" key={airport.name}>
            <header>
              <h3>{airport.name}</h3>
              <span>
                {[airport.iataCode, airport.icaoCode, airport.country].filter(Boolean).join(' · ')}
                {' · '}Passenger service: {airport.passengerService}
              </span>
            </header>
            <FindingList findings={airport.findings} />
            {airport.terminals.length > 0 && (
              <div className="research-terminals">
                {airport.terminals.map((terminal) => (
                  <section key={terminal.name}>
                    <h4>{terminal.name}</h4>
                    <FindingList findings={terminal.findings} />
                  </section>
                ))}
              </div>
            )}
          </article>
        ))
      )}
      {report.exclusions.length > 0 && (
        <div className="research-notes">
          <strong>Excluded</strong>
          <ul>
            {report.exclusions.map((exclusion) => (
              <li key={exclusion.name}>
                {exclusion.name}
                {exclusion.reason && ` - ${exclusion.reason}`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {[...report.limitations, ...report.parserNotes].length > 0 && (
        <div className="research-notes">
          <strong>Limitations</strong>
          <ul>
            {[...report.limitations, ...report.parserNotes].map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

export function ResearchPage() {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<ResearchProgress | null>(null);
  const [result, setResult] = useState<CompletedAirportResearch | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const running = progress !== null;

  async function submitResearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (
      trimmed.length < AIRPORT_RESEARCH_QUERY_MIN_LENGTH ||
      trimmed.length > AIRPORT_RESEARCH_QUERY_MAX_LENGTH
    ) {
      setError(
        `Enter a research request of ${String(AIRPORT_RESEARCH_QUERY_MIN_LENGTH)} to ${String(AIRPORT_RESEARCH_QUERY_MAX_LENGTH)} characters.`
      );
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setError('');
    setResult(null);
    setProgress('starting');
    try {
      const completed = await foundryAirportResearchService.run(trimmed, {
        signal: controller.signal,
        onProgress: setProgress,
      });
      setResult(completed);
    } catch (requestError) {
      if (controller.signal.aborted) {
        setError('Stopped waiting for the research run. Results were not retrieved.');
      } else {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'The research run failed for an unknown reason.'
        );
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setProgress(null);
    }
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="AI-ASSISTED INTELLIGENCE"
        title="AI Research"
        description="Research passenger airports and their individual terminals with the Ethos Farm Foundry agent. Every finding is cited and unverified until reviewed."
        actions={<StatusPill tone="amber">AI OUTPUT - UNVERIFIED</StatusPill>}
      />

      <div className="research-layout">
        <Panel
          title="Research request"
          subtitle="Passenger international and domestic airport terminals only. Runs take one to several minutes."
          className="research-request-panel"
        >
          <form className="research-form" onSubmit={submitResearch}>
            <label className="form-field">
              <span>Your research question</span>
              <textarea
                disabled={running}
                maxLength={AIRPORT_RESEARCH_QUERY_MAX_LENGTH}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name an airport, terminal or region to research..."
                rows={5}
                value={query}
              />
            </label>
            <div className="research-form-footer">
              <span>Sent to the Foundry agent, which searches the public web.</span>
              {running ? (
                <button
                  className="button-secondary"
                  onClick={() => controllerRef.current?.abort()}
                  type="button"
                >
                  <Square aria-hidden="true" size={13} />
                  Stop waiting
                </button>
              ) : (
                <button className="button-primary" type="submit">
                  <Send aria-hidden="true" size={15} />
                  Run research
                </button>
              )}
            </div>
          </form>
          {progress && (
            <div aria-live="polite" className="research-result" role="status">
              <strong>{progressLabels[progress]}</strong>
            </div>
          )}
          {error && (
            <div className="error-message" role="alert">
              <CircleAlert aria-hidden="true" size={16} />
              {error}
            </div>
          )}
        </Panel>

        <Panel title="Research safeguards" subtitle="Applied to every agent run">
          <ul className="safeguard-list">
            <li>
              <ShieldCheck aria-hidden="true" size={17} />
              Findings are always Unverified or Inferred; only a person can verify them.
            </li>
            <li>
              <ShieldCheck aria-hidden="true" size={17} />
              Findings without a source URL are discarded.
            </li>
            <li>
              <ShieldCheck aria-hidden="true" size={17} />
              External websites are treated as untrusted input.
            </li>
            <li>
              <ShieldCheck aria-hidden="true" size={17} />
              This agent does not assess tenders or bid fit; that needs approved Company Knowledge.
            </li>
            <li>
              <ShieldCheck aria-hidden="true" size={17} />
              A human decision is required before bids or buyer contact.
            </li>
          </ul>
          <div className="provider-status">
            <Bot aria-hidden="true" size={18} />
            <div>
              <strong>Passenger airport researcher</strong>
              <span>Microsoft Foundry agent with web search</span>
            </div>
          </div>
        </Panel>

        {result && <ResearchReport result={result} />}

        <Panel
          title="Example requests"
          subtitle="Select one to fill the request box"
          className="example-requests"
        >
          <div className="example-request-list">
            {exampleRequests.map((example) => (
              <button
                className="example-request"
                disabled={running}
                key={example}
                onClick={() => setQuery(example)}
                type="button"
              >
                <span>{example}</span>
                <span aria-hidden="true">&rarr;</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

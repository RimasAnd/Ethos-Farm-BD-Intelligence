export const TERMINAL_RESEARCH_AGENT_NAME = 'ethos-passenger-airport-researcher';

export const terminalRegions = ['europe', 'united-states', 'worldwide'] as const;
export type TerminalRegion = (typeof terminalRegions)[number];

export const terminalRegionLabels: Record<TerminalRegion, string> = {
  europe: 'Europe',
  'united-states': 'United States',
  worldwide: 'Worldwide major airports',
};

export const suggestedResearchAreas: Record<TerminalRegion, readonly string[]> = {
  europe: [
    'United Kingdom',
    'Ireland',
    'France',
    'Germany',
    'Spain',
    'Italy',
    'Netherlands',
    'Portugal',
    'Nordic countries',
    'Poland',
  ],
  'united-states': [
    'California',
    'Texas',
    'Florida',
    'New York State',
    'Illinois',
    'Georgia',
    'Washington State',
    'Colorado',
  ],
  worldwide: [
    'Middle East hubs',
    'Top 20 Asian airports by passengers',
    'Canada',
    'Australia and New Zealand',
    'Latin America major hubs',
    'Africa major hubs',
  ],
};

export const passengerServices = ['domestic', 'international', 'both', 'unconfirmed'] as const;
export type PassengerService = (typeof passengerServices)[number];

export const terminalStatuses = [
  'operational',
  'under-construction',
  'closed',
  'unconfirmed',
] as const;
export type TerminalStatus = (typeof terminalStatuses)[number];

export type ProposalKind = 'new-airport' | 'new-terminal' | 'status-change';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export type ResearchRunStatus = 'running' | 'completed' | 'failed';

/** Wire dates arrive as `Date | string`; booleans are not used by these records. */
export type WireDate = Date | string;

export interface AirportRecord {
  id: string;
  name: string;
  iataCode?: string | null;
  icaoCode?: string | null;
  country: string;
  city?: string | null;
  region: TerminalRegion;
  passengerService: PassengerService;
  sourceUrls: string;
  approvedBy: string;
  approvedAt: WireDate;
  updatedAt: WireDate;
  terminals?: TerminalRecord[];
}

export interface TerminalRecord {
  id: string;
  name: string;
  terminalStatus: TerminalStatus;
  notes?: string | null;
  sourceUrls: string;
  approvedBy: string;
  approvedAt: WireDate;
  updatedAt: WireDate;
  airport?: AirportRecord | null;
}

export interface ResearchRunRecord {
  id: string;
  region: TerminalRegion;
  area: string;
  foundryResponseId: string;
  step: number;
  status: ResearchRunStatus;
  proposalCount: number;
  skippedCount: number;
  coverage?: string | null;
  limitations?: string | null;
  errorMessage?: string | null;
  startedBy: string;
  startedAt: WireDate;
  completedAt?: WireDate | null;
}

export interface TerminalProposalRecord {
  id: string;
  runId: string;
  region: TerminalRegion;
  kind: ProposalKind;
  airportName: string;
  iataCode?: string | null;
  icaoCode?: string | null;
  country: string;
  city?: string | null;
  passengerService: PassengerService;
  airportSourceUrls: string;
  terminalName?: string | null;
  terminalStatus: TerminalStatus;
  terminalNotes?: string | null;
  terminalSourceUrls?: string | null;
  reviewStatus: ReviewStatus;
  reviewNote?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: WireDate | null;
  createdAt: WireDate;
}

// ---------------------------------------------------------------------------
// Agent report parsing. The report is untrusted model output derived from
// untrusted web pages, so every value is bounded and re-validated here.
// ---------------------------------------------------------------------------

export interface ReportedTerminal {
  name: string;
  terminalStatus: TerminalStatus;
  notes: string | null;
  sourceUrls: string[];
}

export interface ReportedAirport {
  name: string;
  iataCode: string | null;
  icaoCode: string | null;
  country: string;
  city: string | null;
  passengerService: PassengerService;
  sourceUrls: string[];
  terminals: ReportedTerminal[];
}

export interface TerminalListReport {
  scope: string;
  coverage: 'partial' | 'complete-for-request';
  airports: ReportedAirport[];
  exclusions: { name: string; reason: string }[];
  limitations: string[];
  /** Items removed by validation, e.g. entries without a usable source URL. */
  dropped: string[];
}

export type TerminalListParseResult =
  | { ok: true; report: TerminalListReport }
  | { ok: false; reason: string };

const MAX_AIRPORTS = 25;
const MAX_TERMINALS = 15;
const MAX_URLS = 3;
const MAX_URL_LENGTH = 300;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

function cleanCode(value: unknown, length: 3 | 4): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return new RegExp(`^[A-Z]{${String(length)}}$`).test(code) ? code : null;
}

function cleanEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function cleanSourceUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const urls: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const candidate = entry.trim();
    if (candidate.length > MAX_URL_LENGTH) continue;
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      continue;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
    const href = parsed.href;
    if (!urls.includes(href)) urls.push(href);
    if (urls.length === MAX_URLS) break;
  }
  return urls;
}

function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1)) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Recovers the complete airport objects from an answer that was cut off by the
 * model's output limit. Incomplete trailing objects are discarded.
 */
function salvageAirports(text: string): unknown[] | undefined {
  const keyIndex = text.indexOf('"airports"');
  if (keyIndex < 0) return undefined;
  const arrayStart = text.indexOf('[', keyIndex);
  if (arrayStart < 0) return undefined;

  const objects: unknown[] = [];
  let depth = 0;
  let objectStart = -1;
  let inString = false;
  let escaped = false;
  for (let i = arrayStart + 1; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') {
      if (depth === 0 && ch === '{') objectStart = i;
      depth++;
    } else if (ch === '}' || ch === ']') {
      if (depth === 0) break;
      depth--;
      if (depth === 0 && ch === '}' && objectStart >= 0) {
        try {
          objects.push(JSON.parse(text.slice(objectStart, i + 1)) as unknown);
        } catch {
          return objects;
        }
        objectStart = -1;
      }
    }
  }
  return objects;
}

function parseTerminal(value: unknown, airportName: string, dropped: string[]): ReportedTerminal | null {
  if (!isRecord(value)) return null;
  const name = cleanText(value.name, 120);
  if (!name) return null;
  const sourceUrls = cleanSourceUrls(value.sourceUrls);
  if (sourceUrls.length === 0) {
    dropped.push(`${airportName} – ${name}: no usable source URL`);
    return null;
  }
  return {
    name,
    terminalStatus: cleanEnum(value.terminalStatus, terminalStatuses, 'unconfirmed'),
    notes: cleanText(value.notes, 300),
    sourceUrls,
  };
}

function parseAirport(value: unknown, dropped: string[]): ReportedAirport | null {
  if (!isRecord(value)) return null;
  const name = cleanText(value.name, 200);
  if (!name) return null;
  const country = cleanText(value.country, 100);
  if (!country) {
    dropped.push(`${name}: country missing`);
    return null;
  }
  const sourceUrls = cleanSourceUrls(value.sourceUrls);
  if (sourceUrls.length === 0) {
    dropped.push(`${name}: no usable source URL`);
    return null;
  }
  const terminals: ReportedTerminal[] = [];
  const rawTerminals = Array.isArray(value.terminals) ? value.terminals : [];
  for (const raw of rawTerminals.slice(0, MAX_TERMINALS)) {
    const terminal = parseTerminal(raw, name, dropped);
    if (
      terminal &&
      !terminals.some((t) => normalizeTerminalName(t.name) === normalizeTerminalName(terminal.name))
    ) {
      terminals.push(terminal);
    }
  }
  return {
    name,
    iataCode: cleanCode(value.iataCode, 3),
    icaoCode: cleanCode(value.icaoCode, 4),
    country,
    city: cleanText(value.city, 100),
    passengerService: cleanEnum(value.passengerService, passengerServices, 'unconfirmed'),
    sourceUrls,
    terminals,
  };
}

/** Parses the agent's final JSON answer. Returns a reason instead of throwing. */
export function parseTerminalListReport(text: string): TerminalListParseResult {
  let value = extractJsonObject(text);
  let truncated = false;
  if (!isRecord(value)) {
    const salvaged = salvageAirports(text);
    if (!salvaged || salvaged.length === 0) {
      return { ok: false, reason: 'The agent answer did not contain a readable JSON report.' };
    }
    value = { airports: salvaged, coverage: 'partial' };
    truncated = true;
  }
  if (!isRecord(value) || !Array.isArray(value.airports)) {
    return { ok: false, reason: 'The agent report has no airports list.' };
  }

  const dropped: string[] = [];
  const airports: ReportedAirport[] = [];
  for (const raw of value.airports.slice(0, MAX_AIRPORTS)) {
    const airport = parseAirport(raw, dropped);
    if (airport) airports.push(airport);
  }

  const exclusions = (Array.isArray(value.exclusions) ? value.exclusions : [])
    .slice(0, 30)
    .flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const name = cleanText(entry.name, 200);
      return name ? [{ name, reason: cleanText(entry.reason, 200) ?? 'No reason given' }] : [];
    });
  const limitations = (Array.isArray(value.limitations) ? value.limitations : [])
    .slice(0, 10)
    .flatMap((entry) => {
      const text = cleanText(entry, 300);
      return text ? [text] : [];
    });
  if (truncated) {
    limitations.unshift(
      `The agent answer was cut off by its output limit; ${String(airports.length)} complete airport(s) were recovered. Run the same area again to continue.`
    );
  }

  return {
    ok: true,
    report: {
      scope: cleanText(value.scope, 200) ?? 'Unspecified scope',
      coverage: value.coverage === 'complete-for-request' ? 'complete-for-request' : 'partial',
      airports,
      exclusions,
      limitations,
      dropped,
    },
  };
}

// ---------------------------------------------------------------------------
// Deduplication against the register and the pending review queue.
// ---------------------------------------------------------------------------

export function normalizeTerminalName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '');
  const short = /^t ?(\d+)$/.exec(base);
  return short ? `terminal ${short[1] ?? ''}` : base;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function airportKeys(airport: {
  iataCode?: string | null;
  name: string;
  country: string;
}): string[] {
  const keys = [`name:${normalizeName(airport.name)}|${normalizeName(airport.country)}`];
  if (airport.iataCode) keys.push(`iata:${airport.iataCode.toUpperCase()}`);
  return keys;
}

export interface ExistingAirport {
  id: string;
  name: string;
  iataCode?: string | null;
  country: string;
  terminals: { name: string; terminalStatus: TerminalStatus }[];
}

export interface PendingProposalKey {
  airportName: string;
  iataCode?: string | null;
  country: string;
  terminalName?: string | null;
}

export type ProposalDraft = Omit<
  TerminalProposalRecord,
  'id' | 'runId' | 'region' | 'reviewStatus' | 'reviewNote' | 'reviewedBy' | 'reviewedAt' | 'createdAt'
>;

export interface ProposalPlan {
  proposals: ProposalDraft[];
  skipped: number;
}

export const joinSourceUrls = (urls: readonly string[]): string => urls.join('\n');
export const splitSourceUrls = (value: string | null | undefined): string[] =>
  (value ?? '').split('\n').map((url) => url.trim()).filter(Boolean);

/**
 * Turns a parsed report into review-queue drafts, skipping anything already in
 * the register (same status) or already waiting for review.
 */
export function planProposals(
  report: TerminalListReport,
  existing: readonly ExistingAirport[],
  pending: readonly PendingProposalKey[]
): ProposalPlan {
  const existingByKey = new Map<string, ExistingAirport>();
  for (const airport of existing) {
    for (const key of airportKeys(airport)) existingByKey.set(key, airport);
  }
  const pendingKeys = new Set<string>();
  for (const proposal of pending) {
    const terminalKey = normalizeTerminalName(proposal.terminalName ?? '');
    for (const key of airportKeys({ ...proposal, name: proposal.airportName })) {
      pendingKeys.add(`${key}#${terminalKey}`);
    }
  }
  const isPending = (keys: string[], terminalName: string | null) => {
    const terminalKey = normalizeTerminalName(terminalName ?? '');
    return keys.some((key) => pendingKeys.has(`${key}#${terminalKey}`));
  };

  const proposals: ProposalDraft[] = [];
  let skipped = 0;
  for (const airport of report.airports) {
    const keys = airportKeys(airport);
    const match = keys.map((key) => existingByKey.get(key)).find(Boolean);
    const base = {
      airportName: airport.name,
      iataCode: airport.iataCode,
      icaoCode: airport.icaoCode,
      country: airport.country,
      city: airport.city,
      passengerService: airport.passengerService,
      airportSourceUrls: joinSourceUrls(airport.sourceUrls),
    };

    if (airport.terminals.length === 0) {
      if (match || isPending(keys, null)) {
        skipped++;
      } else {
        proposals.push({
          ...base,
          kind: 'new-airport',
          terminalName: null,
          terminalStatus: 'unconfirmed',
          terminalNotes: null,
          terminalSourceUrls: null,
        });
      }
      continue;
    }

    for (const terminal of airport.terminals) {
      if (isPending(keys, terminal.name)) {
        skipped++;
        continue;
      }
      let kind: ProposalKind = 'new-airport';
      if (match) {
        const known = match.terminals.find(
          (t) => normalizeTerminalName(t.name) === normalizeTerminalName(terminal.name)
        );
        if (!known) {
          kind = 'new-terminal';
        } else if (
          known.terminalStatus !== terminal.terminalStatus &&
          terminal.terminalStatus !== 'unconfirmed'
        ) {
          kind = 'status-change';
        } else {
          skipped++;
          continue;
        }
      }
      proposals.push({
        ...base,
        kind,
        terminalName: terminal.name,
        terminalStatus: terminal.terminalStatus,
        terminalNotes: terminal.notes,
        terminalSourceUrls: joinSourceUrls(terminal.sourceUrls),
      });
    }
  }
  return { proposals, skipped };
}

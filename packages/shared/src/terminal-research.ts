export const developmentCategories = [
  'procurement', 'development', 'contracts', 'operations', 'passengers', 'commercial',
] as const;
export type DevelopmentCategory = (typeof developmentCategories)[number];
export type ResearchStatus = 'starting' | 'running' | 'completed' | 'partial' | 'failed';

export interface DevelopmentSource {
  title: string;
  url: string;
  publishedDate: string | null;
}

export interface TerminalDevelopment {
  key: string;
  title: string;
  category: DevelopmentCategory;
  scope: 'terminal' | 'airport-wide' | 'uncertain';
  evidence: 'source-backed' | 'inference' | 'unverified';
  summary: string;
  businessRelevance: string;
  eventDate: string | null;
  sources: DevelopmentSource[];
}

export interface TerminalResearchReport {
  iataCode: string;
  terminalKey: string;
  summary: string;
  coverage: 'complete' | 'partial' | 'no-sources';
  findings: TerminalDevelopment[];
  limitations: string[];
}

export interface TerminalResearchRunRecord {
  id: string;
  terminal_id: string;
  activeKey: string;
  airportName: string;
  iataCode: string;
  terminalName: string;
  terminalKey: string;
  requestedAt: string;
  completedAt: string;
  since: string;
  status: ResearchStatus;
  responseId: string;
  step: number;
  agentVersion: string;
  reportJson: string;
  reportPart02: string;
  reportPart03: string;
  reportPart04: string;
  reportPart05: string;
  reportPart06: string;
  reportPart07: string;
  reportPart08: string;
  reportPart09: string;
  reportPart10: string;
  reportPart11: string;
  reportPart12: string;
  reportPart13: string;
  reportPart14: string;
  reportPart15: string;
  errorMessage: string;
}

export const MAX_RESEARCH_REPORT_CHARS = 60_000;
export const reportPartFields = [
  'reportJson', 'reportPart02', 'reportPart03', 'reportPart04', 'reportPart05',
  'reportPart06', 'reportPart07', 'reportPart08', 'reportPart09', 'reportPart10',
  'reportPart11', 'reportPart12', 'reportPart13', 'reportPart14', 'reportPart15',
] as const;
export type ReportParts = Pick<TerminalResearchRunRecord, typeof reportPartFields[number]>;
export function encodeResearchReport(value: string): ReportParts {
  if (value.length > MAX_RESEARCH_REPORT_CHARS) throw new ResearchReportError('The research report is too large to save safely.');
  return {
    reportJson: value.slice(0, 4000), reportPart02: value.slice(4000, 8000),
    reportPart03: value.slice(8000, 12000), reportPart04: value.slice(12000, 16000),
    reportPart05: value.slice(16000, 20000), reportPart06: value.slice(20000, 24000),
    reportPart07: value.slice(24000, 28000), reportPart08: value.slice(28000, 32000),
    reportPart09: value.slice(32000, 36000), reportPart10: value.slice(36000, 40000),
    reportPart11: value.slice(40000, 44000), reportPart12: value.slice(44000, 48000),
    reportPart13: value.slice(48000, 52000), reportPart14: value.slice(52000, 56000),
    reportPart15: value.slice(56000, 60000),
  };
}
export function decodeResearchReport(value: ReportParts): string {
  return reportPartFields.map((key) => value[key]).join('');
}
export const researchRunFields = [
  'id', 'terminal_id', 'activeKey', 'airportName', 'iataCode', 'terminalName',
  'terminalKey', 'requestedAt', 'completedAt', 'since', 'status', 'responseId',
  'step', 'agentVersion', ...reportPartFields, 'errorMessage',
] as const;

export class ResearchReportError extends Error {
  override name = 'ResearchReportError';
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ResearchReportError('The research report contains an invalid object.');
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new ResearchReportError('The research report has a missing or oversized text field.');
  }
  return value.trim();
}

function date(value: unknown): string | null {
  if (value === null) return null;
  const result = text(value, 10);
  const parsed = new Date(`${result}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== result) {
    throw new ResearchReportError('The research report contains an invalid date.');
  }
  return result;
}

function choice<T extends string>(value: unknown, values: readonly T[]): T {
  if (typeof value !== 'string' || !values.includes(value as T)) {
    throw new ResearchReportError('The research report contains an unsupported classification.');
  }
  return value as T;
}

export function parseTerminalResearchReport(
  reportText: string,
  expected: { iataCode: string; terminalKey: string }
): TerminalResearchReport {
  if (reportText.length > MAX_RESEARCH_REPORT_CHARS) {
    throw new ResearchReportError('The research report is too large to save safely.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(reportText) as unknown;
  } catch {
    throw new ResearchReportError('The research report is not valid JSON.');
  }
  const report = object(parsed);
  if (report.iataCode !== expected.iataCode || report.terminalKey !== expected.terminalKey) {
    throw new ResearchReportError('The research report does not match the selected terminal.');
  }
  if (!Array.isArray(report.findings) || report.findings.length > 20 ||
      !Array.isArray(report.limitations) || report.limitations.length > 10) {
    throw new ResearchReportError('The research report has an invalid findings or limitations list.');
  }
  const keys = new Set<string>();
  const findings: TerminalDevelopment[] = report.findings.map((value: unknown) => {
    const finding = object(value);
    const key = text(finding.key, 160);
    if (keys.has(key)) throw new ResearchReportError('The research report repeats a development identifier.');
    keys.add(key);
    if (!Array.isArray(finding.sources) || !finding.sources.length || finding.sources.length > 5) {
      throw new ResearchReportError('Every development needs one to five source links.');
    }
    return {
      key,
      title: text(finding.title, 250),
      category: choice(finding.category, developmentCategories),
      scope: choice(finding.scope, ['terminal', 'airport-wide', 'uncertain']),
      evidence: choice(finding.evidence, ['source-backed', 'inference', 'unverified']),
      summary: text(finding.summary, 3000),
      businessRelevance: text(finding.businessRelevance, 1500),
      eventDate: date(finding.eventDate),
      sources: finding.sources.map((source: unknown) => {
        const item = object(source);
        let url: URL;
        try {
          url = new URL(text(item.url, 2000));
        } catch {
          throw new ResearchReportError('The research report contains an invalid source link.');
        }
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
          throw new ResearchReportError('The research report contains an unsafe source link.');
        }
        return {
          title: text(item.title, 250),
          url: url.href,
          publishedDate: date(item.publishedDate),
        };
      }),
    };
  });
  const coverage = choice(report.coverage, ['complete', 'partial', 'no-sources']);
  if (coverage === 'no-sources' && findings.length) {
    throw new ResearchReportError('A report without sources cannot contain developments.');
  }
  const limitations = report.limitations.map((value: unknown) => text(value, 1000));
  if (coverage !== 'complete' && !limitations.length) {
    throw new ResearchReportError('Incomplete research must explain its limitations.');
  }
  return {
    ...expected,
    summary: text(report.summary, 3000),
    coverage,
    findings,
    limitations,
  };
}

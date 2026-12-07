import { describe, expect, it } from 'vitest';
import { parseTerminalResearchReport, encodeResearchReport, decodeResearchReport, type TerminalResearchReport } from '@rayfin-app/shared';
import type { SavedTerminalResearch } from '@/services/terminal-research.service';
import { latestDevelopments } from './terminal-research';

const target = { iataCode: 'LHR', terminalKey: 'LHR|5' };
const report: TerminalResearchReport = {
  ...target, summary: 'A sourced terminal development.', coverage: 'complete', limitations: [],
  findings: [{
    key: 't5-project', title: 'Terminal project', category: 'development', scope: 'terminal',
    evidence: 'source-backed', summary: 'A terminal project is under way.',
    businessRelevance: 'Potential change to passenger-facing operations.', eventDate: null,
    sources: [{ title: 'Airport announcement', url: 'https://example.org/project', publishedDate: '2026-12-01' }],
  }],
};

export function savedRun(id: string, requestedAt: string, output = report): SavedTerminalResearch {
  return {
    ...target, id, requestedAt, terminal_id: 't5', activeKey: id, airportName: 'Heathrow',
    terminalName: '5', completedAt: requestedAt, since: '2025-12-01T00:00:00Z',
    status: 'completed', responseId: 'resp_example', step: 0, agentVersion: '7',
    ...encodeResearchReport(JSON.stringify(output)), errorMessage: '', report: output,
  };
}

describe('terminal research validation and history', () => {
  it('round-trips full reports across SQL text parts without truncation', () => {
    const text = 'x'.repeat(60_000);
    const parts = encodeResearchReport(text);
    expect(Object.values(parts).every((part) => part.length <= 4000)).toBe(true);
    expect(decodeResearchReport(parts)).toBe(text);
    expect(() => encodeResearchReport(`${text}x`)).toThrow(/too large/);
  });
  it('rejects wrong-terminal reports, missing sources, unsafe links and invalid dates', () => {
    expect(() => parseTerminalResearchReport(JSON.stringify({ ...report, terminalKey: 'LHR|2' }), target)).toThrow(/selected terminal/);
    for (const sources of [
      [],
      [{ title: 'Bad URL', url: 'javascript:alert(1)', publishedDate: null }],
      [{ title: 'Invalid date', url: 'https://example.org', publishedDate: '2026-02-30' }],
    ]) {
      expect(() => parseTerminalResearchReport(JSON.stringify({
        ...report, findings: [{ ...report.findings[0], sources }],
      }), target)).toThrow();
    }
  });

  it('accepts honest no-change research but requires limitations on incomplete coverage', () => {
    const empty = { ...report, summary: 'No new developments found in the searched sources.', findings: [] };
    expect(parseTerminalResearchReport(JSON.stringify(empty), target).findings).toEqual([]);
    expect(() => parseTerminalResearchReport(JSON.stringify({ ...empty, coverage: 'no-sources' }), target)).toThrow(/limitations/);
    expect(parseTerminalResearchReport(JSON.stringify({
      ...empty, coverage: 'no-sources', limitations: ['Search was unavailable.'],
    }), target).coverage).toBe('no-sources');
  });

  it('retains yesterday’s developments after a no-change run today and preserves previous snapshots', () => {
    const yesterday = savedRun('old', '2026-12-06T10:00:00Z');
    const today = savedRun('new', '2026-12-07T10:00:00Z', { ...report, findings: [] });
    expect(latestDevelopments([today, yesterday])[0].run.id).toBe('old');
    const changed = savedRun('changed', '2026-12-07T11:00:00Z', {
      ...report, findings: [{ ...report.findings[0], summary: 'The project has reached a new milestone.' }],
    });
    expect(latestDevelopments([changed, yesterday])[0]).toMatchObject({ run: { id: 'changed' }, change: 'updated' });
    expect(yesterday.report?.findings[0].summary).toBe('A terminal project is under way.');
    expect(latestDevelopments([savedRun('same', '2026-12-07T12:00:00Z'), yesterday])[0].run.id).toBe('old');
  });
});

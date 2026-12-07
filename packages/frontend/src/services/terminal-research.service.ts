import {
  parseTerminalResearchReport,
  researchRunFields,
  decodeResearchReport,
  type TerminalResearchReport,
  type TerminalResearchRunRecord,
} from '@rayfin-app/shared';
import { getRayfinClient } from '@/lib/rayfin-client';
import type { TerminalSelection } from '@/lib/airport-database';

export interface SavedTerminalResearch extends TerminalResearchRunRecord {
  report: TerminalResearchReport | null;
}

export async function loadTerminalResearch(terminalId: string): Promise<SavedTerminalResearch[]> {
  const client = await getRayfinClient();
  const query = client.data.TerminalResearchRun.select([...researchRunFields])
    .where({ terminal_id: { eq: terminalId } }).orderBy({ requestedAt: 'desc' });
  const runs: SavedTerminalResearch[] = [];
  let cursor: string | undefined;
  do {
    const pageQuery = query.first(50);
    const page = await (cursor ? pageQuery.after(cursor) : pageQuery).executePaginated();
    runs.push(...page.items.map((run) => ({
      ...run,
      requestedAt: new Date(run.requestedAt).toISOString(),
      report: run.reportJson ? parseTerminalResearchReport(decodeResearchReport(run), run) : null,
    })));
    if (page.hasNextPage && !page.endCursor) throw new Error('The research history returned no next-page cursor.');
    cursor = page.hasNextPage ? page.endCursor ?? undefined : undefined;
  } while (cursor);
  return runs;
}

export async function startTerminalResearch(selection: TerminalSelection): Promise<void> {
  const client = await getRayfinClient();
  const result = await client.functions.startTerminalResearch.invoke({
    region: selection.airport.region,
    area: selection.terminal.terminalKey,
    skipCodes: '',
  });
  if (!result.ok) throw new Error(result.message);
}

export async function checkTerminalResearch(run: Pick<SavedTerminalResearch, 'id' | 'step'>): Promise<'running' | 'answered'> {
  const client = await getRayfinClient();
  const result = await client.functions.advanceTerminalResearch.invoke({
    responseId: run.id,
    step: run.step,
  });
  if (!result.ok) throw new Error(result.message);
  return result.state;
}

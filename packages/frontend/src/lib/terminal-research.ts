import type { TerminalDevelopment } from '@rayfin-app/shared';
import type { SavedTerminalResearch } from '@/services/terminal-research.service';

export interface LatestDevelopment {
  finding: TerminalDevelopment;
  run: SavedTerminalResearch;
  change: 'new' | 'updated';
}

export function latestDevelopments(history: readonly SavedTerminalResearch[]): LatestDevelopment[] {
  const result = new Map<string, LatestDevelopment>();
  for (const run of [...history].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt))) {
    for (const finding of run.report?.findings ?? []) {
      const previous = result.get(finding.key);
      if (previous && JSON.stringify(previous.finding) === JSON.stringify(finding)) continue;
      result.set(finding.key, { finding, run, change: result.has(finding.key) ? 'updated' : 'new' });
    }
  }
  return [...result.values()].sort((a, b) => {
    const recent = b.run.requestedAt.localeCompare(a.run.requestedAt);
    if (recent) return recent;
    return Number(b.finding.category === 'procurement') - Number(a.finding.category === 'procurement');
  });
}

export function researchDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(value));
}

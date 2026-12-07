import { trafficTypeLabels, type TerminalRecord } from '@rayfin-app/shared';

import { terminalTraffic } from '../lib/airport-database';

export function TrafficBadges({ terminal }: { terminal: TerminalRecord }) {
  return (
    <span className="flex flex-wrap gap-100">
      {terminalTraffic(terminal).map((type) => (
        <span className="rounded-sm border border-border bg-muted px-200 text-100 text-foreground" key={type}>
          {trafficTypeLabels[type]}
        </span>
      ))}
    </span>
  );
}

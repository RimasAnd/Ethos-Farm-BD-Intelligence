import {
  authenticated,
  date,
  entity,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

/**
 * An unverified airport or terminal proposed by the research agent. It only
 * reaches the Airport / Terminal register after a human approves it.
 */
@entity()
@authenticated('*')
export class TerminalProposal {
  @uuid() id!: string;
  @text({ max: 64 }) runId!: string;
  @set('europe', 'united-states', 'worldwide')
  region!: 'europe' | 'united-states' | 'worldwide';
  @set('new-airport', 'new-terminal', 'status-change')
  kind!: 'new-airport' | 'new-terminal' | 'status-change';
  @text({ min: 1, max: 200 }) airportName!: string;
  @text({ optional: true, max: 3 }) iataCode?: string | null;
  @text({ optional: true, max: 4 }) icaoCode?: string | null;
  @text({ min: 1, max: 100 }) country!: string;
  @text({ optional: true, max: 100 }) city?: string | null;
  @set('domestic', 'international', 'both', 'unconfirmed')
  passengerService!: 'domestic' | 'international' | 'both' | 'unconfirmed';
  @text({ max: 1000 }) airportSourceUrls!: string;
  @text({ optional: true, max: 120 }) terminalName?: string | null;
  @set('operational', 'under-construction', 'closed', 'unconfirmed')
  terminalStatus!: 'operational' | 'under-construction' | 'closed' | 'unconfirmed';
  @text({ optional: true, max: 300 }) terminalNotes?: string | null;
  @text({ optional: true, max: 1000 }) terminalSourceUrls?: string | null;
  @set('pending', 'approved', 'rejected')
  reviewStatus!: 'pending' | 'approved' | 'rejected';
  @text({ optional: true, max: 500 }) reviewNote?: string | null;
  @text({ optional: true, max: 200 }) reviewedBy?: string | null;
  @date({ optional: true }) reviewedAt?: Date | null;
  @date() createdAt!: Date;
}

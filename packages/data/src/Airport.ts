import {
  authenticated,
  date,
  entity,
  many,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

import { Terminal } from './Terminal.js';

/**
 * A commercial passenger airport in the human-approved master register.
 * Shared by every signed-in team member; rows are only created when a
 * reviewer approves a research proposal.
 */
@entity()
@authenticated('*')
export class Airport {
  @uuid() id!: string;
  @text({ min: 1, max: 200 }) name!: string;
  @text({ optional: true, max: 3 }) iataCode?: string | null;
  @text({ optional: true, max: 4 }) icaoCode?: string | null;
  @text({ min: 1, max: 100 }) country!: string;
  @text({ optional: true, max: 100 }) city?: string | null;
  @set('europe', 'united-states', 'worldwide')
  region!: 'europe' | 'united-states' | 'worldwide';
  @set('domestic', 'international', 'both', 'unconfirmed')
  passengerService!: 'domestic' | 'international' | 'both' | 'unconfirmed';
  @text({ max: 1000 }) sourceUrls!: string;
  @text({ max: 200 }) approvedBy!: string;
  @date() approvedAt!: Date;
  @date() updatedAt!: Date;
  @many(() => Terminal) terminals?: Terminal[];
}

import { authenticated, date, entity, int, one, set, text, uuid } from '@microsoft/rayfin-core';
import { Airport } from './Airport.js';

@entity()
@authenticated('*')
export class TenderNotice {
  @uuid() id!: string;
  @text({ max: 64, unique: true }) noticeKey!: string;
  @uuid() airport_id!: string;
  @one(() => Airport) airport!: Airport;
  @text({ max: 200 }) airportName!: string;
  @text({ max: 3 }) iataCode!: string;
  @text({ max: 250 }) title!: string;
  @text({ max: 250 }) buyer!: string;
  @text({ max: 160 }) reference!: string;
  @set('open', 'upcoming') stage!: 'open' | 'upcoming';
  @set('terminal', 'airport-wide') scope!: 'terminal' | 'airport-wide';
  @text({ max: 4000 }) terminalIdsJson!: string;
  @text({ max: 100 }) verticalsJson!: string;
  @text({ max: 2000 }) sourceUrl!: string;
  @text({ max: 10 }) publishedDate!: string;
  @text({ max: 10 }) submissionDeadline!: string;
  @text({ max: 10 }) contractStartDate!: string;
  @text({ max: 10 }) contractEndDate!: string;
  @int({ optional: true }) relevanceScore?: number;
  @date() firstSeenAt!: Date;
  @date() lastCheckedAt!: Date;
  @uuid() lastRunId!: string;
  @text({ max: 4000 }) detailJson!: string;
  @text({ max: 4000 }) detailPart02!: string;
  @text({ max: 4000 }) detailPart03!: string;
}

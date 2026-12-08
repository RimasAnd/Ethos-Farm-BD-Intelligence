import { authenticated, date, entity, set, text, uuid } from '@microsoft/rayfin-core';
import type { TenderLeadStatus } from '@rayfin-app/shared';

/** A user's decision on an unconfirmed procurement lead, keyed by airport and normalized source URL. */
@entity()
@authenticated('*')
export class TenderLead {
  @uuid() id!: string;
  @text({ min: 1, max: 64, unique: true }) leadKey!: string;
  @uuid() airport_id!: string;
  @text({ max: 3 }) iataCode!: string;
  @text({ max: 200 }) airportName!: string;
  @uuid() sourceRunId!: string;
  @text({ min: 1, max: 250 }) title!: string;
  @text({ min: 1, max: 2000 }) sourceUrl!: string;
  @text({ max: 1000 }) reason!: string;
  @set('dismissed', 'verifying') status!: TenderLeadStatus;
  @text({ max: 36 }) verificationRunId!: string;
  @date() updatedAt!: Date;
  @text({ max: 320 }) updatedBy!: string;
}

import { authenticated, date, entity, set, text, uuid } from '@microsoft/rayfin-core';
import type { TenderPursuitStatus } from '@rayfin-app/shared';

@entity()
@authenticated('*')
export class TenderTracking {
  @uuid() id!: string;
  @text({ min: 1, max: 64, unique: true }) noticeKey!: string;
  @set('new', 'reviewing', 'pursuing', 'bid-submitted', 'won', 'lost', 'not-pursuing') status!: TenderPursuitStatus;
  @date() updatedAt!: Date;
  @text({ max: 320 }) updatedBy!: string;
}

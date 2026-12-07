import { authenticated, date, entity, text, uuid } from '@microsoft/rayfin-core';

@entity()
@authenticated('*')
export class TenderSearchStep {
  @uuid() id!: string;
  @text({ max: 100, unique: true }) operationKey!: string;
  @text({ max: 140 }) responseId!: string;
  @date() createdAt!: Date;
}

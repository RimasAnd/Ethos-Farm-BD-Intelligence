import { authenticated, date, entity, text, uuid } from '@microsoft/rayfin-core';

@entity()
@authenticated('*')
export class TenderNote {
  @uuid() id!: string;
  @text({ min: 1, max: 64 }) noticeKey!: string;
  @text({ min: 1, max: 4000 }) body!: string;
  @text({ max: 320 }) author!: string;
  @date() createdAt!: Date;
}

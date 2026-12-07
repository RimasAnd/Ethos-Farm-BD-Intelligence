import { authenticated, date, entity, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@authenticated('*')
export class CompanyKnowledgeEntry {
  @uuid() id!: string;
  @text({ min: 1, max: 160, unique: true }) entryKey!: string;
  @set('experience', 'learning', 'innovation', 'people') vertical!: 'experience' | 'learning' | 'innovation' | 'people';
  @set('capability', 'keywords', 'exclusion', 'case-study') kind!: 'capability' | 'keywords' | 'exclusion' | 'case-study';
  @text({ min: 1, max: 200 }) title!: string;
  @text({ min: 1, max: 4000 }) details!: string;
  @text({ max: 2000 }) sourceUrl!: string;
  @text({ max: 40 }) sourceCheckedOn!: string;
  @set('draft', 'approved') status!: 'draft' | 'approved';
  @date() updatedAt!: Date;
}

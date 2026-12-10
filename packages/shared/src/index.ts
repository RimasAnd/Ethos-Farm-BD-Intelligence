import type { AirportRecord, TerminalRecord } from './airport-database.js';
import type { TerminalResearchRunRecord } from './terminal-research.js';
import type { CompanyKnowledgeEntryRecord } from './company-knowledge.js';
import type { TenderPortalRecord } from './tender-portals.js';
import type {
  TenderLeadRecord, TenderNoteRecord, TenderNoticeRecord, TenderSearchRunRecord, TenderSearchStepRecord, TenderTrackingRecord,
} from './tenders.js';

/** Must stay in step with `schema` in `@rayfin-app/data`. */
export type UniversalAppSchema = {
  Airport: AirportRecord;
  Terminal: TerminalRecord;
  TerminalResearchRun: TerminalResearchRunRecord;
  CompanyKnowledgeEntry: CompanyKnowledgeEntryRecord;
  TenderSearchRun: TenderSearchRunRecord;
  TenderNotice: TenderNoticeRecord;
  TenderSearchStep: TenderSearchStepRecord;
  TenderTracking: TenderTrackingRecord;
  TenderNote: TenderNoteRecord;
  TenderLead: TenderLeadRecord;
  TenderPortal: TenderPortalRecord;
};

export * from './terminal-research.js';
export * from './company-knowledge.js';
export * from './tenders.js';
export * from './tender-portals.js';

export const commercialVerticals = [
  {
    id: 'experience',
    name: 'Customer & Employee Experience Consultancy',
    description:
      'Customer, employee and passenger experience strategy and improvement.',
    services: [
      'Customer experience strategy',
      'Employee experience strategy',
      'Passenger experience improvement',
      'Customer journey mapping',
      'Customer research and benchmarking',
      'Mystery shopping',
      'Service standards and transformation',
    ],
  },
  {
    id: 'people',
    name: 'People Solutions & Managed Services',
    description:
      'Recruitment, staffing and outsourced customer-facing operations.',
    services: [
      'Recruitment and staffing',
      'Airport customer service teams',
      'Passenger assistance',
      'Outsourced customer-facing operations',
      'Brand ambassadors',
      'Workforce management and engagement',
    ],
  },
  {
    id: 'learning',
    name: 'Learning & Development',
    description: 'Learning, leadership and culture programmes.',
    services: [
      'Customer service training',
      'Leadership development',
      'Bespoke training programmes',
      'Organisational culture',
      'Digital learning',
      'Gamification and immersive learning',
    ],
  },
  {
    id: 'innovation',
    name: 'Innovation, Data & Insights',
    description: 'Data, intelligence and digital solutions.',
    services: [
      'CXCI customer experience intelligence platform',
      'Customer feedback and survey solutions',
      'Passenger experience analytics',
      'Artificial intelligence',
      'Operational intelligence',
      'Reporting and dashboards',
      'Data engineering',
      'Software development and automation',
    ],
  },
] as const;

export type CommercialVerticalId = (typeof commercialVerticals)[number]['id'];

export type TenderStatus = 'Open' | 'Upcoming' | 'Closed';
export type ProcurementStage =
  | 'Discovery'
  | 'Planned'
  | 'Published'
  | 'Qualification'
  | 'Submission'
  | 'Award';
export type BidDecision = 'Undecided' | 'Bid' | 'No bid';
export type VerificationStatus = 'Unverified demo';

export interface TenderRecord {
  id: string;
  title: string;
  contractingOrganisation: string;
  country: string;
  region: string;
  airport: string;
  terminal: string;
  verticals: CommercialVerticalId[];
  procurementStage: ProcurementStage;
  publicationDate: string;
  submissionDeadline: string;
  contractValue: number | undefined;
  currency: string | undefined;
  relevanceScore: number;
  status: TenderStatus;
  verificationStatus: VerificationStatus;
  originalNoticeUrl: string | undefined;
  documentLinks: { label: string; url: string }[];
  portalAccessRequirements: string;
  isShortlisted: boolean;
  bidDecision: BidDecision;
}

export type OpportunityStatus =
  | 'New'
  | 'Under review'
  | 'Qualified'
  | 'Pursuing'
  | 'Bidding'
  | 'Won'
  | 'Lost'
  | 'Watchlist'
  | 'Rejected';
export type OpportunityPriority = 'High' | 'Medium' | 'Low';

export interface OpportunityRecord {
  id: string;
  title: string;
  airport: string;
  terminal: string;
  verticals: CommercialVerticalId[];
  status: OpportunityStatus;
  priority: OpportunityPriority;
  owner: string;
  notes: string;
  evidence: string[];
}

export type SourceMonitoringStatus =
  | 'Not connected'
  | 'Connection error'
  | 'Checked - no opportunities'
  | 'Checked - opportunities found';

export interface ProcurementSourceRecord {
  id: string;
  name: string;
  countryOrRegion: string;
  portalUrl: string | undefined;
  tenderListingUrl: string | undefined;
  supplierRegistrationUrl: string | undefined;
  apiAvailability: string;
  authenticationRequirements: string;
  monitoringFrequency: string;
  lastSuccessfulCheck: string | undefined;
  status: SourceMonitoringStatus;
  discoveredTenderCount: number | undefined;
  monitoringErrors: string;
}

export interface CompanyKnowledge {
  companyName: string;
  profileSummary: string;
  deliveryRegions: string;
  verticals: {
    id: string;
    name: string;
    description: string;
    services: string[];
  }[];
  procurementKeywords: string[];
  commercialExclusions: string[];
  credentials: string[];
  caseStudies: string[];
  assessmentRules: string[];
}

export type DevelopmentType =
  | 'New airport'
  | 'New terminal'
  | 'Expansion'
  | 'Refurbishment'
  | 'Privatisation'
  | 'Operational readiness';

export interface AirportDevelopmentRecord {
  id: string;
  title: string;
  airportId: string;
  terminalId: string | undefined;
  developmentType: DevelopmentType;
  status: 'Planned' | 'Under construction' | 'Completed' | 'Unverified';
  expectedDate: string | undefined;
  sourceUrl: string | undefined;
  verificationStatus: VerificationStatus;
}

export interface CompetitorContractRecord {
  id: string;
  competitorName: string;
  airportId: string;
  terminalId: string | undefined;
  serviceDescription: string;
  contractValue: number | undefined;
  currency: string | undefined;
  awardedDate: string | undefined;
  expiryDate: string | undefined;
  sourceUrl: string | undefined;
  verificationStatus: VerificationStatus;
}

export interface AgentConfiguration {
  id: string;
  name: string;
  purpose: string;
  instructions: string;
  modelConfiguration: string;
  enabled: boolean;
  schedule: string | undefined;
  lastExecutionAt: string | undefined;
  lastExecutionStatus: 'Not run' | 'Running' | 'Succeeded' | 'Failed';
  tokenUsage: number | undefined;
  estimatedCost: number | undefined;
  errorLog: string | undefined;
}

export * from './airport-database.js';

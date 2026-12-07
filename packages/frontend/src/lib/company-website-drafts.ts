import type { CompanyKnowledgeEntryRecord, KnowledgeInput } from '@rayfin-app/shared';

type WebsiteDraft = KnowledgeInput & Pick<CompanyKnowledgeEntryRecord, 'entryKey' | 'sourceCheckedOn'>;
const checkedOn = '2026-12-07';
const serviceUrl = (slug: string) => `https://ethosfarm.com/our-services/${slug}`;
const caseUrl = (slug: string) => `https://ethosfarm.com/clients/${slug}`;
const profiles = [
  {
    vertical: 'experience', slug: 'customer-employee-experience-cx-ex-consultancy',
    details: 'CX and EX strategies; service standards; customer journey mapping workshops; mystery shop audits; voice of the customer and employee; CX project management; benchmarking and measurement; governance frameworks; innovation workshops; real-time data and insights.',
    keywords: 'Customer experience strategy\nEmployee experience\nService standards\nCustomer journey mapping\nMystery shopping\nVoice of the customer\nCX benchmarking',
    caseTitle: 'Westfield: CX strategy and service standards',
    caseSlug: 'elevating-customer-experience-standards-to-new-heights',
    caseDetails: 'Ethos Farm describes co-creating a CX strategy and roadmap, service standards and operating procedures for Westfield London and Westfield Stratford City, alongside guest services, employee experience, training and technology. Website-reported experience; not evidence of eligibility for a new bid.',
  },
  {
    vertical: 'learning', slug: 'learning',
    details: 'Customised learning content; service and behaviours training; leadership and skills development; culture change; eLearning and learning management systems; classroom delivery; immersive learning, gamification and VR; instructional design and learner lifecycle support.',
    keywords: 'Customer service training\nLeadership development\nBespoke learning\nLearning management system\nE-learning\nTrain the trainer\nImmersive learning',
    caseTitle: 'V&A: visitor experience standards and learning',
    caseSlug: 'creating-visitor-experience-standards',
    caseDetails: 'Ethos Farm reports co-creating visitor experience standards with V&A colleagues, partners and volunteers, designing interactive front-line training, delivering train-the-trainer sessions and service-standard champion training. Website-reported experience; current delivery scope requires confirmation.',
  },
  {
    vertical: 'innovation', slug: 'innovation-data-insights',
    details: 'CX data analysis and reporting; sector benchmarking; surveys and campaign management; guest satisfaction scoring; customer sentiment and comment-topic analysis; guest service apps; data integration and dashboards; software supporting customer-facing operations.',
    keywords: 'Customer sentiment analysis\nCX analytics\nCustomer feedback surveys\nGuest satisfaction\nData integration\nBusiness intelligence dashboards\nGuest services software',
    caseTitle: 'LaGuardia Terminal B: data intelligence',
    caseSlug: 'optimising-data-for-actionable-insights',
    caseDetails: 'Ethos Farm describes a data intelligence programme for LaGuardia Gateway Partners at Terminal B, including customer feedback surveys, integrated BI analysis, mystery and CX performance audits, tailored reporting and third-party data integration. This case is specific to Terminal B, not every LaGuardia terminal.',
  },
  {
    vertical: 'people', slug: 'people-solutions',
    details: 'Target operating models; recruitment and onboarding; brand ambassadors; outsourced customer-facing workforces; short-term customer campaigns; contact centre and helpdesk support; employee engagement, performance, reward and recognition; communications and learning support.',
    keywords: 'Passenger service ambassadors\nCustomer-facing staffing\nGuest services\nRecruitment and onboarding\nOutsourced customer service\nContact centre\nWorkforce engagement',
    caseTitle: 'Heathrow Helpers: passenger service teams',
    caseSlug: 'heathrow-helpers',
    caseDetails: 'The Heathrow Helpers case describes recruiting, training and managing customer service colleagues across Heathrow Terminals 2, 3, 4 and 5, with flexible resourcing at passenger touchpoints, service audit apps, digital operating procedures and reward and recognition. Website-reported case history; do not assume current contract status or bid eligibility.',
  },
] as const;

export const companyWebsiteDrafts: WebsiteDraft[] = profiles.flatMap(profile => [
  { vertical: profile.vertical, kind: 'capability', title: 'Services described on our website', details: profile.details, sourceUrl: serviceUrl(profile.slug), entryKey: `website:${profile.vertical}:capability`, sourceCheckedOn: checkedOn },
  { vertical: profile.vertical, kind: 'keywords', title: 'Suggested tender search terms', details: profile.keywords, sourceUrl: serviceUrl(profile.slug), entryKey: `website:${profile.vertical}:keywords`, sourceCheckedOn: checkedOn },
  { vertical: profile.vertical, kind: 'case-study', title: profile.caseTitle, details: profile.caseDetails, sourceUrl: caseUrl(profile.caseSlug), entryKey: `website:${profile.vertical}:case`, sourceCheckedOn: checkedOn },
]);

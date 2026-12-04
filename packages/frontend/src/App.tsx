import { useState } from 'react';

import type {
  AppSection,
  CompanyKnowledge,
  OpportunityRecord,
  TenderRecord,
} from '@rayfin-app/shared';

import { AppShell } from './components/app-shell';
import { CompanyKnowledgePage } from './pages/company-knowledge-page';
import { OpportunitiesPage } from './pages/opportunities-page';
import { OverviewPage } from './pages/overview-page';
import { PlaceholderPage } from './pages/placeholder-page';
import { ProcurementSourcesPage } from './pages/procurement-sources-page';
import { ResearchPage } from './pages/research-page';
import { TendersPage } from './pages/tenders-page';
import {
  demoOpportunities,
  demoProcurementSources,
  demoTenders,
  initialCompanyKnowledge,
} from './services/demo-data.service';

import './app.css';

const sectionTitles: Record<AppSection, string> = {
  overview: 'Overview',
  tenders: 'Tenders & Procurement',
  opportunities: 'Opportunities',
  airports: 'Airport Intelligence',
  developments: 'Developments',
  competitors: 'Competitor Intelligence',
  research: 'AI Research',
  knowledge: 'Company Knowledge',
  sources: 'Procurement Sources',
  agents: 'Agent Management',
};

function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [tenders, setTenders] = useState<TenderRecord[]>(() =>
    demoTenders.map((tender) => ({
      ...tender,
      verticals: [...tender.verticals],
      documentLinks: [...tender.documentLinks],
    }))
  );
  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>(() =>
    demoOpportunities.map((opportunity) => ({
      ...opportunity,
      verticals: [...opportunity.verticals],
      evidence: [...opportunity.evidence],
    }))
  );
  const [companyKnowledge, setCompanyKnowledge] =
    useState<CompanyKnowledge>(initialCompanyKnowledge);

  function updateTender(
    id: string,
    update: Partial<Pick<TenderRecord, 'isShortlisted' | 'bidDecision'>>
  ) {
    setTenders((current) =>
      current.map((tender) => (tender.id === id ? { ...tender, ...update } : tender))
    );
  }

  function updateOpportunity(id: string, update: Partial<OpportunityRecord>) {
    setOpportunities((current) =>
      current.map((opportunity) =>
        opportunity.id === id ? { ...opportunity, ...update } : opportunity
      )
    );
  }

  const page = renderPage();

  function renderPage() {
    switch (activeSection) {
      case 'overview':
        return (
          <OverviewPage
            onNavigateToTenders={() => setActiveSection('tenders')}
            opportunities={opportunities}
            tenders={tenders}
          />
        );
      case 'tenders':
        return <TendersPage onUpdateTender={updateTender} tenders={tenders} />;
      case 'opportunities':
        return (
          <OpportunitiesPage
            onChange={updateOpportunity}
            opportunities={opportunities}
          />
        );
      case 'knowledge':
        return (
          <CompanyKnowledgePage
            knowledge={companyKnowledge}
            onSave={setCompanyKnowledge}
          />
        );
      case 'sources':
        return <ProcurementSourcesPage sources={demoProcurementSources} />;
      case 'research':
        return <ResearchPage />;
      case 'airports':
        return (
          <PlaceholderPage
            capabilities={[
              'Airport and terminal registry with separate owners and operators.',
              'IATA and ICAO identifiers, country, region and passenger volumes where sourced.',
              'Procurement links, associated tenders and commercial developments.',
            ]}
            description="A registry for airport and terminal-level operators, owners and procurement organisations."
            title="Airport Intelligence"
          />
        );
      case 'developments':
        return (
          <PlaceholderPage
            capabilities={[
              'New airports, terminals, expansions and refurbishments.',
              'Privatisation and operational readiness programmes.',
              'Evidence, publication dates and source verification history.',
            ]}
            description="Track verified developments that may create future commercial opportunities."
            title="Developments"
          />
        );
      case 'competitors':
        return (
          <PlaceholderPage
            capabilities={[
              'Competitor profiles and associated airports or terminals.',
              'Awarded contracts, values and known contract expiry dates.',
              'Potential renewals clearly distinguished from verified procurement activity.',
            ]}
            description="Build an evidence-backed view of incumbent suppliers and renewal windows."
            title="Competitor Intelligence"
          />
        );
      case 'agents':
        return (
          <PlaceholderPage
            capabilities={[
              'Agent name, purpose, instructions and model configuration.',
              'Enablement, schedules, executions, outcomes and error logs.',
              'Token usage and estimated costs when available.',
            ]}
            description="Administration surface for future specialist research agents and orchestration."
            title="Agent Management"
          />
        );
    }
  }

  return (
    <AppShell
      activeSection={activeSection}
      onNavigate={setActiveSection}
      title={sectionTitles[activeSection]}
    >
      {page}
    </AppShell>
  );
}

export default App;

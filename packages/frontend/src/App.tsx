import { useMemo, useState } from 'react';
import { AppShell, type AppPage } from './components/app-shell';
import { AirportDatabasePage } from './pages/airport-database-page';
import { CompanyKnowledgePage } from './pages/company-knowledge-page';
import { OverviewPage } from './pages/overview-page';
import { TenderPage } from './pages/tender-page';
import { TendersPage } from './pages/tenders-page';
import { AppNavigationContext, type AppNavigation } from './lib/navigation';
import type { TerminalSelection } from './lib/airport-database';

import './app.css';

const titles: Record<AppPage, string> = {
  overview: 'Overview', airports: 'Airports database', knowledge: 'Company Knowledge', tenders: 'Tenders',
};
const backLabels: Record<AppPage, string> = {
  overview: 'Back to overview', airports: 'Back to terminal', knowledge: 'Back to Company Knowledge', tenders: 'Back to tenders',
};

function App() {
  const [selected, setSelected] = useState<TerminalSelection | null>(null);
  const [page, setPage] = useState<AppPage>('overview');
  const [tenderId, setTenderId] = useState<string | null>(null);
  const navigation = useMemo<AppNavigation>(() => ({
    openTender: id => { setTenderId(id); window.scrollTo?.({ top: 0 }); },
    openTerminal: selection => { setTenderId(null); setSelected(selection); setPage('airports'); },
  }), []);
  function go(next: AppPage) {
    setTenderId(null);
    if (next === 'airports') setSelected(null);
    setPage(next);
  }

  return (
    <AppNavigationContext.Provider value={navigation}>
      <AppShell onNavigate={go} page={page} title={tenderId ? 'Tender' : titles[page]}>
        {tenderId ? <TenderPage key={tenderId} noticeId={tenderId} backLabel={backLabels[page]} onBack={() => setTenderId(null)} />
          : page === 'overview' ? <OverviewPage onSearch={() => go('tenders')} />
          : page === 'knowledge' ? <CompanyKnowledgePage />
          : page === 'tenders' ? <TendersPage />
          : <AirportDatabasePage onSelect={setSelected} selected={selected} />}
      </AppShell>
    </AppNavigationContext.Provider>
  );
}

export default App;

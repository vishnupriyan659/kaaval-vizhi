import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LandingPortalChoice } from './pages/LandingPortalChoice';
import { CitizenPortal } from './pages/CitizenPortal';
import { PoliceLogin } from './pages/PoliceLogin';
import { PoliceLayout } from './components/Layout';
import { CommandCentre } from './pages/CommandCentre';
import { ComplaintIntelligence } from './pages/ComplaintIntelligence';
import { InvestigationQueue } from './pages/InvestigationQueue';
import { InvestigationWorkspace } from './pages/InvestigationWorkspace';
import { CyberPatrolPage } from './pages/CyberPatrolPage';
import { FinancialIntelPage } from './pages/FinancialIntelPage';
import { ExploitxCryptoPage } from './pages/ExploitxCryptoPage';
import { FraudNetworkPage } from './pages/FraudNetworkPage';
import { CampaignReincarnationPage } from './pages/CampaignReincarnationPage';
import { EvidenceVaultPage } from './pages/EvidenceVaultPage';
import { TimeMachinePage } from './pages/TimeMachinePage';
import { VerificationCentrePage } from './pages/VerificationCentrePage';
import { ReportsNoticesPage } from './pages/ReportsNoticesPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { AdminPage } from './pages/AdminPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPortalChoice />} />
        <Route path="/citizen" element={<CitizenPortal />} />
        <Route path="/police/login" element={<PoliceLogin />} />
        <Route path="/police" element={<PoliceLayout />}>
          <Route index element={<CommandCentre />} />
          <Route path="complaints" element={<ComplaintIntelligence />} />
          <Route path="queue" element={<InvestigationQueue />} />
          <Route path="investigate" element={<InvestigationWorkspace />} />
          <Route path="patrol" element={<CyberPatrolPage />} />
          <Route path="financial" element={<FinancialIntelPage />} />
          <Route path="exploitx" element={<ExploitxCryptoPage />} />
          <Route path="graph" element={<FraudNetworkPage />} />
          <Route path="campaigns" element={<CampaignReincarnationPage />} />
          <Route path="vault" element={<EvidenceVaultPage />} />
          <Route path="replay" element={<TimeMachinePage />} />
          <Route path="verification" element={<VerificationCentrePage />} />
          <Route path="reports" element={<ReportsNoticesPage />} />
          <Route path="assistant" element={<AIAssistantPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;

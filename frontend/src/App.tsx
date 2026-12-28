import React, { useState } from 'react';
import { AnimatePresence, LayoutGroup } from 'framer-motion';
import { VigilProvider, useVigil } from './context/VigilContext';
import { OpeningSequence } from './components/OpeningSequence';
import { LandingPage } from './components/LandingPage';
import { CitizenPortal } from './components/CitizenPortal';
import { PoliceWorkspace } from './components/PoliceWorkspace';
import { ToastContainer } from './components/ui/ToastContainer';

const KaavalVizhiAppShell: React.FC = () => {
  const { view } = useVigil();
  const [showIntro, setShowIntro] = useState<boolean>(true);

  const handleIntroComplete = () => {
    setShowIntro(false);
  };

  return (
    <LayoutGroup>
      {showIntro && view === 'landing' ? (
        <OpeningSequence key="opening" onComplete={handleIntroComplete} />
      ) : (
        <AnimatePresence mode="wait">
          {view === 'landing' ? (
            <LandingPage key="landing" />
          ) : view === 'citizen' ? (
            <CitizenPortal key="citizen" />
          ) : (
            <PoliceWorkspace key="police" />
          )}
        </AnimatePresence>
      )}
      <ToastContainer />
    </LayoutGroup>
  );
};

export default function App() {
  return (
    <VigilProvider>
      <KaavalVizhiAppShell />
    </VigilProvider>
  );
}

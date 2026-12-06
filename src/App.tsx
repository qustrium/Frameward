/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AuthView } from './components/AuthView';
import { CatalogView } from './components/CatalogView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ForYouView } from './components/ForYouView';
import { LandingView } from './components/LandingView';
import { PlatformsView } from './components/PlatformsView';
import { PrivacyView } from './components/PrivacyView';
import { TitleDetailModal } from './components/TitleDetailModal';
import { type AppRoute, TopBar } from './components/TopBar';
import { WatchlistView } from './components/WatchlistView';
import { FramewardProvider } from './context/FramewardContext';
import type { MediaTitle } from './types/media';

function FramewardShell() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>('landing');
  const [selectedTitle, setSelectedTitle] = useState<MediaTitle | null>(null);

  const handleNavigate = (route: AppRoute) => {
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F1EA] flex flex-col">
      <TopBar activeRoute={activeRoute} onNavigate={handleNavigate} />

      <main className="flex-1">
        {activeRoute === 'landing' && (
          <LandingView onNavigate={handleNavigate} onSelectTitle={setSelectedTitle} />
        )}
        {activeRoute === 'discover' && (
          <CatalogView onSelectTitle={setSelectedTitle} />
        )}
        {activeRoute === 'for-you' && (
          <ForYouView onSelectTitle={setSelectedTitle} onNavigate={handleNavigate} />
        )}
        {activeRoute === 'platforms' && <PlatformsView />}
        {activeRoute === 'watchlist' && (
          <WatchlistView onSelectTitle={setSelectedTitle} onNavigate={handleNavigate} />
        )}
        {activeRoute === 'privacy' && <PrivacyView />}
        {activeRoute === 'auth' && <AuthView onNavigate={handleNavigate} />}
      </main>

      <TitleDetailModal
        item={selectedTitle}
        onClose={() => setSelectedTitle(null)}
        onSelectTitle={(nextItem) => setSelectedTitle(nextItem)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FramewardProvider>
        <FramewardShell />
      </FramewardProvider>
    </ErrorBoundary>
  );
}

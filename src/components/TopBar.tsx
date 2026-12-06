import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useFrameward } from '../context/FramewardContext';

export type AppRoute = 'landing' | 'discover' | 'for-you' | 'platforms' | 'watchlist' | 'privacy' | 'auth';

interface TopBarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'discover', label: 'Discover' },
  { id: 'for-you', label: 'For You' },
  { id: 'platforms', label: 'Platforms' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'privacy', label: 'Privacy' },
];

export function TopBar({ activeRoute, onNavigate }: TopBarProps) {
  const { user } = useFrameward();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A0B0E]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="font-editorial text-xl font-semibold tracking-tight text-[#F4F1EA] hover:text-[#D8A85A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8A85A]"
        >
          Frameward
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8A85A] ${
                  isActive ? 'text-[#F4F1EA]' : 'text-[#9C9990] hover:text-[#F4F1EA]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#D8A85A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('auth')}
            className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8A85A]"
          >
            {user ? (user.displayName?.split(' ')[0] || 'Account') : 'Sign In'}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/10 text-[#F4F1EA] hover:bg-white/5 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#0A0B0E] px-6 py-4 space-y-2">
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left py-2.5 text-sm font-medium border-b border-white/[0.05] cursor-pointer ${
                  isActive ? 'text-[#D8A85A]' : 'text-[#C8C4BA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('auth')}
            className="w-full mt-3 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] cursor-pointer"
          >
            {user ? `Account (${user.displayName?.split(' ')[0] || 'Synced'})` : 'Sign In with Google'}
          </button>
        </div>
      )}
    </header>
  );
}

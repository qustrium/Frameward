import { ArrowRight, Lock, ShieldCheck, SlidersHorizontal, Tv } from 'lucide-react';
import { CATALOG_TITLES, HERO_STAGE_IMAGE } from '../data/catalog';
import { PLATFORM_LIST } from '../data/platforms';
import { useFrameward } from '../context/FramewardContext';
import type { MediaTitle } from '../types/media';
import type { AppRoute } from './TopBar';
import { CinemaPoster } from './CinemaPoster';

interface LandingViewProps {
  onNavigate: (route: AppRoute) => void;
  onSelectTitle: (item: MediaTitle) => void;
}

export function LandingView({ onNavigate, onSelectTitle }: LandingViewProps) {
  const { user, discoverCatalog } = useFrameward();
  const spotlightItems = CATALOG_TITLES.slice(0, 5);

  return (
    <div className="bg-[#0A0B0E] text-[#F4F1EA]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-mono tracking-widest uppercase text-[#D8A85A]">
              Unified Cross-Platform Index
            </p>
            <h1
              className="mt-4 font-editorial font-semibold tracking-tight text-[#F4F1EA] leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
            >
              Every film and series, calibrated solely to your taste.
            </h1>
            <p className="mt-5 text-base text-[#B5B2A9] leading-relaxed max-w-xl">
              Browse across Netflix, Prime Video, Apple TV+, Max, Disney+, Hulu, MUBI, Peacock, and
              Paramount+ in one calm index. Rate what moves you, launch official streams directly,
              and let an offline preference model learn your taste without external tracking.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore Catalog</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate(user ? 'for-you' : 'auth')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-white/15 text-[#F4F1EA] hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open Personalized Feed' : 'Sign in with Google to Sync'}</span>
              </button>
            </div>

            <div className="mt-10 pt-6 border-t border-white/[0.08] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9C9990]">
              {PLATFORM_LIST.map((p) => (
                <span key={p.id} className="whitespace-nowrap">
                  {p.name}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[320px] lg:h-full rounded-xl overflow-hidden border border-white/[0.08] bg-[#13151B]">
              <img
                src={HERO_STAGE_IMAGE}
                alt="Architectural private screening room with silver screen projection"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0A0B0E]/85 via-[#0A0B0E]/20 to-transparent"
              />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#E4B86E]">ON-DEVICE TASTE ENGINE</p>
                  <p className="mt-1 text-sm text-[#F4F1EA] tabular-nums">
                    {discoverCatalog.length} synced titles indexed across {PLATFORM_LIST.length} official services
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('for-you')}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0A0B0E]/80 border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View Picks
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Spotlight Strip (Anchors generated poster artworks) */}
      <section className="max-w-[1280px] mx-auto px-6 py-16 border-b border-white/[0.08]">
        <div className="flex items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">
              Featured Across Platforms
            </h2>
            <p className="mt-1.5 text-sm text-[#9C9990]">
              Select any title to inspect streaming options, episodes, and similar cinema.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="text-sm font-medium text-[#D8A85A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse full catalog
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {spotlightItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTitle(item)}
              className="group text-left bg-[#13151B] border border-white/[0.08] rounded-xl overflow-hidden hover:border-white/25 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D8A85A]"
            >
              <div className="aspect-[3/4] w-full overflow-hidden">
                <CinemaPoster item={item} className="w-full h-full" />
              </div>
              <div className="p-3.5">
                <div className="text-[11px] font-mono text-[#9C9990] tabular-nums">
                  {item.year} · {item.mediaType === 'series' ? 'Series' : 'Film'}
                </div>
                <h3 className="mt-1 text-sm font-semibold text-[#F4F1EA] group-hover:text-[#D8A85A] transition-colors truncate">
                  {item.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#9C9990] truncate">
                  {item.directorOrCreator}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Core Architecture Pillars (Asymmetric Bento Grid) */}
      <section className="max-w-[1280px] mx-auto px-6 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">
            Built for quiet discovery and complete privacy
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#13151B] border border-white/[0.08] rounded-xl p-8 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#D8A85A]">01. On-Device Taste Model</p>
                <h3 className="mt-2 font-editorial text-2xl font-semibold">
                  Learns locally with every reaction, never in the cloud
                </h3>
                <p className="mt-3 text-sm text-[#B5B2A9] leading-relaxed max-w-xl">
                  Marking a film as Love, Like, or Not for Me updates a multi-dimensional preference
                  vector across genres, moods, pacing, and creators right inside your browser. Zero
                  third-party AI APIs, zero behavioral ad brokers.
                </p>
              </div>
              <SlidersHorizontal className="w-6 h-6 text-[#D8A85A] shrink-0 hidden sm:block" />
            </div>
            <div className="flex flex-wrap gap-3 pt-4 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => onNavigate('for-you')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors cursor-pointer"
              >
                Inspect Your Local Feed
              </button>
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#F4F1EA] hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                Read Algorithm Math
              </button>
            </div>
          </div>

          <div className="bg-[#13151B] border border-white/[0.08] rounded-xl p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono text-[#D8A85A]">02. Platform Connections</p>
                <Tv className="w-5 h-5 text-[#9C9990]" />
              </div>
              <h3 className="mt-2 font-editorial text-xl font-semibold">
                Direct watch links &amp; local history import
              </h3>
              <p className="mt-3 text-sm text-[#B5B2A9] leading-relaxed">
                Connect your active services, launch official viewing-activity portals, or drop a
                Netflix Viewing History CSV to calibrate recommendations offline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('platforms')}
              className="self-start px-4 py-2 text-xs font-medium rounded-lg border border-white/15 text-[#F4F1EA] hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              Connect Platforms
            </button>
          </div>

          <div className="lg:col-span-3 bg-[#13151B] border border-white/[0.08] rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-mono text-[#D8A85A]">
                <ShieldCheck className="w-4 h-4" />
                <span>03. Google Profile Sync via Firebase</span>
              </div>
              <h3 className="mt-2 font-editorial text-xl font-semibold">
                Take your unified watchlist and episode progress across every screen
              </h3>
              <p className="mt-2 text-sm text-[#B5B2A9] leading-relaxed">
                Sign in with your Google account to sync your cross-platform watchlist, watched
                episodes, and connected services in an owner-isolated Firestore vault.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#F4F1EA] text-[#0A0B0E] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{user ? 'Manage Profile Sync' : 'Sign In with Google'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] py-8">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9C9990]">
          <div className="flex items-center gap-3">
            <span className="font-editorial text-sm font-semibold text-[#F4F1EA]">Frameward</span>
            <span aria-hidden="true">·</span>
            <span>On-device cinema discovery &amp; cross-platform watchlist sync</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => onNavigate('discover')} className="hover:text-[#F4F1EA] cursor-pointer">
              Discover
            </button>
            <button type="button" onClick={() => onNavigate('platforms')} className="hover:text-[#F4F1EA] cursor-pointer">
              Platforms
            </button>
            <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#F4F1EA] cursor-pointer">
              Privacy
            </button>
            <button type="button" onClick={() => onNavigate('auth')} className="hover:text-[#F4F1EA] cursor-pointer">
              Account
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

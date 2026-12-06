import { CheckCircle2, Cloud, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useFrameward } from '../context/FramewardContext';
import type { AppRoute } from './TopBar';

interface AuthViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function AuthView({ onNavigate }: AuthViewProps) {
  const {
    user,
    authBusy,
    authError,
    syncStatus,
    watchlist,
    interactions,
    connectedPlatformIds,
    tasteProfile,
    signInWithGoogle,
    signOutUser,
  } = useFrameward();

  const handleGoogleSignIn = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      onNavigate('for-you');
    }
  };

  if (user) {
    const watchlistCount = Object.keys(watchlist).length;
    const ratedCount = Object.values(interactions).filter((i) => i.reaction !== 'none').length;

    return (
      <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
        <div className="bg-[#13151B] border border-white/[0.08] rounded-xl p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div className="flex items-center gap-4">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google profile avatar'}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-white/15"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#D8A85A]/20 border border-[#D8A85A]/50 flex items-center justify-center font-editorial text-xl font-semibold text-[#E4B86E]">
                  {(user.displayName || user.email || 'F')[0].toUpperCase()}
                </div>
              )}

              <div>
                <h1 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  {user.displayName || 'Frameward Member'}
                </h1>
                <p className="text-sm text-[#9C9990]">{user.email}</p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {syncStatus === 'syncing' ? 'Syncing with Firebase...' : 'Cloud Sync Active'}
              </span>
            </div>
          </div>

          {/* Synced Account Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.06]">
              <p className="text-xs text-[#9C9990]">Watchlist</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{watchlistCount}</p>
            </div>
            <div className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.06]">
              <p className="text-xs text-[#9C9990]">Rated Titles</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{ratedCount}</p>
            </div>
            <div className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.06]">
              <p className="text-xs text-[#9C9990]">Platforms</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {connectedPlatformIds.length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.06]">
              <p className="text-xs text-[#9C9990]">Local Signals</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {tasteProfile.interactionCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/[0.08]">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('watchlist')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors cursor-pointer"
              >
                Open Watchlist
              </button>
              <button
                type="button"
                onClick={() => onNavigate('platforms')}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-white/15 text-[#F4F1EA] hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                Manage Platforms
              </button>
            </div>

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#B5B2A9] hover:text-rose-300 hover:border-rose-400/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <p className="text-xs font-mono tracking-widest uppercase text-[#D8A85A]">
            Google Profile Sync
          </p>
          <h1
            className="font-editorial font-semibold tracking-tight leading-tight text-[#F4F1EA]"
            style={{ fontSize: 'clamp(2rem, 3.5vw, 3rem)', textWrap: 'balance' }}
          >
            One profile for every streaming watchlist you keep.
          </h1>
          <p className="text-sm sm:text-base text-[#B5B2A9] leading-relaxed">
            Sign in with Google via Firebase Authentication to sync your unified watchlist, episode
            progress, and connected streaming services across devices. Your recommendation engine
            continues running locally on your device.
          </p>

          <div className="space-y-3 pt-2 text-xs text-[#C8C4BA]">
            <div className="flex items-start gap-3">
              <Cloud className="w-4 h-4 text-[#D8A85A] shrink-0 mt-0.5" />
              <span>
                Cross-device Firestore sync for your Watchlist, Series Episodes, and Connected
                Platforms.
              </span>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#D8A85A] shrink-0 mt-0.5" />
              <span>
                Owner-isolated security rules verify your Google UID on every read and write.
              </span>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#D8A85A] shrink-0 mt-0.5" />
              <span>
                Preference scoring stays 100% offline—no external AI services or ad trackers.
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#13151B] border border-white/[0.08] rounded-xl p-8 space-y-6">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#F4F1EA]">
              Sign in to Frameward
            </h2>
            <p className="mt-1.5 text-xs text-[#9C9990]">
              Uses your verified Google account via Firebase Auth.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-12 px-5 inline-flex items-center justify-center gap-3 rounded-lg bg-[#F4F1EA] text-[#0A0B0E] text-sm font-semibold hover:bg-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{authBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="pt-4 border-t border-white/[0.06] text-center">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="text-xs text-[#9C9990] hover:text-[#F4F1EA] transition-colors cursor-pointer"
            >
              Or continue browsing locally without an account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

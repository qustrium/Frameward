import { Bookmark, ExternalLink, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { STREAMING_PLATFORMS } from '../data/platforms';
import { useFrameward } from '../context/FramewardContext';
import type { MediaTitle, WatchlistStatus } from '../types/media';
import { CinemaPoster } from './CinemaPoster';
import type { AppRoute } from './TopBar';

interface WatchlistViewProps {
  onSelectTitle: (item: MediaTitle) => void;
  onNavigate: (route: AppRoute) => void;
}

export function WatchlistView({ onSelectTitle, onNavigate }: WatchlistViewProps) {
  const { user, catalog, watchlist, syncStatus, updateWatchlistStatus, toggleWatchlist } = useFrameward();
  const [statusFilter, setStatusFilter] = useState<'all' | WatchlistStatus>('all');

  const catalogById = useMemo(
    () => new Map(catalog.map((item) => [item.id, item])),
    [catalog]
  );

  const items = useMemo(() => {
    return Object.values(watchlist)
      .filter((entry) => (statusFilter === 'all' ? true : entry.status === statusFilter))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .map((entry) => ({
        entry,
        media: catalogById.get(entry.titleId),
      }))
      .filter((row): row is { entry: typeof row.entry; media: MediaTitle } => Boolean(row.media));
  }, [watchlist, statusFilter, catalogById]);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
            Unified Watchlist
          </h1>
          <p className="mt-2 text-sm text-[#9C9990]">
            {user
              ? `Synced to your Google account (${syncStatus === 'synced' ? 'up to date' : 'syncing'}) across all platforms.`
              : 'Saved locally in your browser. Sign in with Google to sync across devices.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In to Sync
            </button>
          )}
        </div>
      </div>

      {/* Status Segmented Filter */}
      <div className="inline-flex items-center p-1 bg-[#13151B] border border-white/10 rounded-lg">
        {(['all', 'queued', 'watching', 'completed'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-4 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === status
                ? 'bg-[#D8A85A] text-[#0A0B0E] font-semibold'
                : 'text-[#9C9990] hover:text-[#F4F1EA]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="py-16 px-6 text-center bg-[#13151B] border border-white/[0.08] rounded-xl space-y-4">
          <Bookmark className="w-8 h-8 text-[#9C9990] mx-auto" />
          <h2 className="text-lg font-semibold text-[#F4F1EA]">
            Your cross-platform watchlist is empty
          </h2>
          <p className="text-sm text-[#9C9990] max-w-md mx-auto">
            Add movies or series from the catalog to keep one unified queue across Netflix, Prime
            Video, Apple TV+, Max, Disney+, Hulu, and MUBI.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors cursor-pointer"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ entry, media }) => {
            const primaryOffer = media.platforms[0];
            const primaryPlatform = primaryOffer
              ? STREAMING_PLATFORMS[primaryOffer.platformId]
              : null;

            return (
              <div
                key={entry.titleId}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-[#13151B] border border-white/[0.08] rounded-xl"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectTitle(media)}
                    className="w-16 aspect-[3/4] rounded-lg overflow-hidden shrink-0 border border-white/10 cursor-pointer"
                  >
                    <CinemaPoster item={media} className="w-full h-full" />
                  </button>

                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#9C9990] tabular-nums">
                      {media.year} · {media.mediaType === 'series' ? 'Series' : `${media.runtimeMin}m`}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTitle(media)}
                      className="mt-0.5 text-base font-semibold text-[#F4F1EA] hover:text-[#D8A85A] transition-colors truncate block text-left cursor-pointer"
                    >
                      {media.title}
                    </button>
                    <p className="mt-1 text-xs text-[#9C9990] truncate">
                      {media.platforms
                        .map((p) => STREAMING_PLATFORMS[p.platformId].shortName)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <select
                    aria-label={`Status for ${media.title}`}
                    value={entry.status}
                    onChange={(e) =>
                      void updateWatchlistStatus(media.id, e.target.value as WatchlistStatus)
                    }
                    className="h-9 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#D8A85A]"
                  >
                    <option value="queued">Queued</option>
                    <option value="watching">Watching</option>
                    <option value="completed">Completed</option>
                  </select>

                  {primaryOffer && primaryPlatform && (
                    <a
                      href={primaryOffer.directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Watch on {primaryPlatform.shortName}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    aria-label={`Remove ${media.title} from watchlist`}
                    onClick={() => void toggleWatchlist(media)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-white/10 text-[#9C9990] hover:text-rose-300 hover:border-rose-400/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

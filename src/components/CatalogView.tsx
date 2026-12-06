import { RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PLATFORM_LIST } from '../data/platforms';
import { useFrameward } from '../context/FramewardContext';
import type { GenreKey, MediaTitle, MediaType, PlatformId } from '../types/media';
import { MediaCard } from './MediaCard';

interface CatalogViewProps {
  onSelectTitle: (item: MediaTitle) => void;
}

const ALL_GENRES: GenreKey[] = [
  'Sci-Fi',
  'Thriller',
  'Drama',
  'Mystery',
  'Crime',
  'Comedy',
  'Animation',
  'Documentary',
  'History',
  'Romance',
  'Action',
  'Fantasy',
  'Horror',
  'Music',
];

export function CatalogView({ onSelectTitle }: CatalogViewProps) {
  const {
    catalog,
    catalogSyncing,
    catalogHasMore,
    recommendations,
    connectedPlatformIds,
    syncMoreCatalog,
    searchLiveCatalog,
  } = useFrameward();

  const [searchQuery, setSearchQuery] = useState('');
  const [liveSearching, setLiveSearching] = useState(false);
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaType>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'connected' | PlatformId>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | GenreKey>('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'rating' | 'newest' | 'runtime'>('recommended');

  // Debounced live global search across all streaming catalogs
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLiveSearching(false);
      return;
    }
    setLiveSearching(true);
    const timer = window.setTimeout(async () => {
      await searchLiveCatalog(trimmed);
      setLiveSearching(false);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchLiveCatalog]);

  const matchMap = useMemo(() => {
    const map = new Map<string, { matchPercent: number; reason?: string }>();
    recommendations.forEach((rec) => {
      map.set(rec.item.id, { matchPercent: rec.matchPercent, reason: rec.reasons[0] });
    });
    return map;
  }, [recommendations]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalog.filter((item) => {
      if (mediaFilter !== 'all' && item.mediaType !== mediaFilter) return false;
      if (genreFilter !== 'all' && !item.genres.includes(genreFilter)) return false;

      if (platformFilter === 'connected') {
        if (connectedPlatformIds.length === 0) return true;
        const matchesConnected = item.platforms.some((p) =>
          connectedPlatformIds.includes(p.platformId)
        );
        if (!matchesConnected) return false;
      } else if (platformFilter !== 'all') {
        const hasPlat = item.platforms.some((p) => p.platformId === platformFilter);
        if (!hasPlat) return false;
      }

      if (q) {
        const haystack = [
          item.title,
          item.directorOrCreator,
          ...item.cast,
          ...item.genres,
          ...item.moods,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'recommended') {
      sorted.sort(
        (a, b) => (matchMap.get(b.id)?.matchPercent || 0) - (matchMap.get(a.id)?.matchPercent || 0)
      );
    } else if (sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => b.year - a.year);
    } else if (sortBy === 'runtime') {
      sorted.sort((a, b) => a.runtimeMin - b.runtimeMin);
    }
    return sorted;
  }, [catalog, searchQuery, mediaFilter, platformFilter, genreFilter, sortBy, connectedPlatformIds, matchMap]);

  const resetFilters = () => {
    setSearchQuery('');
    setMediaFilter('all');
    setPlatformFilter('all');
    setGenreFilter('all');
    setSortBy('recommended');
  };

  const handlePlatformSelect = (nextFilter: 'all' | 'connected' | PlatformId) => {
    setPlatformFilter(nextFilter);
    if (nextFilter !== 'all' && nextFilter !== 'connected') {
      const currentCount = catalog.filter((i) =>
        i.platforms.some((p) => p.platformId === nextFilter)
      ).length;
      if (currentCount < 15) {
        void syncMoreCatalog(nextFilter);
      }
    }
  };

  const activeSyncTarget: 'all' | PlatformId =
    platformFilter === 'connected' ? 'all' : platformFilter;

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
            Cross-Platform Catalog
          </h1>
          <p className="mt-2 text-sm text-[#9C9990]">
            Live-synced across Netflix, Prime Video, Apple TV+, Max, Disney+, Hulu, MUBI, Peacock,
            and Paramount+. Search any movie or series globally.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono text-[#9C9990] tabular-nums">
            {filteredItems.length} of {catalog.length} synced
          </span>
          <button
            type="button"
            disabled={catalogSyncing}
            onClick={() => void syncMoreCatalog(activeSyncTarget)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${catalogSyncing ? 'animate-spin' : ''}`} />
            <span>{catalogSyncing ? 'Syncing...' : 'Sync More Titles'}</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-[#9C9990] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any movie, series, director, or actor..."
              aria-label="Search catalog"
              className="w-full h-11 pl-10 pr-24 bg-[#13151B] border border-white/10 rounded-lg text-sm text-[#F4F1EA] placeholder:text-[#6E6C66] focus:outline-none focus:border-[#D8A85A]"
            />
            {liveSearching && (
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#D8A85A]">
                Searching...
              </span>
            )}
          </div>

          {/* Media Type Segmented Control */}
          <div className="lg:col-span-3 flex items-center p-1 bg-[#13151B] border border-white/10 rounded-lg h-11">
            {(['all', 'movie', 'series'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setMediaFilter(type)}
                className={`flex-1 h-full text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mediaFilter === type
                    ? 'bg-[#D8A85A] text-[#0A0B0E] font-semibold'
                    : 'text-[#9C9990] hover:text-[#F4F1EA]'
                }`}
              >
                {type === 'all' ? 'All' : type === 'movie' ? 'Movies' : 'Series'}
              </button>
            ))}
          </div>

          {/* Genre Select */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter by genre"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value as 'all' | GenreKey)}
              className="w-full h-11 px-3 bg-[#13151B] border border-white/10 rounded-lg text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#D8A85A]"
            >
              <option value="all">All Genres</option>
              {ALL_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Select */}
          <div className="lg:col-span-2 relative">
            <select
              aria-label="Sort catalog"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full h-11 px-3 bg-[#13151B] border border-white/10 rounded-lg text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#D8A85A]"
            >
              <option value="recommended">Best Local Match</option>
              <option value="rating">Highest Rated</option>
              <option value="newest">Newest Releases</option>
              <option value="runtime">Shortest Runtime</option>
            </select>
          </div>
        </div>

        {/* Platform Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handlePlatformSelect('all')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              platformFilter === 'all'
                ? 'bg-[#F4F1EA] border-[#F4F1EA] text-[#0A0B0E]'
                : 'bg-[#13151B] border-white/10 text-[#B5B2A9] hover:text-[#F4F1EA]'
            }`}
          >
            All Platforms
          </button>

          {connectedPlatformIds.length > 0 && (
            <button
              type="button"
              onClick={() => handlePlatformSelect('connected')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === 'connected'
                  ? 'bg-[#D8A85A] border-[#D8A85A] text-[#0A0B0E]'
                  : 'bg-[#13151B] border-[#D8A85A]/40 text-[#E4B86E] hover:border-[#D8A85A]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>My Connected ({connectedPlatformIds.length})</span>
            </button>
          )}

          {PLATFORM_LIST.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePlatformSelect(p.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === p.id
                  ? 'bg-[#D8A85A] border-[#D8A85A] text-[#0A0B0E]'
                  : 'bg-[#13151B] border-white/10 text-[#B5B2A9] hover:text-[#F4F1EA]'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filteredItems.length === 0 ? (
        <div className="py-16 text-center bg-[#13151B] border border-white/[0.08] rounded-xl space-y-4">
          <p className="text-base font-medium text-[#F4F1EA]">
            {liveSearching ? 'Searching across streaming platforms...' : 'No titles match your active filters.'}
          </p>
          <p className="text-sm text-[#9C9990]">
            Try clearing your search query or switching streaming platforms.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredItems.map((item) => {
              const match = matchMap.get(item.id);
              return (
                <MediaCard
                  key={item.id}
                  item={item}
                  matchPercent={match?.matchPercent}
                  onSelect={onSelectTitle}
                />
              );
            })}
          </div>

          {catalogHasMore && !searchQuery.trim() && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={catalogSyncing}
                onClick={() => void syncMoreCatalog(activeSyncTarget)}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold rounded-lg bg-[#13151B] border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${catalogSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {catalogSyncing ? 'Syncing More Titles...' : 'Load & Sync More Available Titles'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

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

function normalizeSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function CatalogView({ onSelectTitle }: CatalogViewProps) {
  const {
    discoverCatalog,
    catalogSyncing,
    catalogHasMore,
    recommendations,
    connectedPlatformIds,
    syncMoreCatalog,
    searchLiveCatalog,
  } = useFrameward();

  const [searchQuery, setSearchQuery] = useState('');
  const [liveSearching, setLiveSearching] = useState(false);
  const [liveSearchResults, setLiveSearchResults] = useState<MediaTitle[]>([]);
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaType>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'connected' | PlatformId>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | GenreKey>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'newest' | 'runtime' | 'recommended'>('popular');

  // Debounced live global search across all streaming catalogs
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLiveSearching(false);
      setLiveSearchResults([]);
      return;
    }
    let cancelled = false;
    setLiveSearching(true);
    const timer = window.setTimeout(async () => {
      const results = await searchLiveCatalog(trimmed);
      if (!cancelled) {
        setLiveSearchResults(results);
        setLiveSearching(false);
      }
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, searchLiveCatalog]);

  const matchMap = useMemo(() => {
    const map = new Map<string, { matchPercent: number; reason?: string }>();
    recommendations.forEach((rec) => {
      map.set(rec.item.id, { matchPercent: rec.matchPercent, reason: rec.reasons[0] });
    });
    return map;
  }, [recommendations]);

  const activeCatalogPool = useMemo(() => {
    if (liveSearchResults.length === 0) return discoverCatalog;
    const byId = new Map<string, MediaTitle>();
    for (const item of discoverCatalog) byId.set(item.id, item);
    for (const item of liveSearchResults) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values());
  }, [discoverCatalog, liveSearchResults]);

  const liveMatchedSet = useMemo(
    () => new Set(liveSearchResults.map((r) => r.id)),
    [liveSearchResults]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(searchQuery);
    const list = activeCatalogPool.filter((item) => {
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
        if (liveMatchedSet.has(item.id)) return true;
        const haystack = normalizeSearch(
          [
            item.title,
            item.directorOrCreator,
            item.synopsis,
            ...item.cast,
            ...item.genres,
            ...item.moods,
          ].join(' ')
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'popular') {
      // Deterministic global order (preserved from multi-region sync, with rating + id tie-break)
      return sorted;
    } else if (sortBy === 'recommended') {
      sorted.sort(
        (a, b) => (matchMap.get(b.id)?.matchPercent || 0) - (matchMap.get(a.id)?.matchPercent || 0)
      );
    } else if (sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => b.year - a.year || b.rating - a.rating);
    } else if (sortBy === 'runtime') {
      sorted.sort((a, b) => a.runtimeMin - b.runtimeMin || b.rating - a.rating);
    }
    return sorted;
  }, [
    activeCatalogPool,
    searchQuery,
    mediaFilter,
    platformFilter,
    genreFilter,
    sortBy,
    connectedPlatformIds,
    matchMap,
    liveMatchedSet,
  ]);

  const resetFilters = () => {
    setSearchQuery('');
    setMediaFilter('all');
    setPlatformFilter('all');
    setGenreFilter('all');
    setSortBy('popular');
  };

  const handlePlatformSelect = (nextFilter: 'all' | 'connected' | PlatformId) => {
    setPlatformFilter(nextFilter);
    if (nextFilter !== 'all' && nextFilter !== 'connected') {
      const currentCount = discoverCatalog.filter((i) =>
        i.platforms.some((p) => p.platformId === nextFilter)
      ).length;
      if (currentCount < 15) {
        void syncMoreCatalog(nextFilter);
      }
    }
  };

  const activeSyncTarget: 'all' | PlatformId =
    platformFilter === 'connected' ? 'all' : platformFilter;

  const handleSyncAndSearch = async () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      setLiveSearching(true);
      try {
        const [results] = await Promise.all([
          searchLiveCatalog(trimmed),
          syncMoreCatalog(activeSyncTarget),
        ]);
        setLiveSearchResults((prev) => {
          const byId = new Map(prev.map((x) => [x.id, x]));
          for (const r of results) byId.set(r.id, r);
          return Array.from(byId.values());
        });
      } finally {
        setLiveSearching(false);
      }
    } else {
      await syncMoreCatalog(activeSyncTarget);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
            Cross-Platform Catalog
          </h1>
          <p className="mt-2 text-sm text-[#9C9990]">
            Global index synced live from all regions across Netflix, Prime Video, Apple TV+, Max,
            Disney+, Hulu, MUBI, Peacock, and Paramount+.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono text-[#9C9990] tabular-nums">
            {filteredItems.length} of {activeCatalogPool.length} synced
          </span>
          <button
            type="button"
            disabled={catalogSyncing || liveSearching}
            onClick={() => void handleSyncAndSearch()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${catalogSyncing || liveSearching ? 'animate-spin' : ''}`} />
            <span>{catalogSyncing || liveSearching ? 'Syncing...' : 'Sync More Titles'}</span>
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
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSyncAndSearch();
                }
              }}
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
              <option value="popular">Global Popularity</option>
              <option value="rating">Highest Rated</option>
              <option value="newest">Newest Releases</option>
              <option value="runtime">Shortest Runtime</option>
              <option value="recommended">Best Local Match</option>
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
        <div className="py-16 px-6 text-center bg-[#13151B] border border-white/[0.08] rounded-xl space-y-4">
          <p className="text-base font-medium text-[#F4F1EA]">
            {liveSearching || catalogSyncing
              ? 'Searching and syncing across streaming platforms...'
              : 'No titles match your active filters.'}
          </p>
          <p className="text-sm text-[#9C9990]">
            Sync additional titles across platforms or clear your filters to browse more releases.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={catalogSyncing || liveSearching}
              onClick={() => void handleSyncAndSearch()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${catalogSyncing || liveSearching ? 'animate-spin' : ''}`} />
              <span>Sync & Search More Content</span>
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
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

          {catalogHasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={catalogSyncing || liveSearching}
                onClick={() => void handleSyncAndSearch()}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold rounded-lg bg-[#13151B] border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${catalogSyncing || liveSearching ? 'animate-spin' : ''}`} />
                <span>
                  {catalogSyncing || liveSearching
                    ? 'Syncing More Titles...'
                    : 'Load & Sync More Available Titles'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

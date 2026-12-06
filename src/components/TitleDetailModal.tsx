import {
  Bookmark,
  Check,
  ExternalLink,
  Heart,
  Layers,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { STREAMING_PLATFORMS } from '../data/platforms';
import { useFrameward } from '../context/FramewardContext';
import { findSimilarTitles } from '../engine/localRecommender';
import type { MediaTitle } from '../types/media';
import { CinemaPoster } from './CinemaPoster';

interface TitleDetailModalProps {
  item: MediaTitle | null;
  onClose: () => void;
  onSelectTitle: (item: MediaTitle) => void;
}

export function TitleDetailModal({ item, onClose, onSelectTitle }: TitleDetailModalProps) {
  const {
    catalog,
    interactions,
    watchlist,
    tasteProfile,
    setReaction,
    toggleEpisodeWatched,
    toggleWatchlist,
    loadSeriesEpisodes,
  } = useFrameward();

  const resolvedItem = useMemo(() => {
    if (!item) return null;
    return catalog.find((c) => c.id === item.id) || item;
  }, [item, catalog]);

  const [activeTab, setActiveTab] = useState<'similar' | 'episodes'>('similar');
  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(0);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  useEffect(() => {
    setSelectedSeasonIdx(0);
    if (resolvedItem?.mediaType === 'series') {
      setActiveTab('episodes');
      if (!resolvedItem.seasons || resolvedItem.seasons.length === 0) {
        setEpisodesLoading(true);
        void loadSeriesEpisodes(resolvedItem).finally(() => setEpisodesLoading(false));
      } else {
        setEpisodesLoading(false);
      }
    } else {
      setActiveTab('similar');
      setEpisodesLoading(false);
    }
  }, [resolvedItem?.id, resolvedItem?.mediaType]);

  useEffect(() => {
    if (!resolvedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resolvedItem, onClose]);

  const similarTitles = useMemo(() => {
    if (!resolvedItem) return [];
    return findSimilarTitles(resolvedItem, catalog, tasteProfile, interactions, 4);
  }, [resolvedItem, catalog, tasteProfile, interactions]);

  if (!resolvedItem) return null;

  const currentReaction = interactions[resolvedItem.id]?.reaction || 'none';
  const watchedKeys = interactions[resolvedItem.id]?.watchedEpisodeKeys || [];
  const inWatchlist = Boolean(watchlist[resolvedItem.id]);
  const isSeries = resolvedItem.mediaType === 'series';
  const seasons = resolvedItem.seasons || [];
  const currentSeason = isSeries && seasons.length > 0 ? seasons[selectedSeasonIdx] || seasons[0] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={resolvedItem.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#13151B] border border-white/15 rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close title details"
          className="sticky top-4 float-right mr-4 mt-4 z-20 w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#0A0B0E]/90 border border-white/15 text-[#F4F1EA] hover:border-[#D8A85A] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 sm:p-8 space-y-8">
          {/* Top Split: Poster & Overview */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4 aspect-[3/4] rounded-xl overflow-hidden border border-white/10">
              <CinemaPoster item={resolvedItem} className="w-full h-full" />
            </div>

            <div className="md:col-span-8 space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#9C9990] tabular-nums">
                  <span>{resolvedItem.year}</span>
                  <span aria-hidden="true">·</span>
                  <span>{resolvedItem.mediaType === 'series' ? 'Series' : 'Film'}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {resolvedItem.mediaType === 'series'
                      ? `${seasons.length || 1} Season${(seasons.length || 1) > 1 ? 's' : ''}`
                      : `${resolvedItem.runtimeMin} min`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{resolvedItem.maturity}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E4B86E]">{resolvedItem.rating.toFixed(1)} / 10</span>
                </div>

                <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F1EA]">
                  {resolvedItem.title}
                </h2>

                <p className="mt-2 text-sm text-[#B5B2A9]">
                  Directed / Created by{' '}
                  <span className="text-[#F4F1EA]">{resolvedItem.directorOrCreator}</span>
                </p>
                <p className="mt-1 text-xs text-[#9C9990]">
                  Cast: {resolvedItem.cast.join(', ')}
                </p>
              </div>

              <p className="text-sm sm:text-base text-[#DEDAD0] leading-relaxed">
                {resolvedItem.synopsis}
              </p>

              <p className="text-xs text-[#A6A39B] leading-relaxed border-t border-white/[0.06] pt-3">
                {resolvedItem.editorialNote}
              </p>

              <div className="text-xs text-[#9C9990] space-y-1">
                <div>
                  <span className="text-[#6E6C66]">Genres:</span>{' '}
                  <span className="text-[#C8C4BA]">{resolvedItem.genres.join(' · ')}</span>
                </div>
                <div>
                  <span className="text-[#6E6C66]">Tone &amp; Pace:</span>{' '}
                  <span className="text-[#C8C4BA]">
                    {resolvedItem.moods.join(' · ')} · {resolvedItem.pace} pacing
                  </span>
                </div>
              </div>

              {/* Feedback & Wishlist Bar */}
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void setReaction(resolvedItem.id, 'love')}
                  aria-pressed={currentReaction === 'love'}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currentReaction === 'love'
                      ? 'bg-[#D8A85A]/20 border-[#D8A85A] text-[#E4B86E]'
                      : 'border-white/10 text-[#DEDAD0] hover:border-white/25'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${currentReaction === 'love' ? 'fill-current' : ''}`} />
                  <span>Love</span>
                </button>

                <button
                  type="button"
                  onClick={() => void setReaction(resolvedItem.id, 'like')}
                  aria-pressed={currentReaction === 'like'}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currentReaction === 'like'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'border-white/10 text-[#DEDAD0] hover:border-white/25'
                  }`}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Like</span>
                </button>

                <button
                  type="button"
                  onClick={() => void setReaction(resolvedItem.id, 'not_for_me')}
                  aria-pressed={currentReaction === 'not_for_me'}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currentReaction === 'not_for_me'
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                      : 'border-white/10 text-[#DEDAD0] hover:border-white/25'
                  }`}
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Not for me</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleWatchlist(resolvedItem)}
                  aria-pressed={inWatchlist}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    inWatchlist
                      ? 'bg-[#D8A85A] border-[#D8A85A] text-[#0A0B0E]'
                      : 'border-white/15 text-[#F4F1EA] hover:bg-white/[0.06]'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${inWatchlist ? 'fill-current' : ''}`} />
                  <span>{inWatchlist ? 'In Wishlist' : 'Add to Wishlist'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Where to Watch (Direct official site links) */}
          <div className="border-t border-white/[0.08] pt-6">
            <h3 className="text-sm font-semibold text-[#F4F1EA] mb-4">
              Where to Watch (Official Platforms)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {resolvedItem.platforms.map((offer) => {
                const platform = STREAMING_PLATFORMS[offer.platformId];
                return (
                  <div
                    key={offer.platformId}
                    className="flex items-center justify-between gap-3 p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.08]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4F1EA] truncate">
                        {platform.name}
                      </p>
                      <p className="text-xs text-[#9C9990] capitalize mt-0.5">
                        {offer.availability} · {offer.quality}
                      </p>
                    </div>

                    <a
                      href={offer.directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Watch Now</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Segmented Switcher: Episodes (if series) & More Like This */}
          <div className="border-t border-white/[0.08] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0A0B0E] border border-white/[0.08]">
                {isSeries && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('episodes')}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'episodes'
                        ? 'bg-[#1D2029] text-[#F4F1EA]'
                        : 'text-[#9C9990] hover:text-[#F4F1EA]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Episodes</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('similar')}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'similar'
                      ? 'bg-[#1D2029] text-[#F4F1EA]'
                      : 'text-[#9C9990] hover:text-[#F4F1EA]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>More Like This</span>
                </button>
              </div>

              {activeTab === 'episodes' && isSeries && seasons.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {seasons.map((season, idx) => (
                    <button
                      key={season.seasonNumber}
                      type="button"
                      onClick={() => setSelectedSeasonIdx(idx)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedSeasonIdx === idx
                          ? 'bg-[#D8A85A]/15 border-[#D8A85A] text-[#E4B86E]'
                          : 'border-white/10 text-[#9C9990] hover:text-[#F4F1EA]'
                      }`}
                    >
                      Season {season.seasonNumber}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeTab === 'episodes' && isSeries && (
              <>
                {episodesLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="h-20 rounded-lg bg-[#0A0B0E] border border-white/[0.06] animate-pulse"
                      />
                    ))}
                  </div>
                ) : currentSeason ? (
                  <div className="space-y-3">
                    {currentSeason.episodes.map((ep) => {
                      const epKey = `s${currentSeason.seasonNumber}e${ep.episodeNumber}`;
                      const isWatched = watchedKeys.includes(epKey);
                      return (
                        <div
                          key={epKey}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.08]"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs font-mono text-[#9C9990] tabular-nums">
                              <span>
                                S{currentSeason.seasonNumber} E{ep.episodeNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{ep.durationMin}m</span>
                            </div>
                            <h4 className="text-sm font-semibold text-[#F4F1EA]">{ep.title}</h4>
                            <p className="text-xs text-[#9C9990] leading-relaxed">{ep.synopsis}</p>
                          </div>

                          <button
                            type="button"
                            onClick={() => void toggleEpisodeWatched(resolvedItem.id, epKey)}
                            aria-pressed={isWatched}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isWatched
                                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                                : 'border-white/10 text-[#C8C4BA] hover:border-white/25'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isWatched ? 'Watched' : 'Mark Watched'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#9C9990] py-4">
                    Episode guide is available directly on the official streaming site above.
                  </p>
                )}
              </>
            )}

            {activeTab === 'similar' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {similarTitles.map((match) => (
                  <button
                    key={match.item.id}
                    type="button"
                    onClick={() => onSelectTitle(match.item)}
                    className="group text-left bg-[#0A0B0E] border border-white/[0.08] rounded-xl overflow-hidden hover:border-white/25 transition-colors cursor-pointer"
                  >
                    <div className="aspect-[3/4] w-full overflow-hidden">
                      <CinemaPoster item={match.item} className="w-full h-full" />
                    </div>
                    <div className="p-3.5">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#E4B86E]">{match.similarityPercent}% similar</span>
                        <span className="text-[#9C9990]">{match.item.year}</span>
                      </div>
                      <h4 className="mt-1 text-sm font-semibold text-[#F4F1EA] group-hover:text-[#D8A85A] transition-colors truncate">
                        {match.item.title}
                      </h4>
                      <p className="mt-1 text-xs text-[#9C9990] line-clamp-1">
                        {match.sharedTraits.join(' · ')}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

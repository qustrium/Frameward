import { Lock, RotateCcw, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { useFrameward } from '../context/FramewardContext';
import { findSimilarTitles } from '../engine/localRecommender';
import type { MediaTitle } from '../types/media';
import { MediaCard } from './MediaCard';
import type { AppRoute } from './TopBar';

interface ForYouViewProps {
  onSelectTitle: (item: MediaTitle) => void;
  onNavigate: (route: AppRoute) => void;
}

export function ForYouView({ onSelectTitle, onNavigate }: ForYouViewProps) {
  const {
    catalog,
    tasteProfile,
    recommendations,
    interactions,
    setReaction,
    resetLocalModel,
  } = useFrameward();

  const topGenres = useMemo(() => {
    return Object.entries(tasteProfile.genreWeights)
      .filter(([, w]) => w > 0.2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [tasteProfile.genreWeights]);

  const topMoods = useMemo(() => {
    return Object.entries(tasteProfile.moodWeights)
      .filter(([, w]) => w > 0.2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [tasteProfile.moodWeights]);

  const preferredPace = useMemo(() => {
    const entries = Object.entries(tasteProfile.paceWeights).sort((a, b) => b[1] - a[1]);
    return entries[0]?.[1] > 0.2 ? entries[0][0] : null;
  }, [tasteProfile.paceWeights]);

  const topRecommendations = recommendations.slice(0, 12);
  const unratedSamples = useMemo(() => {
    return catalog.filter(
      (item) => !interactions[item.id] || interactions[item.id].reaction === 'none'
    ).slice(0, 4);
  }, [catalog, interactions]);

  const anchorSection = useMemo(() => {
    const lovedOrLiked = Object.values(interactions)
      .filter((r) => r.reaction === 'love' || r.reaction === 'like')
      .sort((a, b) => {
        if (a.reaction !== b.reaction) return a.reaction === 'love' ? -1 : 1;
        return b.updatedAtMs - a.updatedAtMs;
      });
    if (lovedOrLiked.length === 0) return null;
    const anchor = catalog.find((item) => item.id === lovedOrLiked[0].titleId);
    if (!anchor) return null;
    const matches = findSimilarTitles(anchor, catalog, tasteProfile, interactions, 4);
    return { anchor, matches };
  }, [catalog, interactions, tasteProfile]);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#D8A85A]">
            <Lock className="w-3.5 h-3.5" />
            <span>100% OFFLINE LOCAL ENGINE</span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
            Tailored For Your Taste
          </h1>
          <p className="mt-2 text-sm text-[#9C9990] max-w-2xl">
            Ranked locally in your browser from your likes, loves, dislikes, wishlist, and imported
            platform watch history. Zero external AI calls or tracking.
          </p>
        </div>

        {tasteProfile.interactionCount > 0 && (
          <button
            type="button"
            onClick={() => void resetLocalModel()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#B5B2A9] hover:text-[#F4F1EA] hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Local Model</span>
          </button>
        )}
      </div>

      {/* Learned Taste Profile Summary */}
      <section className="bg-[#13151B] border border-white/[0.08] rounded-xl p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div>
            <p className="text-xs font-mono text-[#9C9990]">Signals Learned</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#F4F1EA]">
              {tasteProfile.interactionCount}
            </p>
            <p className="mt-1 text-xs text-[#6E6C66]">
              Updates instantaneously on every click
            </p>
          </div>

          <div>
            <p className="text-xs font-mono text-[#9C9990]">Leading Genres</p>
            <p className="mt-1.5 text-sm font-medium text-[#F4F1EA] leading-relaxed">
              {topGenres.length > 0
                ? topGenres.map(([g]) => g).join(' · ')
                : 'Rate a few titles below'}
            </p>
          </div>

          <div>
            <p className="text-xs font-mono text-[#9C9990]">Preferred Tone</p>
            <p className="mt-1.5 text-sm font-medium text-[#F4F1EA] leading-relaxed">
              {topMoods.length > 0
                ? topMoods.map(([m]) => m).join(' · ')
                : 'Learning from your reactions'}
            </p>
          </div>

          <div>
            <p className="text-xs font-mono text-[#9C9990]">Pacing Bias</p>
            <p className="mt-1.5 text-sm font-medium text-[#F4F1EA] capitalize">
              {preferredPace ? `${preferredPace} pacing` : 'Balanced'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="mt-1 text-xs text-[#D8A85A] hover:underline cursor-pointer"
            >
              Inspect full vector weights
            </button>
          </div>
        </div>
      </section>

      {/* Quick Calibration Strip when model is fresh */}
      {tasteProfile.interactionCount < 3 && unratedSamples.length > 0 && (
        <section className="bg-[#13151B] border border-[#D8A85A]/30 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D8A85A]" />
              <h2 className="text-base font-semibold text-[#F4F1EA]">
                Quick Taste Calibration
              </h2>
            </div>
            <span className="text-xs text-[#9C9990]">
              Tap Love, Like, or Not for Me to sharpen your local model immediately
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {unratedSamples.map((sample) => (
              <div
                key={sample.id}
                className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.08] flex flex-col justify-between gap-3"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectTitle(sample)}
                    className="text-left text-sm font-semibold text-[#F4F1EA] hover:text-[#D8A85A] cursor-pointer"
                  >
                    {sample.title}
                  </button>
                  <p className="mt-0.5 text-xs text-[#9C9990]">
                    {sample.year} · {sample.genres.slice(0, 2).join(' / ')}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void setReaction(sample.id, 'love')}
                    className="flex-1 py-1.5 text-xs font-medium rounded-md border border-white/10 text-[#E4B86E] hover:border-[#D8A85A] cursor-pointer"
                  >
                    Love
                  </button>
                  <button
                    type="button"
                    onClick={() => void setReaction(sample.id, 'like')}
                    className="flex-1 py-1.5 text-xs font-medium rounded-md border border-white/10 text-[#DEDAD0] hover:border-white/30 cursor-pointer"
                  >
                    Like
                  </button>
                  <button
                    type="button"
                    onClick={() => void setReaction(sample.id, 'not_for_me')}
                    className="flex-1 py-1.5 text-xs font-medium rounded-md border border-white/10 text-[#9C9990] hover:text-rose-300 cursor-pointer"
                  >
                    Pass
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ranked Personalized Grid */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-semibold">
            Recommended For You
          </h2>
          <span className="text-xs font-mono text-[#9C9990] tabular-nums">
            Top {topRecommendations.length} ranked locally
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {topRecommendations.map((rec) => (
            <MediaCard
              key={rec.item.id}
              item={rec.item}
              matchPercent={rec.matchPercent}
              reasonLine={rec.reasons.join(' · ')}
              onSelect={onSelectTitle}
            />
          ))}
        </div>
      </section>

      {/* Anchor-based Similar Picks */}
      {anchorSection && anchorSection.matches.length > 0 && (
        <section className="space-y-5 pt-4 border-t border-white/[0.08]">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold">
              Because you appreciated {anchorSection.anchor.title}
            </h2>
            <span className="text-xs font-mono text-[#9C9990]">Local neighbor similarity</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {anchorSection.matches.map((match) => (
              <MediaCard
                key={match.item.id}
                item={match.item}
                matchPercent={match.similarityPercent}
                reasonLine={match.sharedTraits.join(' · ')}
                onSelect={onSelectTitle}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

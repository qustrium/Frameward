import { Bookmark, Heart, ThumbsDown, ThumbsUp } from 'lucide-react';
import { STREAMING_PLATFORMS } from '../data/platforms';
import { useFrameward } from '../context/FramewardContext';
import type { MediaTitle } from '../types/media';
import { CinemaPoster } from './CinemaPoster';

interface MediaCardProps {
  item: MediaTitle;
  matchPercent?: number;
  reasonLine?: string;
  onSelect: (item: MediaTitle) => void;
}

export function MediaCard({ item, matchPercent, reasonLine, onSelect }: MediaCardProps) {
  const { interactions, watchlist, setReaction, toggleWatchlist } = useFrameward();
  const reaction = interactions[item.id]?.reaction || 'none';
  const inWatchlist = Boolean(watchlist[item.id]);

  const platformNames = item.platforms
    .slice(0, 3)
    .map((p) => STREAMING_PLATFORMS[p.platformId].shortName)
    .join(' · ');

  return (
    <article className="group flex flex-col bg-[#13151B] border border-white/[0.08] rounded-xl overflow-hidden transition-colors hover:border-white/20">
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative aspect-[3/4] w-full text-left overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D8A85A]"
      >
        <CinemaPoster item={item} className="w-full h-full" />
        {typeof matchPercent === 'number' && (
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs font-mono text-[#F4F1EA] drop-shadow">
            <span className="tabular-nums font-medium text-[#E4B86E]">
              {matchPercent}% match
            </span>
            <span className="tabular-nums text-[#F4F1EA]/80">{item.rating.toFixed(1)}</span>
          </div>
        )}
      </button>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          {/* Unboxed metadata with typographic separators (Zero-Pill Discipline) */}
          <div className="flex items-center gap-1.5 text-xs text-[#9C9990] tabular-nums">
            <span>{item.year}</span>
            <span aria-hidden="true">·</span>
            <span>{item.mediaType === 'series' ? 'Series' : `${item.runtimeMin}m`}</span>
            <span aria-hidden="true">·</span>
            <span>{item.genres.slice(0, 2).join(' / ')}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(item)}
            className="mt-1.5 block text-left w-full cursor-pointer group/title"
          >
            <h3 className="text-base font-semibold text-[#F4F1EA] group-hover/title:text-[#D8A85A] transition-colors leading-snug line-clamp-1">
              {item.title}
            </h3>
          </button>

          <p className="mt-1 text-xs text-[#B5B2A9] truncate">{platformNames}</p>

          {reasonLine && (
            <p className="mt-2 text-xs text-[#9C9990] leading-relaxed line-clamp-2">
              {reasonLine}
            </p>
          )}
        </div>

        {/* Interactive preference controls */}
        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Love"
              aria-label={`Love ${item.title}`}
              aria-pressed={reaction === 'love'}
              onClick={() => void setReaction(item.id, 'love')}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                reaction === 'love'
                  ? 'bg-[#D8A85A]/15 border-[#D8A85A]/60 text-[#E4B86E]'
                  : 'border-white/[0.06] text-[#9C9990] hover:text-[#F4F1EA] hover:border-white/15'
              }`}
            >
              <Heart className={`w-4 h-4 ${reaction === 'love' ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              title="Like"
              aria-label={`Like ${item.title}`}
              aria-pressed={reaction === 'like'}
              onClick={() => void setReaction(item.id, 'like')}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                reaction === 'like'
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'border-white/[0.06] text-[#9C9990] hover:text-[#F4F1EA] hover:border-white/15'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Not for me"
              aria-label={`Not for me: ${item.title}`}
              aria-pressed={reaction === 'not_for_me'}
              onClick={() => void setReaction(item.id, 'not_for_me')}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                reaction === 'not_for_me'
                  ? 'bg-rose-500/15 border-rose-500/50 text-rose-300'
                  : 'border-white/[0.06] text-[#9C9990] hover:text-[#F4F1EA] hover:border-white/15'
              }`}
            >
              <ThumbsDown className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            title={inWatchlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            aria-label={inWatchlist ? `Remove ${item.title} from wishlist` : `Add ${item.title} to wishlist`}
            aria-pressed={inWatchlist}
            onClick={() => void toggleWatchlist(item)}
            className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              inWatchlist
                ? 'bg-[#D8A85A] border-[#D8A85A] text-[#0A0B0E]'
                : 'border-white/[0.08] text-[#C8C4BA] hover:text-[#F4F1EA] hover:border-white/20'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${inWatchlist ? 'fill-current' : ''}`} />
            <span>{inWatchlist ? 'Saved' : 'Wishlist'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export type PlatformId =
  | 'netflix'
  | 'prime_video'
  | 'apple_tv'
  | 'max'
  | 'disney_plus'
  | 'hulu'
  | 'mubi'
  | 'peacock'
  | 'paramount_plus';

export type MediaType = 'movie' | 'series';

export type GenreKey =
  | 'Sci-Fi'
  | 'Thriller'
  | 'Drama'
  | 'Mystery'
  | 'Crime'
  | 'Comedy'
  | 'Animation'
  | 'Documentary'
  | 'Horror'
  | 'Romance'
  | 'Action'
  | 'Fantasy'
  | 'History'
  | 'Music';

export type MoodKey =
  | 'Cerebral'
  | 'Atmospheric'
  | 'Tense'
  | 'Melancholic'
  | 'Witty'
  | 'Visceral'
  | 'Heartfelt'
  | 'Surreal'
  | 'Contemplative'
  | 'Kinetic';

export type PaceKey = 'deliberate' | 'steady' | 'brisk' | 'relentless';

export type EraKey = 'classic' | 'modern_90s_00s' | '2010s' | 'contemporary';

export type ReactionType = 'love' | 'like' | 'not_for_me' | 'none';

export type WatchlistStatus = 'queued' | 'watching' | 'completed';

export interface StreamingPlatform {
  id: PlatformId;
  name: string;
  shortName: string;
  accentHex: string;
  officialHomeUrl: string;
  viewingActivityUrl: string;
  supportsCsvImport: boolean;
  csvGuide: string;
  buildWatchUrl: (title: string, slug?: string) => string;
}

export interface PlatformOffer {
  platformId: PlatformId;
  availability: 'subscription' | 'rent' | 'buy';
  quality: '4K Dolby Vision' | '4K HDR' | 'HD';
  directUrl: string;
}

export interface EpisodeItem {
  episodeNumber: number;
  title: string;
  durationMin: number;
  synopsis: string;
}

export interface SeasonData {
  seasonNumber: number;
  year: number;
  episodes: EpisodeItem[];
}

export interface PosterArtwork {
  imageUrl?: string;
  motif: 'noir_horizon' | 'orbital_ring' | 'brutalist_grid' | 'amber_aperture' | 'velvet_curtain' | 'chromatic_prism';
  paletteFrom: string;
  paletteTo: string;
  accentColor: string;
}

export interface MediaTitle {
  id: string;
  title: string;
  mediaType: MediaType;
  year: number;
  era: EraKey;
  directorOrCreator: string;
  cast: string[];
  runtimeMin: number;
  rating: number;
  maturity: string;
  synopsis: string;
  editorialNote: string;
  genres: GenreKey[];
  moods: MoodKey[];
  pace: PaceKey;
  platforms: PlatformOffer[];
  seasons?: SeasonData[];
  artwork: PosterArtwork;
}

export interface UserInteractionRecord {
  titleId: string;
  reaction: ReactionType;
  watchedEpisodeKeys: string[];
  watchedEpisodesCount: number;
  updatedAtMs: number;
}

export interface WatchlistRecord {
  titleId: string;
  title: string;
  mediaType: MediaType;
  status: WatchlistStatus;
  notes: string;
  addedAtMs: number;
  updatedAtMs: number;
}

export interface PlatformConnectionRecord {
  platformId: PlatformId;
  platformName: string;
  connected: boolean;
  connectionMethod: 'subscription' | 'portal_sync' | 'csv_import';
  importedCount: number;
  connectedAtMs: number;
  updatedAtMs: number;
}

export interface LocalTasteProfile {
  genreWeights: Record<string, number>;
  moodWeights: Record<string, number>;
  paceWeights: Record<string, number>;
  eraWeights: Record<string, number>;
  directorWeights: Record<string, number>;
  interactionCount: number;
  lastTrainedMs: number;
}

export interface RankedRecommendation {
  item: MediaTitle;
  score: number;
  matchPercent: number;
  reasons: string[];
  anchorTitle?: string;
}

export interface SimilarTitleMatch {
  item: MediaTitle;
  similarityPercent: number;
  sharedTraits: string[];
}

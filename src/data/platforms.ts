import type { PlatformId, StreamingPlatform } from '../types/media';

export const STREAMING_PLATFORMS: Record<PlatformId, StreamingPlatform> = {
  netflix: {
    id: 'netflix',
    name: 'Netflix',
    shortName: 'Netflix',
    accentHex: '#E50914',
    officialHomeUrl: 'https://www.netflix.com',
    viewingActivityUrl: 'https://www.netflix.com/viewingactivity',
    supportsCsvImport: true,
    csvGuide:
      'Open Netflix Viewing Activity, click "Download all" at the bottom to save NetflixViewingHistory.csv, then drop the file here. Parsed 100% locally in your browser.',
    buildWatchUrl: (title: string) =>
      `https://www.netflix.com/search?q=${encodeURIComponent(title)}`,
  },
  prime_video: {
    id: 'prime_video',
    name: 'Prime Video',
    shortName: 'Prime Video',
    accentHex: '#00A8E1',
    officialHomeUrl: 'https://www.amazon.com/Prime-Video/b?node=2676882011',
    viewingActivityUrl: 'https://www.amazon.com/gp/video/settings/watch-history',
    supportsCsvImport: true,
    csvGuide:
      'Visit Amazon Video Watch History to review recently streamed titles, or import an exported CSV / title list to calibrate your local taste profile.',
    buildWatchUrl: (title: string) =>
      `https://www.amazon.com/s?k=${encodeURIComponent(title)}&i=instant-video`,
  },
  apple_tv: {
    id: 'apple_tv',
    name: 'Apple TV+',
    shortName: 'Apple TV+',
    accentHex: '#E5E7EB',
    officialHomeUrl: 'https://tv.apple.com',
    viewingActivityUrl: 'https://tv.apple.com',
    supportsCsvImport: true,
    csvGuide:
      'Connect your Apple TV+ subscription to prioritize Originals in your feed and quickly mark watched series or import a personal watch log.',
    buildWatchUrl: (title: string) =>
      `https://tv.apple.com/search?term=${encodeURIComponent(title)}`,
  },
  max: {
    id: 'max',
    name: 'Max',
    shortName: 'Max',
    accentHex: '#3B82F6',
    officialHomeUrl: 'https://www.max.com',
    viewingActivityUrl: 'https://play.max.com',
    supportsCsvImport: true,
    csvGuide:
      'Link your Max subscription to surface HBO prestige series and studio releases, and sync titles you have already completed.',
    buildWatchUrl: (title: string) =>
      `https://play.max.com/search?q=${encodeURIComponent(title)}`,
  },
  disney_plus: {
    id: 'disney_plus',
    name: 'Disney+',
    shortName: 'Disney+',
    accentHex: '#38BDF8',
    officialHomeUrl: 'https://www.disneyplus.com',
    viewingActivityUrl: 'https://www.disneyplus.com',
    supportsCsvImport: true,
    csvGuide:
      'Connect Disney+ to highlight included titles across your watchlist and calibrate local recommendations from your favorites.',
    buildWatchUrl: (title: string) =>
      `https://www.disneyplus.com/search?q=${encodeURIComponent(title)}`,
  },
  hulu: {
    id: 'hulu',
    name: 'Hulu',
    shortName: 'Hulu',
    accentHex: '#1CE783',
    officialHomeUrl: 'https://www.hulu.com',
    viewingActivityUrl: 'https://www.hulu.com/account',
    supportsCsvImport: true,
    csvGuide:
      'Connect Hulu to unlock seamless deep links for FX series, indie premieres, and your active queue.',
    buildWatchUrl: (title: string) =>
      `https://www.hulu.com/search?q=${encodeURIComponent(title)}`,
  },
  mubi: {
    id: 'mubi',
    name: 'MUBI',
    shortName: 'MUBI',
    accentHex: '#D8A85A',
    officialHomeUrl: 'https://mubi.com',
    viewingActivityUrl: 'https://mubi.com',
    supportsCsvImport: true,
    csvGuide:
      'Connect MUBI to surface curated cinema, festival selections, and arthouse restorations alongside mainstream services.',
    buildWatchUrl: (title: string) =>
      `https://mubi.com/en/us/search?query=${encodeURIComponent(title)}`,
  },
  peacock: {
    id: 'peacock',
    name: 'Peacock',
    shortName: 'Peacock',
    accentHex: '#FBBF24',
    officialHomeUrl: 'https://www.peacocktv.com',
    viewingActivityUrl: 'https://www.peacocktv.com/watch/playback',
    supportsCsvImport: true,
    csvGuide:
      'Connect Peacock to include NBCUniversal premieres, live sports replays, and cinema releases in your unified feed.',
    buildWatchUrl: (title: string) =>
      `https://www.peacocktv.com/watch/search?q=${encodeURIComponent(title)}`,
  },
  paramount_plus: {
    id: 'paramount_plus',
    name: 'Paramount+',
    shortName: 'Paramount+',
    accentHex: '#3B82F6',
    officialHomeUrl: 'https://www.paramountplus.com',
    viewingActivityUrl: 'https://www.paramountplus.com/account/',
    supportsCsvImport: true,
    csvGuide:
      'Connect Paramount+ to sync Showtime prestige drama, Paramount studio films, and series queues.',
    buildWatchUrl: (title: string) =>
      `https://www.paramountplus.com/search/?query=${encodeURIComponent(title)}`,
  },
};

export const PLATFORM_LIST: StreamingPlatform[] = Object.values(STREAMING_PLATFORMS);

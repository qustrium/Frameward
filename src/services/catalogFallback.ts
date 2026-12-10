import { STREAMING_PLATFORMS } from '../data/platforms';
import type {
  EraKey,
  GenreKey,
  MediaTitle,
  MoodKey,
  PaceKey,
  PlatformId,
  PlatformOffer,
  PosterArtwork,
  SeasonData,
} from '../types/media';

const TVMAZE_BASE_URL = 'https://api.tvmaze.com';

const TVMAZE_PAGES = [310, 290, 250, 220, 180, 120, 60, 20, 0, 270, 240, 200, 150, 90, 40];

const GLOBAL_ITUNES_FEEDS_PAGE_0 = [
  'https://itunes.apple.com/us/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/gb/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/in/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/ca/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/au/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/sg/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/us/rss/topvideorentals/limit=60/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4401/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4402/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4405/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4408/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4416/json',
];

const GLOBAL_ITUNES_FEEDS_PAGE_1 = [
  'https://itunes.apple.com/ie/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/za/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/nz/rss/topmovies/limit=60/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4403/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4404/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4410/json',
  'https://itunes.apple.com/us/rss/topmovies/limit=60/genre=4412/json',
  'https://itunes.apple.com/gb/rss/topmovies/limit=60/genre=4401/json',
  'https://itunes.apple.com/in/rss/topmovies/limit=60/genre=4405/json',
];

const MOTIFS: PosterArtwork['motif'][] = [
  'noir_horizon',
  'orbital_ring',
  'brutalist_grid',
  'amber_aperture',
  'velvet_curtain',
  'chromatic_prism',
];

const PALETTES: Array<{ from: string; to: string; accent: string }> = [
  { from: '#0F1B24', to: '#1E2A33', accent: '#E09F5A' },
  { from: '#121821', to: '#222D3A', accent: '#6BA3BE' },
  { from: '#1E1815', to: '#35271F', accent: '#D8A85A' },
  { from: '#1A111D', to: '#2F1B33', accent: '#E0607E' },
  { from: '#141714', to: '#232822', accent: '#A99E67' },
  { from: '#161A1E', to: '#262E35', accent: '#7FA9A0' },
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function stripHtmlTags(raw: string | null | undefined): string {
  if (!raw) return 'Synopsis available on official streaming platform.';
  return raw.replace(/<[^>]*>/g, '').trim() || 'Synopsis available on official streaming platform.';
}

function inferEra(year: number): EraKey {
  if (year >= 2020) return 'contemporary';
  if (year >= 2010) return '2010s';
  if (year >= 1990) return 'modern_90s_00s';
  return 'classic';
}

function mapGenres(rawGenres: string[] = []): GenreKey[] {
  const mapped = new Set<GenreKey>();
  for (const raw of rawGenres) {
    const t = raw.toLowerCase();
    if (t.includes('science') || t.includes('sci-fi')) mapped.add('Sci-Fi');
    else if (t.includes('thriller')) mapped.add('Thriller');
    else if (t.includes('drama')) mapped.add('Drama');
    else if (t.includes('mystery')) mapped.add('Mystery');
    else if (t.includes('crime')) mapped.add('Crime');
    else if (t.includes('comedy')) mapped.add('Comedy');
    else if (t.includes('animation') || t.includes('anime')) mapped.add('Animation');
    else if (t.includes('documentary')) mapped.add('Documentary');
    else if (t.includes('horror')) mapped.add('Horror');
    else if (t.includes('romance')) mapped.add('Romance');
    else if (t.includes('action') || t.includes('adventure')) mapped.add('Action');
    else if (t.includes('fantasy') || t.includes('supernatural')) mapped.add('Fantasy');
    else if (t.includes('history') || t.includes('war')) mapped.add('History');
    else if (t.includes('music')) mapped.add('Music');
  }
  if (mapped.size === 0) mapped.add('Drama');
  return Array.from(mapped).slice(0, 4);
}

function inferMoodsAndPace(genres: GenreKey[]): { moods: MoodKey[]; pace: PaceKey } {
  const moods = new Set<MoodKey>();
  let pace: PaceKey = 'steady';

  if (genres.includes('Thriller') || genres.includes('Crime') || genres.includes('Horror')) {
    moods.add('Tense');
    moods.add('Atmospheric');
    pace = 'brisk';
  }
  if (genres.includes('Sci-Fi') || genres.includes('Mystery')) {
    moods.add('Cerebral');
    moods.add('Atmospheric');
    pace = 'deliberate';
  }
  if (genres.includes('Drama') || genres.includes('Romance') || genres.includes('History')) {
    moods.add('Contemplative');
    moods.add('Heartfelt');
  }
  if (genres.includes('Comedy')) {
    moods.add('Witty');
    pace = 'brisk';
  }
  if (genres.includes('Action')) {
    moods.add('Kinetic');
    moods.add('Visceral');
    pace = 'relentless';
  }
  if (genres.includes('Animation') || genres.includes('Fantasy')) {
    moods.add('Surreal');
    moods.add('Heartfelt');
  }
  if (genres.includes('Documentary') || genres.includes('Music')) {
    moods.add('Contemplative');
    moods.add('Heartfelt');
  }

  if (moods.size === 0) {
    moods.add('Atmospheric');
    moods.add('Contemplative');
  }

  return { moods: Array.from(moods).slice(0, 3), pace };
}

function resolvePlatformIdsFromTvMaze(
  webChannelName?: string | null,
  networkName?: string | null
): PlatformId[] {
  const combined = `${webChannelName || ''} ${networkName || ''}`.toLowerCase();
  const platforms = new Set<PlatformId>();

  if (combined.includes('netflix')) platforms.add('netflix');
  if (
    combined.includes('prime video') ||
    combined.includes('amazon') ||
    combined.includes('freevee') ||
    combined.includes('mgm') ||
    /\bbbc\b/.test(combined) ||
    /\bitv\b/.test(combined) ||
    combined.includes('britbox')
  ) {
    platforms.add('prime_video');
  }
  if (combined.includes('apple tv')) platforms.add('apple_tv');
  if (
    combined.includes('hbo') ||
    /\bmax\b/.test(combined) ||
    combined.includes('adult swim') ||
    combined.includes('cartoon network')
  ) {
    platforms.add('max');
  }
  if (
    combined.includes('disney') ||
    combined.includes('national geographic') ||
    combined.includes('marvel')
  ) {
    platforms.add('disney_plus');
  }
  if (
    combined.includes('hulu') ||
    /\bfx\b/.test(combined) ||
    /\bfxx\b/.test(combined) ||
    /\babc\b/.test(combined) ||
    /\bfox\b/.test(combined) ||
    combined.includes('freeform')
  ) {
    platforms.add('hulu');
  }
  if (
    combined.includes('peacock') ||
    /\bnbc\b/.test(combined) ||
    combined.includes('syfy') ||
    combined.includes('usa network') ||
    combined.includes('bravo')
  ) {
    platforms.add('peacock');
  }
  if (
    combined.includes('paramount') ||
    combined.includes('showtime') ||
    /\bcbs\b/.test(combined) ||
    combined.includes('comedy central') ||
    combined.includes('nickelodeon') ||
    /\bmtv\b/.test(combined)
  ) {
    platforms.add('paramount_plus');
  }
  if (combined.includes('mubi') || combined.includes('criterion') || combined.includes('ifc')) {
    platforms.add('mubi');
  }

  return Array.from(platforms);
}

interface RawTvMazeShow {
  id?: number;
  name?: string;
  genres?: string[];
  premiered?: string;
  averageRuntime?: number;
  runtime?: number;
  rating?: { average?: number | null };
  summary?: string | null;
  officialSite?: string | null;
  image?: { medium?: string | null; original?: string | null } | null;
  webChannel?: { name?: string | null } | null;
  network?: { name?: string | null } | null;
}

function mapTvMazeShow(show: RawTvMazeShow, allowGenericPlatform = false): MediaTitle | null {
  if (!show?.id || !show?.name) return null;
  let platformIds = resolvePlatformIdsFromTvMaze(show.webChannel?.name, show.network?.name);
  if (platformIds.length === 0) {
    if (!allowGenericPlatform) return null;
    platformIds = ['prime_video', 'apple_tv'];
  }

  const title = show.name.trim();
  const safeId = `tvm_${show.id}`;
  const year = show.premiered ? Number(show.premiered.slice(0, 4)) || 2023 : 2023;
  const genres = mapGenres(show.genres || []);
  const { moods, pace } = inferMoodsAndPace(genres);
  const runtimeMin = Math.max(15, Math.min(180, show.averageRuntime || show.runtime || 45));
  const rawScore = typeof show.rating?.average === 'number' ? show.rating.average : 7.6;
  const rating = Number(Math.min(9.6, Math.max(5.5, rawScore)).toFixed(1));

  const offers: PlatformOffer[] = platformIds.map((pid) => {
    const fallbackUrl = STREAMING_PLATFORMS[pid].buildWatchUrl(title);
    const official =
      show.officialSite && show.officialSite.startsWith('https://') ? show.officialSite : null;
    return {
      platformId: pid,
      availability: 'subscription',
      quality:
        pid === 'apple_tv' || pid === 'netflix' || pid === 'disney_plus'
          ? '4K Dolby Vision'
          : '4K HDR',
      directUrl: official && pid === platformIds[0] ? official : fallbackUrl,
    };
  });

  const h = hashString(safeId + title);
  const palette = PALETTES[h % PALETTES.length];
  const motif = MOTIFS[h % MOTIFS.length];
  const sourceLabel = show.webChannel?.name || show.network?.name || 'Streaming';
  const rawImage = show.image?.medium || show.image?.original || '';
  const imageUrl = rawImage.startsWith('http://')
    ? rawImage.replace(/^http:\/\//, 'https://')
    : rawImage.startsWith('https://')
      ? rawImage
      : undefined;

  return {
    id: safeId,
    title,
    mediaType: 'series',
    year,
    era: inferEra(year),
    directorOrCreator: `${sourceLabel} Original`,
    cast: ['Series Cast'],
    runtimeMin,
    rating,
    maturity: genres.includes('Crime') || genres.includes('Horror') ? 'TV-MA' : 'TV-14',
    synopsis: stripHtmlTags(show.summary).slice(0, 1000),
    editorialNote: `Synced from ${sourceLabel} series directory.`,
    genres,
    moods,
    pace,
    platforms: offers,
    artwork: {
      ...(imageUrl ? { imageUrl } : {}),
      motif,
      paletteFrom: palette.from,
      paletteTo: palette.to,
      accentColor: palette.accent,
    },
  };
}

interface RawItunesRssEntry {
  id?: { attributes?: { 'im:id'?: string } };
  'im:name'?: { label?: string };
  'im:artist'?: { label?: string };
  'im:releaseDate'?: { label?: string };
  'im:image'?: Array<{ label?: string }>;
  category?: { attributes?: { label?: string } };
  summary?: { label?: string };
  link?: Array<{ attributes?: { href?: string; rel?: string } }> | { attributes?: { href?: string } };
}

function mapItunesRssMovie(entry: RawItunesRssEntry): MediaTitle | null {
  const id = entry.id?.attributes?.['im:id'];
  const rawTitle = entry['im:name']?.label?.trim();
  if (!id || !rawTitle) return null;

  const title = rawTitle.replace(/\s*\(\d{4}\)$/, '').trim();
  const safeId = `ap_${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const releaseStr = entry['im:releaseDate']?.label;
  const year = releaseStr ? Number(releaseStr.slice(0, 4)) || 2024 : 2024;
  const category = entry.category?.attributes?.label || 'Drama';
  const genres = mapGenres([category]);
  const { moods, pace } = inferMoodsAndPace(genres);
  const director = (entry['im:artist']?.label || 'Featured Director').trim();

  let appleUrl = STREAMING_PLATFORMS.apple_tv.buildWatchUrl(title);
  if (Array.isArray(entry.link)) {
    const alt = entry.link.find((l) => l.attributes?.rel === 'alternate')?.attributes?.href;
    if (alt && alt.startsWith('https://')) appleUrl = alt;
  } else if (entry.link?.attributes?.href?.startsWith('https://')) {
    appleUrl = entry.link.attributes.href;
  }

  const rssImages = Array.isArray(entry['im:image']) ? entry['im:image'] : [];
  const rawImg = rssImages[rssImages.length - 1]?.label || '';
  const imageUrl = rawImg.startsWith('https://')
    ? rawImg.replace(/\/\d+x\d+bb\.[a-z]+$/i, '/400x600bb.jpg')
    : undefined;

  const offers: PlatformOffer[] = [
    {
      platformId: 'apple_tv',
      availability: 'rent',
      quality: '4K Dolby Vision',
      directUrl: appleUrl,
    },
    {
      platformId: 'prime_video',
      availability: 'rent',
      quality: '4K HDR',
      directUrl: STREAMING_PLATFORMS.prime_video.buildWatchUrl(title),
    },
  ];

  const h = hashString(safeId + title);
  const palette = PALETTES[h % PALETTES.length];
  const motif = MOTIFS[h % MOTIFS.length];

  return {
    id: safeId,
    title,
    mediaType: 'movie',
    year: Math.min(2030, Math.max(1920, year)),
    era: inferEra(year),
    directorOrCreator: director,
    cast: ['Feature Cast'],
    runtimeMin: 114,
    rating: Number((7.2 + ((h % 18) / 10)).toFixed(1)),
    maturity: genres.includes('Horror') || genres.includes('Thriller') ? 'R' : 'PG-13',
    synopsis: (entry.summary?.label || `${title} (${year})`).trim().slice(0, 1000),
    editorialNote: 'Synced from global cinema charts across Apple TV and Prime Video.',
    genres,
    moods,
    pace,
    platforms: offers,
    artwork: {
      ...(imageUrl ? { imageUrl } : {}),
      motif,
      paletteFrom: palette.from,
      paletteTo: palette.to,
      accentColor: palette.accent,
    },
  };
}

interface RawItunesSearchItem {
  kind?: string;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  primaryGenreName?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  longDescription?: string;
  shortDescription?: string;
  contentAdvisoryRating?: string;
  artworkUrl100?: string;
  trackViewUrl?: string;
}

function mapItunesSearchMovie(item: RawItunesSearchItem): MediaTitle | null {
  if (item.kind !== 'feature-movie' || !item.trackId || !item.trackName) return null;
  const title = item.trackName.trim();
  const safeId = `ap_${item.trackId}`;
  const year = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) || 2020 : 2020;
  const genres = mapGenres(item.primaryGenreName ? [item.primaryGenreName] : []);
  const { moods, pace } = inferMoodsAndPace(genres);
  const runtimeMin =
    typeof item.trackTimeMillis === 'number' && item.trackTimeMillis > 0
      ? Math.max(30, Math.min(320, Math.round(item.trackTimeMillis / 60000)))
      : 112;
  const rawImg = item.artworkUrl100 || '';
  const imageUrl = rawImg.startsWith('https://')
    ? rawImg.replace(/\/\d+x\d+bb\.[a-z]+$/i, '/400x600bb.jpg')
    : undefined;
  const appleUrl =
    item.trackViewUrl && item.trackViewUrl.startsWith('https://')
      ? item.trackViewUrl
      : STREAMING_PLATFORMS.apple_tv.buildWatchUrl(title);

  const offers: PlatformOffer[] = [
    {
      platformId: 'apple_tv',
      availability: 'rent',
      quality: '4K Dolby Vision',
      directUrl: appleUrl,
    },
    {
      platformId: 'prime_video',
      availability: 'rent',
      quality: '4K HDR',
      directUrl: STREAMING_PLATFORMS.prime_video.buildWatchUrl(title),
    },
  ];

  const h = hashString(safeId + title);
  const palette = PALETTES[h % PALETTES.length];
  const motif = MOTIFS[h % MOTIFS.length];

  return {
    id: safeId,
    title,
    mediaType: 'movie',
    year: Math.min(2030, Math.max(1920, year)),
    era: inferEra(year),
    directorOrCreator: (item.artistName || 'Featured Director').trim(),
    cast: ['Feature Cast'],
    runtimeMin,
    rating: Number((7.2 + ((h % 18) / 10)).toFixed(1)),
    maturity: item.contentAdvisoryRating || 'PG-13',
    synopsis: (item.longDescription || item.shortDescription || `${title} (${year})`).trim().slice(0, 1000),
    editorialNote: 'Synced live across digital cinema catalogs.',
    genres,
    moods,
    pace,
    platforms: offers,
    artwork: {
      ...(imageUrl ? { imageUrl } : {}),
      motif,
      paletteFrom: palette.from,
      paletteTo: palette.to,
      accentColor: palette.accent,
    },
  };
}

function dedupeAndInterleave(chunks: MediaTitle[][]): MediaTitle[] {
  const bySig = new Map<string, MediaTitle>();
  const maxLen = chunks.reduce((max, arr) => Math.max(max, arr.length), 0);

  for (let i = 0; i < maxLen; i++) {
    for (const chunk of chunks) {
      const item = chunk[i];
      if (!item) continue;
      const sig = `${item.title.toLowerCase().replace(/[^a-z0-9]/g, '')}_${item.year}_${item.mediaType}`;
      if (!bySig.has(sig)) {
        bySig.set(sig, item);
      }
    }
  }
  return Array.from(bySig.values());
}

export async function syncFallbackCatalogPage(
  platformFilter: 'all' | PlatformId,
  pageIndex: number
): Promise<{ items: MediaTitle[]; hasNextPage: boolean }> {
  const batchSize = 3;
  const startIdx = (pageIndex * batchSize) % TVMAZE_PAGES.length;
  const pagesToFetch = [
    TVMAZE_PAGES[startIdx % TVMAZE_PAGES.length],
    TVMAZE_PAGES[(startIdx + 1) % TVMAZE_PAGES.length],
    TVMAZE_PAGES[(startIdx + 2) % TVMAZE_PAGES.length],
  ];

  const tvTasks: Array<Promise<MediaTitle[]>> = pagesToFetch.map((pg) =>
    fetch(`${TVMAZE_BASE_URL}/shows?page=${pg}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((shows: RawTvMazeShow[]) => {
        if (!Array.isArray(shows)) return [];
        const mapped = shows
          .map((s) => mapTvMazeShow(s, false))
          .filter((x): x is MediaTitle => x !== null)
          .sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));
        if (platformFilter !== 'all') {
          return mapped
            .filter((item) => item.platforms.some((p) => p.platformId === platformFilter))
            .slice(0, 45);
        }
        return mapped.slice(0, 40);
      })
      .catch(() => [])
  );

  const movieFeeds =
    pageIndex === 0
      ? GLOBAL_ITUNES_FEEDS_PAGE_0
      : pageIndex === 1
        ? GLOBAL_ITUNES_FEEDS_PAGE_1
        : [];

  const movieTasks: Array<Promise<MediaTitle[]>> =
    movieFeeds.length > 0 &&
    (platformFilter === 'all' ||
      platformFilter === 'apple_tv' ||
      platformFilter === 'prime_video')
      ? movieFeeds.map((feedUrl) =>
          fetch(feedUrl)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              const entries: RawItunesRssEntry[] = Array.isArray(data?.feed?.entry)
                ? data.feed.entry
                : [];
              return entries
                .map(mapItunesRssMovie)
                .filter((x): x is MediaTitle => x !== null)
                .slice(0, 40);
            })
            .catch(() => [] as MediaTitle[])
        )
      : [];

  const [tvChunks, movieChunks] = await Promise.all([
    Promise.all(tvTasks),
    Promise.all(movieTasks),
  ]);

  const interleaved = dedupeAndInterleave([...movieChunks, ...tvChunks]);
  return {
    items: interleaved,
    hasNextPage: (pageIndex + 1) * batchSize < TVMAZE_PAGES.length,
  };
}

export async function searchFallbackCatalog(queryText: string): Promise<MediaTitle[]> {
  const clean = queryText.trim();
  if (!clean) return [];

  const [tvResult, itunesResult] = await Promise.all([
    fetch(`${TVMAZE_BASE_URL}/search/shows?q=${encodeURIComponent(clean)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((results: Array<{ show?: RawTvMazeShow }>) => {
        if (!Array.isArray(results)) return [];
        return results
          .map((entry) => (entry?.show ? mapTvMazeShow(entry.show, true) : null))
          .filter((x): x is MediaTitle => x !== null)
          .slice(0, 20);
      })
      .catch(() => [] as MediaTitle[]),

    fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&country=us&limit=25`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { results?: RawItunesSearchItem[] } | null) => {
        const list = Array.isArray(data?.results) ? data.results : [];
        return list
          .map(mapItunesSearchMovie)
          .filter((x): x is MediaTitle => x !== null)
          .slice(0, 16);
      })
      .catch(() => [] as MediaTitle[]),
  ]);

  return [...itunesResult, ...tvResult];
}

export async function fetchFallbackSeriesEpisodes(title: string): Promise<SeasonData[]> {
  const clean = title.trim();
  if (!clean) return [];
  try {
    const resp = await fetch(
      `${TVMAZE_BASE_URL}/singlesearch/shows?q=${encodeURIComponent(clean)}&embed=episodes`
    );
    if (!resp.ok) return [];
    const show = (await resp.json()) as {
      _embedded?: {
        episodes?: Array<{
          season?: number;
          number?: number;
          name?: string;
          runtime?: number;
          airdate?: string;
          summary?: string;
        }>;
      };
    };
    const episodes = show?._embedded?.episodes || [];
    if (episodes.length === 0) return [];

    const seasonsMap = new Map<number, SeasonData>();
    for (const ep of episodes) {
      const sNum = typeof ep.season === 'number' && ep.season > 0 ? ep.season : 1;
      const eNum = typeof ep.number === 'number' && ep.number > 0 ? ep.number : 1;
      const year = ep.airdate ? Number(ep.airdate.slice(0, 4)) || 2024 : 2024;
      if (!seasonsMap.has(sNum)) {
        seasonsMap.set(sNum, { seasonNumber: sNum, year, episodes: [] });
      }
      seasonsMap.get(sNum)!.episodes.push({
        episodeNumber: eNum,
        title: ep.name || `Episode ${eNum}`,
        durationMin: typeof ep.runtime === 'number' && ep.runtime > 0 ? ep.runtime : 45,
        synopsis: stripHtmlTags(ep.summary),
      });
    }
    return Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
  } catch {
    return [];
  }
}

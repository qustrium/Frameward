import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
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
} from './src/types/media.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const JUSTWATCH_GRAPHQL_URL = 'https://apis.justwatch.com/graphql';
const TVMAZE_BASE_URL = 'https://api.tvmaze.com';

const PLATFORM_SHORT_MAP: Record<string, PlatformId> = {
  nfx: 'netflix',
  nfa: 'netflix',
  nfk: 'netflix',
  amp: 'prime_video',
  pva: 'prime_video',
  atp: 'apple_tv',
  itu: 'apple_tv',
  mxx: 'max',
  dnp: 'disney_plus',
  hlu: 'hulu',
  mbi: 'mubi',
  pct: 'peacock',
  pcp: 'peacock',
  ppp: 'paramount_plus',
  ppe: 'paramount_plus',
};

const PLATFORM_TO_PACKAGES: Record<PlatformId, string[]> = {
  netflix: ['nfx', 'nfa'],
  prime_video: ['amp', 'pva'],
  apple_tv: ['atp', 'itu'],
  max: ['mxx'],
  disney_plus: ['dnp'],
  hulu: ['hlu'],
  mubi: ['mbi'],
  peacock: ['pct', 'pcp'],
  paramount_plus: ['ppp', 'ppe'],
};

const ALL_PACKAGES = Object.values(PLATFORM_TO_PACKAGES).flat();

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

function mapGenres(rawGenres: Array<{ translation?: string }> = []): GenreKey[] {
  const mapped = new Set<GenreKey>();
  for (const g of rawGenres) {
    const t = (g.translation || '').toLowerCase();
    if (t.includes('science') || t.includes('sci-fi')) mapped.add('Sci-Fi');
    else if (t.includes('thriller')) mapped.add('Thriller');
    else if (t.includes('drama')) mapped.add('Drama');
    else if (t.includes('mystery')) mapped.add('Mystery');
    else if (t.includes('crime')) mapped.add('Crime');
    else if (t.includes('comedy')) mapped.add('Comedy');
    else if (t.includes('animation')) mapped.add('Animation');
    else if (t.includes('documentary')) mapped.add('Documentary');
    else if (t.includes('horror')) mapped.add('Horror');
    else if (t.includes('romance')) mapped.add('Romance');
    else if (t.includes('action') || t.includes('adventure')) mapped.add('Action');
    else if (t.includes('fantasy')) mapped.add('Fantasy');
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

function inferEra(year: number): EraKey {
  if (year >= 2020) return 'contemporary';
  if (year >= 2010) return '2010s';
  if (year >= 1990) return 'modern_90s_00s';
  return 'classic';
}

function buildFallbackUrl(platformId: PlatformId, title: string): string {
  const q = encodeURIComponent(title);
  switch (platformId) {
    case 'netflix':
      return `https://www.netflix.com/search?q=${q}`;
    case 'prime_video':
      return `https://www.amazon.com/s?k=${q}&i=instant-video`;
    case 'apple_tv':
      return `https://tv.apple.com/search?term=${q}`;
    case 'max':
      return `https://play.max.com/search?q=${q}`;
    case 'disney_plus':
      return `https://www.disneyplus.com/search?q=${q}`;
    case 'hulu':
      return `https://www.hulu.com/search?q=${q}`;
    case 'mubi':
      return `https://mubi.com/en/us/search?query=${q}`;
    case 'peacock':
      return `https://www.peacocktv.com/watch/search?q=${q}`;
    case 'paramount_plus':
      return `https://www.paramountplus.com/search/?query=${q}`;
  }
}

interface RawJustWatchEdge {
  node?: {
    id?: string;
    objectType?: string;
    content?: {
      title?: string;
      originalReleaseYear?: number;
      shortDescription?: string;
      runtime?: number;
      ageCertification?: string;
      posterUrl?: string;
      genres?: Array<{ translation?: string }>;
      credits?: Array<{ role?: string; name?: string }>;
      scoring?: { imdbScore?: number; tmdbScore?: number };
    };
    offers?: Array<{
      monetizationType?: string;
      presentationType?: string;
      standardWebURL?: string;
      package?: { shortName?: string; clearName?: string };
    }>;
  };
}

function mapJustWatchNode(edge: RawJustWatchEdge): MediaTitle | null {
  const node = edge.node;
  const content = node?.content;
  if (!node?.id || !content?.title) return null;

  const title = content.title.trim();
  const safeId = `jw_${node.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const mediaType = node.objectType === 'SHOW' ? 'series' : 'movie';
  const year = typeof content.originalReleaseYear === 'number' ? content.originalReleaseYear : 2024;
  const genres = mapGenres(content.genres);
  const { moods, pace } = inferMoodsAndPace(genres);

  const directors = (content.credits || [])
    .filter((c) => c.role === 'DIRECTOR' && c.name)
    .map((c) => c.name as string);
  const cast = Array.from(
    new Set(
      (content.credits || [])
        .filter((c) => c.role === 'ACTOR' && c.name)
        .map((c) => c.name as string)
    )
  ).slice(0, 4);

  const offerMap = new Map<PlatformId, PlatformOffer>();
  for (const rawOffer of node.offers || []) {
    const shortName = rawOffer.package?.shortName || '';
    const platformId = PLATFORM_SHORT_MAP[shortName];
    if (!platformId) continue;

    const availability: PlatformOffer['availability'] =
      rawOffer.monetizationType === 'RENT'
        ? 'rent'
        : rawOffer.monetizationType === 'BUY'
          ? 'buy'
          : 'subscription';

    const quality: PlatformOffer['quality'] =
      rawOffer.presentationType === '_4K' || rawOffer.presentationType === '4K'
        ? '4K Dolby Vision'
        : rawOffer.presentationType === 'HD'
          ? '4K HDR'
          : 'HD';

    const directUrl =
      rawOffer.standardWebURL && rawOffer.standardWebURL.startsWith('https://')
        ? rawOffer.standardWebURL
        : buildFallbackUrl(platformId, title);

    const existing = offerMap.get(platformId);
    // Prefer subscription over rent/buy when multiple offers exist on same service
    if (!existing || (existing.availability !== 'subscription' && availability === 'subscription')) {
      offerMap.set(platformId, {
        platformId,
        availability,
        quality,
        directUrl,
      });
    }
  }

  const platforms = Array.from(offerMap.values());
  if (platforms.length === 0) return null;

  const score =
    typeof content.scoring?.imdbScore === 'number' && content.scoring.imdbScore > 0
      ? content.scoring.imdbScore
      : typeof content.scoring?.tmdbScore === 'number' && content.scoring.tmdbScore > 0
        ? content.scoring.tmdbScore
        : 7.8;

  const h = hashString(safeId + title);
  const palette = PALETTES[h % PALETTES.length];
  const motif = MOTIFS[h % MOTIFS.length];
  const rawPoster = content.posterUrl?.trim();
  const imageUrl = rawPoster
    ? rawPoster.startsWith('http')
      ? rawPoster
      : `https://images.justwatch.com${rawPoster}`
    : undefined;

  return {
    id: safeId,
    title,
    mediaType,
    year,
    era: inferEra(year),
    directorOrCreator: directors[0] || (mediaType === 'series' ? 'Series Ensemble' : 'Feature Film'),
    cast: cast.length > 0 ? cast : ['Ensemble Cast'],
    runtimeMin: typeof content.runtime === 'number' && content.runtime > 0 ? content.runtime : mediaType === 'series' ? 48 : 112,
    rating: Number(Math.min(9.6, Math.max(5.5, score)).toFixed(1)),
    maturity: content.ageCertification || (mediaType === 'series' ? 'TV-14' : 'PG-13'),
    synopsis:
      content.shortDescription?.trim() ||
      `${title} (${year}) available across ${platforms.length} streaming platform(s).`,
    editorialNote: `Live catalog sync across ${platforms.map((p) => p.platformId.replace('_', ' ')).join(', ')}.`,
    genres,
    moods,
    pace,
    platforms,
    artwork: {
      ...(imageUrl ? { imageUrl } : {}),
      motif,
      paletteFrom: palette.from,
      paletteTo: palette.to,
      accentColor: palette.accent,
    },
  };
}

async function queryJustWatch(options: {
  first: number;
  after?: string | null;
  packages?: string[];
  searchQuery?: string;
  objectTypes?: Array<'MOVIE' | 'SHOW'>;
}) {
  const filterParts: string[] = [];
  if (options.packages && options.packages.length > 0) {
    filterParts.push(`packages: ${JSON.stringify(options.packages)}`);
  }
  if (options.searchQuery && options.searchQuery.trim()) {
    filterParts.push(`searchQuery: ${JSON.stringify(options.searchQuery.trim())}`);
  }
  if (options.objectTypes && options.objectTypes.length > 0) {
    filterParts.push(`objectTypes: [${options.objectTypes.join(', ')}]`);
  }

  const filterClause = filterParts.length > 0 ? `, filter: { ${filterParts.join(', ')} }` : '';
  const afterClause = options.after ? `, after: ${JSON.stringify(options.after)}` : '';

  const graphqlQuery = `
    query {
      popularTitles(country: "US", first: ${Math.min(60, Math.max(1, options.first))}${afterClause}${filterClause}) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            id
            objectType
            content(country: "US", language: "en") {
              title
              originalReleaseYear
              shortDescription
              runtime
              ageCertification
              posterUrl(profile: S592, format: JPG)
              genres { translation(language: "en") }
              credits { role name }
              scoring { imdbScore tmdbScore }
            }
            offers(country: "US", platform: WEB) {
              monetizationType
              presentationType
              standardWebURL
              package { shortName clearName }
            }
          }
        }
      }
    }
  `;

  const response = await fetch(JUSTWATCH_GRAPHQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: graphqlQuery }),
  });

  if (!response.ok) {
    throw new Error(`Catalog upstream error (${response.status})`);
  }

  const json = (await response.json()) as {
    data?: {
      popularTitles?: {
        pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
        edges?: RawJustWatchEdge[];
      };
    };
  };

  const popular = json.data?.popularTitles;
  const items = (popular?.edges || [])
    .map(mapJustWatchNode)
    .filter((x): x is MediaTitle => x !== null);

  return {
    items,
    hasNextPage: Boolean(popular?.pageInfo?.hasNextPage),
    endCursor: popular?.pageInfo?.endCursor || null,
  };
}

function stripHtmlTags(raw: string | null | undefined): string {
  if (!raw) return 'Episode synopsis available on official streaming site.';
  return raw.replace(/<[^>]*>/g, '').trim() || 'Episode synopsis available on official streaming site.';
}

async function fetchSeriesEpisodesFromTvMaze(title: string): Promise<SeasonData[]> {
  const url = `${TVMAZE_BASE_URL}/singlesearch/shows?q=${encodeURIComponent(title)}&embed=episodes`;
  const resp = await fetch(url);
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
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Sync popular movies & series across all or specific streaming platforms
  app.get('/api/catalog/sync', async (req, res) => {
    try {
      const platformParam = String(req.query.platform || 'all') as 'all' | PlatformId;
      const cursor = typeof req.query.cursor === 'string' && req.query.cursor ? req.query.cursor : null;
      const limit = Math.min(60, Math.max(10, Number(req.query.limit || 40)));
      const mediaType = String(req.query.type || 'all');

      const packages =
        platformParam !== 'all' && PLATFORM_TO_PACKAGES[platformParam]
          ? PLATFORM_TO_PACKAGES[platformParam]
          : ALL_PACKAGES;

      const objectTypes: Array<'MOVIE' | 'SHOW'> | undefined =
        mediaType === 'movie'
          ? ['MOVIE']
          : mediaType === 'series'
            ? ['SHOW']
            : undefined;

      const result = await queryJustWatch({
        first: limit,
        after: cursor,
        packages,
        objectTypes,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Catalog sync failed';
      res.status(502).json({ error: message, items: [], hasNextPage: false, endCursor: null });
    }
  });

  // Live global search across all streaming movies & series
  app.get('/api/catalog/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) {
        res.json({ items: [], hasNextPage: false, endCursor: null });
        return;
      }

      const result = await queryJustWatch({
        first: 30,
        searchQuery: q,
        packages: ALL_PACKAGES,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Catalog search failed';
      res.status(502).json({ error: message, items: [], hasNextPage: false, endCursor: null });
    }
  });

  // Dynamic season & episode sync for any series
  app.get('/api/series/episodes', async (req, res) => {
    try {
      const title = String(req.query.title || '').trim();
      if (!title) {
        res.json({ seasons: [] });
        return;
      }
      const seasons = await fetchSeriesEpisodesFromTvMaze(title);
      res.json({ seasons });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Episode lookup failed';
      res.status(502).json({ error: message, seasons: [] });
    }
  });

  // Hydrate missing poster URLs for previously cached JustWatch items
  app.get('/api/catalog/posters', async (req, res) => {
    try {
      const rawIds = String(req.query.ids || '')
        .split(',')
        .map((id) => id.trim())
        .filter((id) => /^jw_[a-zA-Z0-9_-]+$/.test(id))
        .slice(0, 60);

      if (rawIds.length === 0) {
        res.json({ posters: {} });
        return;
      }

      const jwIds = rawIds.map((id) => id.replace(/^jw_/, ''));
      const graphqlQuery = `
        query {
          nodes(ids: ${JSON.stringify(jwIds)}) {
            ... on MovieOrShow {
              id
              content(country: "US", language: "en") {
                posterUrl(profile: S592, format: JPG)
              }
            }
          }
        }
      `;

      const response = await fetch(JUSTWATCH_GRAPHQL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: graphqlQuery }),
      });

      if (!response.ok) {
        res.status(502).json({ posters: {} });
        return;
      }

      const json = (await response.json()) as {
        data?: { nodes?: Array<{ id?: string; content?: { posterUrl?: string } } | null> };
      };

      const posters: Record<string, string> = {};
      for (const node of json.data?.nodes || []) {
        const p = node?.content?.posterUrl?.trim();
        if (node?.id && p) {
          posters[`jw_${node.id}`] = p.startsWith('http') ? p : `https://images.justwatch.com${p}`;
        }
      }

      res.json({ posters });
    } catch {
      res.status(502).json({ posters: {} });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/Frameward', express.static(distDir));
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Frameward server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

import type {
  LocalTasteProfile,
  MediaTitle,
  PlatformId,
  RankedRecommendation,
  SimilarTitleMatch,
  UserInteractionRecord,
  WatchlistRecord,
} from '../types/media';

const DEFAULT_HALF_LIFE_DAYS = 90;

export function createEmptyTasteProfile(): LocalTasteProfile {
  return {
    genreWeights: {},
    moodWeights: {},
    paceWeights: {},
    eraWeights: {},
    directorWeights: {},
    interactionCount: 0,
    lastTrainedMs: Date.now(),
  };
}

function addWeight(map: Record<string, number>, key: string, delta: number) {
  map[key] = Number(((map[key] || 0) + delta).toFixed(4));
}

function clampWeight(value: number, min = -6, max = 8): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Pure offline, deterministic online-learning engine.
 * Computes user preference vectors exclusively in-memory / on-device from
 * explicit feedback (love/like/not_for_me), wishlist additions, episode progress,
 * and locally parsed platform watch history.
 */
export function trainLocalTasteProfile(
  catalog: MediaTitle[],
  interactions: Record<string, UserInteractionRecord>,
  watchlist: Record<string, WatchlistRecord>,
  importedTitleIds: string[] = [],
  nowMs: number = Date.now()
): LocalTasteProfile {
  const profile = createEmptyTasteProfile();
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const importedSet = new Set(importedTitleIds);
  let totalSignals = 0;

  const applySignal = (item: MediaTitle, rawSignal: number, timestampMs: number) => {
    const ageDays = Math.max(0, (nowMs - timestampMs) / (1000 * 60 * 60 * 24));
    const recencyFactor = Math.max(0.45, Math.exp(-ageDays / DEFAULT_HALF_LIFE_DAYS));
    const signal = rawSignal * recencyFactor;

    const genreShare = signal / Math.max(1, Math.sqrt(item.genres.length));
    for (const genre of item.genres) {
      addWeight(profile.genreWeights, genre, genreShare);
    }

    const moodShare = (signal * 0.9) / Math.max(1, Math.sqrt(item.moods.length));
    for (const mood of item.moods) {
      addWeight(profile.moodWeights, mood, moodShare);
    }

    addWeight(profile.paceWeights, item.pace, signal * 0.65);
    addWeight(profile.eraWeights, item.era, signal * 0.4);
    addWeight(profile.directorWeights, item.directorOrCreator, signal * 0.85);
    totalSignals += 1;
  };

  for (const record of Object.values(interactions)) {
    const item = byId.get(record.titleId);
    if (!item) continue;

    if (record.reaction === 'love') {
      applySignal(item, 2.6, record.updatedAtMs || nowMs);
    } else if (record.reaction === 'like') {
      applySignal(item, 1.35, record.updatedAtMs || nowMs);
    } else if (record.reaction === 'not_for_me') {
      applySignal(item, -2.4, record.updatedAtMs || nowMs);
    }

    if (record.watchedEpisodesCount > 0 && record.reaction !== 'not_for_me') {
      const episodeBoost = Math.min(1.4, record.watchedEpisodesCount * 0.35);
      applySignal(item, episodeBoost, record.updatedAtMs || nowMs);
    }
  }

  for (const wl of Object.values(watchlist)) {
    const item = byId.get(wl.titleId);
    if (!item) continue;
    if (interactions[wl.titleId]?.reaction === 'not_for_me') continue;
    const statusBoost = wl.status === 'completed' ? 1.15 : 0.8;
    applySignal(item, statusBoost, wl.updatedAtMs || nowMs);
  }

  for (const titleId of importedSet) {
    const item = byId.get(titleId);
    if (!item) continue;
    if (interactions[titleId]?.reaction === 'not_for_me') continue;
    applySignal(item, 1.05, nowMs);
  }

  for (const key of Object.keys(profile.genreWeights)) {
    profile.genreWeights[key] = clampWeight(profile.genreWeights[key]);
  }
  for (const key of Object.keys(profile.moodWeights)) {
    profile.moodWeights[key] = clampWeight(profile.moodWeights[key]);
  }
  for (const key of Object.keys(profile.paceWeights)) {
    profile.paceWeights[key] = clampWeight(profile.paceWeights[key]);
  }
  for (const key of Object.keys(profile.eraWeights)) {
    profile.eraWeights[key] = clampWeight(profile.eraWeights[key]);
  }
  for (const key of Object.keys(profile.directorWeights)) {
    profile.directorWeights[key] = clampWeight(profile.directorWeights[key]);
  }

  profile.interactionCount = totalSignals;
  profile.lastTrainedMs = nowMs;
  return profile;
}

function getPositiveAnchors(
  catalog: MediaTitle[],
  interactions: Record<string, UserInteractionRecord>
): MediaTitle[] {
  const byId = new Map(catalog.map((i) => [i.id, i]));
  const anchors: MediaTitle[] = [];
  for (const record of Object.values(interactions)) {
    if (record.reaction === 'love' || record.reaction === 'like') {
      const item = byId.get(record.titleId);
      if (item) anchors.push(item);
    }
  }
  return anchors;
}

export function computePairwiseSimilarity(
  a: MediaTitle,
  b: MediaTitle,
  profile?: LocalTasteProfile
): { score: number; sharedTraits: string[] } {
  const sharedGenres = a.genres.filter((g) => b.genres.includes(g));
  const sharedMoods = a.moods.filter((m) => b.moods.includes(m));
  const unionGenres = new Set([...a.genres, ...b.genres]).size;
  const unionMoods = new Set([...a.moods, ...b.moods]).size;

  const genreSim = unionGenres > 0 ? sharedGenres.length / unionGenres : 0;
  const moodSim = unionMoods > 0 ? sharedMoods.length / unionMoods : 0;
  const paceSim = a.pace === b.pace ? 1 : 0;
  const eraSim = a.era === b.era ? 1 : 0;
  const creatorSim = a.directorOrCreator === b.directorOrCreator ? 1 : 0;

  let tasteMod = 0;
  if (profile && profile.interactionCount > 0) {
    for (const g of sharedGenres) {
      tasteMod += Math.max(0, (profile.genreWeights[g] || 0) * 0.03);
    }
    for (const m of sharedMoods) {
      tasteMod += Math.max(0, (profile.moodWeights[m] || 0) * 0.025);
    }
  }

  const rawScore =
    genreSim * 0.44 +
    moodSim * 0.31 +
    paceSim * 0.1 +
    eraSim * 0.05 +
    creatorSim * 0.1 +
    Math.min(0.12, tasteMod);

  const sharedTraits: string[] = [];
  if (creatorSim > 0) sharedTraits.push(`Same creator (${a.directorOrCreator})`);
  sharedGenres.slice(0, 2).forEach((g) => sharedTraits.push(g));
  sharedMoods.slice(0, 2).forEach((m) => sharedTraits.push(`${m} tone`));
  if (paceSim > 0 && sharedTraits.length < 3) sharedTraits.push(`${a.pace} pacing`);

  return { score: Math.min(0.99, rawScore), sharedTraits };
}

export function findSimilarTitles(
  target: MediaTitle,
  catalog: MediaTitle[],
  profile: LocalTasteProfile,
  interactions: Record<string, UserInteractionRecord>,
  limit = 4
): SimilarTitleMatch[] {
  return catalog
    .filter((candidate) => candidate.id !== target.id)
    .filter((candidate) => interactions[candidate.id]?.reaction !== 'not_for_me')
    .map((candidate) => {
      const { score, sharedTraits } = computePairwiseSimilarity(target, candidate, profile);
      const similarityPercent = Math.max(54, Math.min(98, Math.round(52 + score * 48)));
      return {
        item: candidate,
        similarityPercent,
        sharedTraits,
      };
    })
    .sort((a, b) => b.similarityPercent - a.similarityPercent)
    .slice(0, limit);
}

export function rankRecommendations(
  catalog: MediaTitle[],
  profile: LocalTasteProfile,
  interactions: Record<string, UserInteractionRecord>,
  watchlist: Record<string, WatchlistRecord>,
  connectedPlatforms: PlatformId[] = []
): RankedRecommendation[] {
  const connectedSet = new Set(connectedPlatforms);
  const anchors = getPositiveAnchors(catalog, interactions);
  const hasTrainedData = profile.interactionCount > 0;

  const scored = catalog
    .filter((item) => interactions[item.id]?.reaction !== 'not_for_me')
    .map((item) => {
      let dotScore = 0;
      const reasonSignals: { label: string; strength: number }[] = [];

      if (hasTrainedData) {
        for (const genre of item.genres) {
          const w = profile.genreWeights[genre] || 0;
          dotScore += w * 0.9;
          if (w > 0.7) {
            reasonSignals.push({ label: genre, strength: w });
          }
        }
        for (const mood of item.moods) {
          const w = profile.moodWeights[mood] || 0;
          dotScore += w * 0.85;
          if (w > 0.6) {
            reasonSignals.push({ label: `${mood.toLowerCase()} tone`, strength: w });
          }
        }
        const paceW = profile.paceWeights[item.pace] || 0;
        dotScore += paceW * 0.55;
        if (paceW > 0.65) {
          reasonSignals.push({ label: `${item.pace} pacing`, strength: paceW });
        }

        const eraW = profile.eraWeights[item.era] || 0;
        dotScore += eraW * 0.35;

        const dirW = profile.directorWeights[item.directorOrCreator] || 0;
        dotScore += dirW * 1.1;
        if (dirW > 0.9) {
          reasonSignals.push({ label: item.directorOrCreator, strength: dirW + 1 });
        }
      } else {
        // Cold-start prior: balanced acclaim + platform availability
        dotScore += (item.rating - 7.5) * 1.25;
      }

      // Platform connection bonus
      const onConnectedPlatform = item.platforms.some((p) => connectedSet.has(p.platformId));
      if (onConnectedPlatform) {
        dotScore += 0.65;
      }

      // Slight novelty adjustment if user already rated it so Discovery highlights fresh picks first
      const userReaction = interactions[item.id]?.reaction;
      const inWatchlist = Boolean(watchlist[item.id]);
      if (userReaction === 'love' || userReaction === 'like') {
        dotScore -= 1.2;
      } else if (inWatchlist) {
        dotScore += 0.2;
      }

      // Quality tiebreaker
      dotScore += (item.rating - 8.0) * 0.45;

      // Nearest positive anchor explanation
      let bestAnchor: MediaTitle | undefined;
      let bestAnchorSim = 0;
      for (const anchor of anchors) {
        if (anchor.id === item.id) continue;
        const { score } = computePairwiseSimilarity(anchor, item, profile);
        if (score > bestAnchorSim) {
          bestAnchorSim = score;
          bestAnchor = anchor;
        }
      }

      const sortedReasons = reasonSignals
        .sort((a, b) => b.strength - a.strength)
        .map((r) => r.label)
        .filter((v, idx, arr) => arr.indexOf(v) === idx)
        .slice(0, 2);

      const reasons: string[] = [];
      if (hasTrainedData && sortedReasons.length > 0) {
        reasons.push(`Matches your affinity for ${sortedReasons.join(' & ')}`);
      }
      if (bestAnchor && bestAnchorSim >= 0.35) {
        reasons.push(`Similar structure to ${bestAnchor.title}`);
      }
      if (onConnectedPlatform) {
        reasons.push('Included on your connected platforms');
      }
      if (reasons.length === 0) {
        reasons.push(`Critically acclaimed (${item.rating.toFixed(1)} rating) · ${item.genres.slice(0, 2).join(' · ')}`);
      }

      // Logistic calibration into 64%–98% match scale
      const sigmoid = 1 / (1 + Math.exp(-dotScore * 0.38));
      const matchPercent = hasTrainedData
        ? Math.max(58, Math.min(98, Math.round(52 + sigmoid * 46)))
        : Math.max(76, Math.min(95, Math.round(72 + (item.rating - 8.0) * 14)));

      return {
        item,
        score: dotScore,
        matchPercent,
        reasons,
        anchorTitle: bestAnchor?.title,
      };
    });

  // Diversity-aware greedy re-ranking (prevents consecutive clones by same director/primary genre)
  const remaining = [...scored].sort((a, b) => b.score - a.score);
  const reranked: RankedRecommendation[] = [];
  const seenDirectors = new Map<string, number>();
  const seenPrimaryGenres = new Map<string, number>();

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestAdjusted = -Infinity;

    for (let i = 0; i < Math.min(remaining.length, 10); i++) {
      const candidate = remaining[i];
      const dirPenalty = (seenDirectors.get(candidate.item.directorOrCreator) || 0) * 0.9;
      const genrePenalty = (seenPrimaryGenres.get(candidate.item.genres[0]) || 0) * 0.32;
      const adjusted = candidate.score - dirPenalty - genrePenalty;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    const [picked] = remaining.splice(bestIdx, 1);
    reranked.push(picked);
    seenDirectors.set(
      picked.item.directorOrCreator,
      (seenDirectors.get(picked.item.directorOrCreator) || 0) + 1
    );
    seenPrimaryGenres.set(
      picked.item.genres[0],
      (seenPrimaryGenres.get(picked.item.genres[0]) || 0) + 1
    );
  }

  return reranked;
}

/**
 * Parses NetflixViewingHistory.csv ("Title","Date") or plain text / CSV watch lists
 * locally in the browser and maps recognized titles to catalog IDs.
 */
export function parseWatchHistoryCsv(
  rawText: string,
  catalog: MediaTitle[]
): { matchedIds: string[]; parsedLineCount: number; unmatchedSamples: string[] } {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { matchedIds: [], parsedLineCount: 0, unmatchedSamples: [] };
  }

  const normalizedCatalog = catalog.map((item) => ({
    id: item.id,
    normalizedTitle: item.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim(),
  }));

  const matched = new Set<string>();
  const unmatched = new Set<string>();
  let parsedLineCount = 0;

  for (const line of lines) {
    // Skip CSV header
    if (/^"?title"?\s*,/i.test(line)) continue;
    parsedLineCount += 1;

    // Extract first CSV column cleanly
    let rawTitle = line;
    if (line.startsWith('"')) {
      const closingQuote = line.indexOf('",', 1);
      rawTitle = closingQuote > 1 ? line.slice(1, closingQuote) : line.replace(/^"|"$/g, '');
    } else if (line.includes(',')) {
      rawTitle = line.split(',')[0];
    }

    // Netflix CSV appends ": Season 1: Episode Title" or ": Limited Series: ..."
    const baseTitle = rawTitle.split(':')[0].trim();
    const cleaned = baseTitle
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim();

    if (!cleaned) continue;

    const hit = normalizedCatalog.find(
      (entry) =>
        entry.normalizedTitle === cleaned ||
        (cleaned.length >= 4 && entry.normalizedTitle.includes(cleaned)) ||
        (entry.normalizedTitle.length >= 4 && cleaned.includes(entry.normalizedTitle))
    );

    if (hit) {
      matched.add(hit.id);
    } else if (unmatched.size < 5) {
      unmatched.add(baseTitle);
    }
  }

  return {
    matchedIds: Array.from(matched),
    parsedLineCount,
    unmatchedSamples: Array.from(unmatched),
  };
}

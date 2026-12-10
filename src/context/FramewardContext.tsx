import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { CATALOG_TITLES } from '../data/catalog';
import { STREAMING_PLATFORMS } from '../data/platforms';
import {
  createEmptyTasteProfile,
  rankRecommendations,
  trainLocalTasteProfile,
} from '../engine/localRecommender';
import {
  fetchFallbackSeriesEpisodes,
  searchFallbackCatalog,
  syncFallbackCatalogPage,
} from '../services/catalogFallback';
import type {
  GenreKey,
  LocalTasteProfile,
  MediaTitle,
  MoodKey,
  PaceKey,
  PlatformConnectionRecord,
  PlatformId,
  RankedRecommendation,
  ReactionType,
  SeasonData,
  UserInteractionRecord,
  WatchlistRecord,
  WatchlistStatus,
} from '../types/media';

const USER_STORAGE_PREFIX = 'frameward_user_state_v3_';

interface LocalUserState {
  interactions: Record<string, UserInteractionRecord>;
  watchlist: Record<string, WatchlistRecord>;
  platforms: Record<string, PlatformConnectionRecord>;
  importedTitleIds: string[];
}

function emptyUserState(): LocalUserState {
  return {
    interactions: {},
    watchlist: {},
    platforms: {},
    importedTitleIds: [],
  };
}

function getUserStorageKey(uid: string | null): string {
  return `${USER_STORAGE_PREFIX}${uid || 'guest'}`;
}

function loadLocalUserState(uid: string | null): LocalUserState {
  try {
    const raw = localStorage.getItem(getUserStorageKey(uid));
    if (!raw) return emptyUserState();
    const parsed = JSON.parse(raw) as Partial<LocalUserState>;
    return {
      interactions: parsed.interactions || {},
      watchlist: parsed.watchlist || {},
      platforms: parsed.platforms || {},
      importedTitleIds: Array.isArray(parsed.importedTitleIds) ? parsed.importedTitleIds : [],
    };
  } catch {
    return emptyUserState();
  }
}

function saveLocalUserState(uid: string | null, state: LocalUserState) {
  try {
    localStorage.setItem(getUserStorageKey(uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function normalizeTitleKey(title: string, year: number, mediaType: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]/g, '')}_${year}_${mediaType}`;
}

function mergeCatalogItems(base: MediaTitle[], incoming: MediaTitle[]): MediaTitle[] {
  const byId = new Map<string, MediaTitle>();
  const bySignature = new Map<string, string>();

  for (const item of base) {
    byId.set(item.id, item);
    bySignature.set(normalizeTitleKey(item.title, item.year, item.mediaType), item.id);
  }

  for (const item of incoming) {
    const sig = normalizeTitleKey(item.title, item.year, item.mediaType);
    const existingId = bySignature.get(sig) || (byId.has(item.id) ? item.id : undefined);
    if (existingId) {
      const prev = byId.get(existingId)!;
      // Merge live streaming offers and poster image onto existing entry if missing
      const mergedOffers = [...prev.platforms];
      for (const offer of item.platforms) {
        if (!mergedOffers.some((p) => p.platformId === offer.platformId)) {
          mergedOffers.push(offer);
        }
      }
      const nextImageUrl = prev.artwork.imageUrl || item.artwork.imageUrl;
      byId.set(existingId, {
        ...prev,
        platforms: mergedOffers,
        seasons: prev.seasons && prev.seasons.length > 0 ? prev.seasons : item.seasons,
        artwork: nextImageUrl && nextImageUrl !== prev.artwork.imageUrl
          ? { ...prev.artwork, imageUrl: nextImageUrl }
          : prev.artwork,
      });
    } else {
      byId.set(item.id, item);
      bySignature.set(sig, item.id);
    }
  }

  return Array.from(byId.values());
}

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

interface FramewardContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  syncStatus: 'local_only' | 'syncing' | 'synced';
  catalog: MediaTitle[];
  discoverCatalog: MediaTitle[];
  catalogSyncing: boolean;
  catalogHasMore: boolean;
  catalogSyncError: string | null;
  interactions: Record<string, UserInteractionRecord>;
  watchlist: Record<string, WatchlistRecord>;
  platforms: Record<string, PlatformConnectionRecord>;
  importedTitleIds: string[];
  tasteProfile: LocalTasteProfile;
  recommendations: RankedRecommendation[];
  connectedPlatformIds: PlatformId[];
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  syncMoreCatalog: (platformFilter?: 'all' | PlatformId, resetCursor?: boolean) => Promise<number>;
  searchLiveCatalog: (queryText: string) => Promise<MediaTitle[]>;
  loadSeriesEpisodes: (item: MediaTitle) => Promise<SeasonData[]>;
  setReaction: (titleId: string, reaction: ReactionType) => Promise<void>;
  toggleEpisodeWatched: (titleId: string, episodeKey: string) => Promise<void>;
  toggleWatchlist: (item: MediaTitle, status?: WatchlistStatus) => Promise<void>;
  updateWatchlistStatus: (titleId: string, status: WatchlistStatus, notes?: string) => Promise<void>;
  connectPlatform: (
    platformId: PlatformId,
    method: 'subscription' | 'portal_sync' | 'csv_import',
    importedIds?: string[]
  ) => Promise<void>;
  disconnectPlatform: (platformId: PlatformId) => Promise<void>;
  resetLocalModel: () => Promise<void>;
  exportLocalData: () => string;
}

const FramewardContext = createContext<FramewardContextValue | null>(null);

export function FramewardProvider({ children }: { children: React.ReactNode }) {
  const initialLocal = useMemo(() => loadLocalUserState(null), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local_only' | 'syncing' | 'synced'>('local_only');

  // Shared deterministic Discover catalog (never mutated by account-specific Firestore synced_titles or searches)
  const [syncedCatalog, setSyncedCatalog] = useState<MediaTitle[]>([]);
  // Account-specific titles restored from Firestore or fetched via live search (available to Watchlist, Modal, For You)
  const [personalSyncedTitles, setPersonalSyncedTitles] = useState<MediaTitle[]>([]);
  const [searchCatalog, setSearchCatalog] = useState<MediaTitle[]>([]);

  const [catalogSyncing, setCatalogSyncing] = useState(false);
  const [catalogHasMore, setCatalogHasMore] = useState(true);
  const [catalogSyncError, setCatalogSyncError] = useState<string | null>(null);
  const cursorMapRef = useRef<Record<string, string | null>>({});
  const fallbackPageMapRef = useRef<Record<string, number>>({});

  const [interactions, setInteractions] = useState<Record<string, UserInteractionRecord>>(
    initialLocal.interactions
  );
  const [watchlist, setWatchlist] = useState<Record<string, WatchlistRecord>>(
    initialLocal.watchlist
  );
  const [platforms, setPlatforms] = useState<Record<string, PlatformConnectionRecord>>(
    initialLocal.platforms
  );
  const [importedTitleIds, setImportedTitleIds] = useState<string[]>(
    initialLocal.importedTitleIds
  );

  const discoverCatalog = useMemo(() => {
    return mergeCatalogItems(CATALOG_TITLES, syncedCatalog);
  }, [syncedCatalog]);

  const catalog = useMemo(() => {
    return mergeCatalogItems(discoverCatalog, [...searchCatalog, ...personalSyncedTitles]);
  }, [discoverCatalog, searchCatalog, personalSyncedTitles]);

  const staticIdSet = useMemo(() => new Set(CATALOG_TITLES.map((i) => i.id)), []);
  const catalogRef = useRef<MediaTitle[]>(catalog);
  catalogRef.current = catalog;
  const userRef = useRef<User | null>(user);
  userRef.current = user;
  const activeStorageUidRef = useRef<string | null>(null);

  // Persist user-scoped local state whenever it changes
  useEffect(() => {
    saveLocalUserState(activeStorageUidRef.current, {
      interactions,
      watchlist,
      platforms,
      importedTitleIds,
    });
  }, [interactions, watchlist, platforms, importedTitleIds]);

  // Compute local taste profile deterministically on-device
  const tasteProfile = useMemo(() => {
    return trainLocalTasteProfile(catalog, interactions, watchlist, importedTitleIds);
  }, [catalog, interactions, watchlist, importedTitleIds]);

  const connectedPlatformIds = useMemo(() => {
    return Object.values(platforms)
      .filter((p) => p.connected)
      .map((p) => p.platformId);
  }, [platforms]);

  const recommendations = useMemo(() => {
    return rankRecommendations(
      catalog,
      tasteProfile,
      interactions,
      watchlist,
      connectedPlatformIds
    );
  }, [catalog, tasteProfile, interactions, watchlist, connectedPlatformIds]);

  const syncMoreCatalog = useCallback(
    async (platformFilter: 'all' | PlatformId = 'all', resetCursor = false): Promise<number> => {
      setCatalogSyncing(true);
      setCatalogSyncError(null);
      try {
        const cursorKey = platformFilter;
        const cursor = resetCursor ? null : cursorMapRef.current[cursorKey] || null;
        const params = new URLSearchParams({
          platform: platformFilter,
          limit: '40',
        });
        if (cursor) params.set('cursor', cursor);

        try {
          const resp = await fetch(`/api/catalog/sync?${params.toString()}`);
          if (resp.ok) {
            const data = (await resp.json()) as {
              items?: MediaTitle[];
              hasNextPage?: boolean;
              endCursor?: string | null;
            };
            const incoming = Array.isArray(data.items) ? data.items : [];
            if (incoming.length > 0) {
              cursorMapRef.current[cursorKey] = data.endCursor || null;
              setCatalogHasMore(Boolean(data.hasNextPage));
              setSyncedCatalog((prev) => mergeCatalogItems(prev, incoming));
              return incoming.length;
            }
          }
        } catch {
          // Fall through to browser-direct CORS catalog sync when backend /api is unavailable
        }

        const pageIdx = resetCursor ? 0 : fallbackPageMapRef.current[cursorKey] || 0;
        const fb = await syncFallbackCatalogPage(platformFilter, pageIdx);
        fallbackPageMapRef.current[cursorKey] = pageIdx + 1;
        setCatalogHasMore(fb.hasNextPage);
        if (fb.items.length > 0) {
          setSyncedCatalog((prev) => mergeCatalogItems(prev, fb.items));
        }
        return fb.items.length;
      } catch (err) {
        setCatalogSyncError(
          err instanceof Error ? err.message : 'Unable to sync catalog right now.'
        );
        return 0;
      } finally {
        setCatalogSyncing(false);
      }
    },
    []
  );

  // Initial background sync across all platforms on mount
  const initialSyncTriggeredRef = useRef(false);
  useEffect(() => {
    if (initialSyncTriggeredRef.current) return;
    initialSyncTriggeredRef.current = true;
    void syncMoreCatalog('all', true);
  }, [syncMoreCatalog]);

  // Hydrate poster URLs once for any cached or Firestore-restored jw_* items missing an imageUrl
  const hydratedPosterIdsRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const missingItems = [...syncedCatalog, ...personalSyncedTitles]
      .filter(
        (item) =>
          item.id.startsWith('jw_') &&
          !item.artwork.imageUrl &&
          !hydratedPosterIdsRef.current.has(item.id)
      )
      .slice(0, 60);

    if (missingItems.length === 0) return;
    const missingIds = missingItems.map((item) => item.id);
    missingIds.forEach((id) => hydratedPosterIdsRef.current.add(id));

    void (async () => {
      try {
        let posters: Record<string, string> = {};
        try {
          const resp = await fetch(
            `/api/catalog/posters?ids=${encodeURIComponent(missingIds.join(','))}`
          );
          if (resp.ok) {
            const data = (await resp.json()) as { posters?: Record<string, string> };
            posters = data.posters || {};
          }
        } catch {
          // Backend /api unavailable (e.g. GitHub Pages)
        }

        if (Object.keys(posters).length === 0) {
          const seriesMissing = missingItems.filter((m) => m.mediaType === 'series').slice(0, 10);
          await Promise.all(
            seriesMissing.map(async (m) => {
              const matches = await searchFallbackCatalog(m.title);
              const hit = matches.find((x) => x.artwork.imageUrl);
              if (hit?.artwork.imageUrl) {
                posters[m.id] = hit.artwork.imageUrl;
              }
            })
          );
        }

        if (Object.keys(posters).length === 0 || !isMountedRef.current) return;

        const applyPosters = (prev: MediaTitle[]) => {
          let changed = false;
          const next = prev.map((entry) => {
            const url = posters[entry.id];
            if (url && !entry.artwork.imageUrl) {
              changed = true;
              return { ...entry, artwork: { ...entry.artwork, imageUrl: url } };
            }
            return entry;
          });
          return changed ? next : prev;
        };

        setSyncedCatalog(applyPosters);
        setPersonalSyncedTitles(applyPosters);
      } catch {
        // Ignore transient poster lookup errors; CinemaPoster renders SVG fallback
      }
    })();
  }, [syncedCatalog, personalSyncedTitles]);

  const searchLiveCatalog = useCallback(async (queryText: string): Promise<MediaTitle[]> => {
    const clean = queryText.trim();
    if (!clean) return [];
    try {
      const resp = await fetch(`/api/catalog/search?q=${encodeURIComponent(clean)}`);
      if (resp.ok) {
        const data = (await resp.json()) as { items?: MediaTitle[] };
        const incoming = Array.isArray(data.items) ? data.items : [];
        if (incoming.length > 0) {
          setSearchCatalog((prev) => mergeCatalogItems(prev, incoming));
          return incoming;
        }
      }
    } catch {
      // Fall through to CORS search
    }
    const fallback = await searchFallbackCatalog(clean);
    if (fallback.length > 0) {
      setSearchCatalog((prev) => mergeCatalogItems(prev, fallback));
    }
    return fallback;
  }, []);

  const loadSeriesEpisodes = useCallback(async (item: MediaTitle): Promise<SeasonData[]> => {
    if (item.mediaType !== 'series') return [];
    if (item.seasons && item.seasons.length > 0) return item.seasons;

    try {
      const resp = await fetch(`/api/series/episodes?title=${encodeURIComponent(item.title)}`);
      if (resp.ok) {
        const data = (await resp.json()) as { seasons?: SeasonData[] };
        const seasons = Array.isArray(data.seasons) ? data.seasons : [];
        if (seasons.length > 0) {
          setSyncedCatalog((prev) =>
            prev.map((entry) => (entry.id === item.id ? { ...entry, seasons } : entry))
          );
          return seasons;
        }
      }
    } catch {
      // Fall through to CORS episode lookup
    }
    const fallbackSeasons = await fetchFallbackSeriesEpisodes(item.title);
    if (fallbackSeasons.length > 0) {
      setSyncedCatalog((prev) =>
        prev.map((entry) => (entry.id === item.id ? { ...entry, seasons: fallbackSeasons } : entry))
      );
    }
    return fallbackSeasons;
  }, []);

  // Helper to persist snapshot of any dynamically synced title that the user saves or rates
  const persistSyncedTitleSnapshot = useCallback(
    async (titleId: string, uid: string) => {
      if (staticIdSet.has(titleId)) return;
      const item = catalogRef.current.find((c) => c.id === titleId);
      if (!item) return;
      const safeId = sanitizeId(titleId);
      const path = `users/${uid}/synced_titles/${safeId}`;
      const ref = doc(db, 'users', uid, 'synced_titles', safeId);

      const safeTitle = item.title.trim().slice(0, 200) || 'Untitled';
      const safeDirector = (item.directorOrCreator || 'Featured').trim().slice(0, 160) || 'Featured';
      const safeGenres = (Array.isArray(item.genres) ? item.genres : [])
        .filter((g): g is GenreKey => typeof g === 'string' && g.trim().length > 0)
        .map((g) => g.trim().slice(0, 40))
        .slice(0, 8);
      const safeMoods = (Array.isArray(item.moods) ? item.moods : [])
        .filter((m): m is MoodKey => typeof m === 'string' && m.trim().length > 0)
        .map((m) => m.trim().slice(0, 40))
        .slice(0, 8);
      const safePace: PaceKey =
        item.pace === 'deliberate' ||
        item.pace === 'steady' ||
        item.pace === 'brisk' ||
        item.pace === 'relentless'
          ? item.pace
          : 'steady';
      const safePlatformIds = (Array.isArray(item.platforms) ? item.platforms : [])
        .map((p) => String(p?.platformId || '').trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 12);

      const payload = {
        uid,
        titleId: safeId,
        title: safeTitle,
        mediaType: item.mediaType === 'series' ? 'series' : 'movie',
        year: Math.floor(Math.min(2100, Math.max(1890, Number(item.year) || 2024))),
        directorOrCreator: safeDirector,
        runtimeMin: Math.floor(Math.min(1000, Math.max(1, Number(item.runtimeMin) || 90))),
        rating: Number(Math.min(10, Math.max(0, Number(item.rating) || 7.5)).toFixed(1)),
        synopsis: String(item.synopsis || '').slice(0, 1200),
        genres: safeGenres,
        moods: safeMoods,
        pace: safePace,
        platformIds: safePlatformIds,
        updatedAt: serverTimestamp(),
      };

      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, payload);
        } else {
          await updateDoc(ref, {
            title: payload.title,
            year: payload.year,
            directorOrCreator: payload.directorOrCreator,
            runtimeMin: payload.runtimeMin,
            rating: payload.rating,
            synopsis: payload.synopsis,
            genres: payload.genres,
            moods: payload.moods,
            pace: payload.pace,
            platformIds: payload.platformIds,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [staticIdSet]
  );

  // Listen to Firebase Auth state and keep each account's local state strictly isolated
  const prevAuthUidRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const nextUid = firebaseUser?.uid || null;
      const prevUid = prevAuthUidRef.current;

      if (prevUid !== nextUid) {
        activeStorageUidRef.current = nextUid;
        if (prevUid === undefined || prevUid !== null) {
          // On initial auth resolution with a signed-in user, or switching/signing out from an account:
          // load that specific account's scoped state so no previous account's data ever leaks.
          const scoped = loadLocalUserState(nextUid);
          setInteractions(scoped.interactions);
          setWatchlist(scoped.watchlist);
          setPlatforms(scoped.platforms);
          setImportedTitleIds(scoped.importedTitleIds);
          setPersonalSyncedTitles([]);
        }
        prevAuthUidRef.current = nextUid;
      }

      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setSyncStatus('local_only');
      }
    });
    return unsubscribe;
  }, []);

  // Keep refs to local guest records so we can push any un-synced offline items upon Google sign-in
  const latestStateRef = useRef({ watchlist, interactions, platforms });
  latestStateRef.current = { watchlist, interactions, platforms };

  const authUid = user?.uid || null;
  const authEmailVerified = Boolean(user?.emailVerified);

  // Ensure private profile exists & hydrate/sync Firestore collections when authenticated
  useEffect(() => {
    const activeUser = userRef.current;
    if (!authReady || !authUid || !authEmailVerified || !activeUser) {
      return;
    }

    const uid = authUid;
    let active = true;
    setSyncStatus('syncing');

    const syncProfileAndOfflineItems = async () => {
      const profilePath = `users/${uid}/private/profile`;
      const profileRef = doc(db, 'users', uid, 'private', 'profile');
      try {
        const snap = await getDoc(profileRef);
        const displayName =
          (activeUser.displayName || activeUser.email?.split('@')[0] || 'Viewer').trim().slice(0, 120) || 'Viewer';
        const email = (activeUser.email || 'user@example.com').trim().slice(0, 254);
        const photoUrl =
          activeUser.photoURL && activeUser.photoURL.length <= 512 ? activeUser.photoURL : undefined;

        if (!snap.exists()) {
          await setDoc(profileRef, {
            uid,
            email,
            displayName,
            ...(photoUrl ? { photoUrl } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(profileRef, {
            email,
            displayName,
            ...(photoUrl ? { photoUrl } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, profilePath);
      }

      // Push any offline watchlist/interactions/platforms created prior to sign-in if absent in cloud
      const { watchlist: localWl, interactions: localInt, platforms: localPlat } = latestStateRef.current;

      for (const wl of Object.values(localWl)) {
        const safeId = sanitizeId(wl.titleId || '');
        if (!safeId) continue;
        const wlPath = `users/${uid}/watchlist/${safeId}`;
        const ref = doc(db, 'users', uid, 'watchlist', safeId);
        let createdWatchlist = false;
        try {
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid,
              titleId: safeId,
              title: String(wl.title || 'Untitled').trim().slice(0, 200) || 'Untitled',
              mediaType: wl.mediaType === 'series' ? 'series' : 'movie',
              status:
                wl.status === 'watching' || wl.status === 'completed' ? wl.status : 'queued',
              notes: typeof wl.notes === 'string' ? wl.notes.slice(0, 500) : '',
              addedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            createdWatchlist = true;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, wlPath);
        }
        if (createdWatchlist) {
          await persistSyncedTitleSnapshot(safeId, uid);
        }
      }

      for (const rec of Object.values(localInt)) {
        if (rec.reaction === 'none' && rec.watchedEpisodesCount === 0) continue;
        const safeId = sanitizeId(rec.titleId || '');
        if (!safeId) continue;
        const intPath = `users/${uid}/interactions/${safeId}`;
        const ref = doc(db, 'users', uid, 'interactions', safeId);
        let createdInteraction = false;
        try {
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            const keys = (Array.isArray(rec.watchedEpisodeKeys) ? rec.watchedEpisodeKeys : [])
              .filter((k): k is string => typeof k === 'string' && k.length > 0)
              .map((k) => k.slice(0, 64))
              .slice(0, 200);
            const safeReaction: ReactionType =
              rec.reaction === 'love' ||
              rec.reaction === 'like' ||
              rec.reaction === 'not_for_me'
                ? rec.reaction
                : 'none';
            await setDoc(ref, {
              uid,
              titleId: safeId,
              reaction: safeReaction,
              watchedEpisodesCount: Math.floor(Math.min(200, keys.length)),
              watchedEpisodeKeys: keys,
              updatedAt: serverTimestamp(),
            });
            createdInteraction = true;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, intPath);
        }
        if (createdInteraction) {
          await persistSyncedTitleSnapshot(safeId, uid);
        }
      }

      for (const plat of Object.values(localPlat)) {
        if (!plat.connected) continue;
        const safeId = sanitizeId(plat.platformId);
        const pPath = `users/${uid}/platforms/${safeId}`;
        const ref = doc(db, 'users', uid, 'platforms', safeId);
        try {
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid,
              platformId: safeId,
              platformName: plat.platformName.slice(0, 80),
              connected: true,
              connectionMethod: plat.connectionMethod,
              importedCount: Math.floor(Math.min(50000, Math.max(0, plat.importedCount))),
              connectedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, pPath);
        }
      }
    };

    void syncProfileAndOfflineItems();

    // Subscribe to Watchlist (up to 500 items)
    const watchlistPath = `users/${uid}/watchlist`;
    const wlQuery = query(
      collection(db, 'users', uid, 'watchlist'),
      where('uid', '==', uid),
      limit(500)
    );
    const unsubWatchlist = onSnapshot(
      wlQuery,
      (snapshot) => {
        if (!active) return;
        const next: Record<string, WatchlistRecord> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const titleId = String(d.titleId || docSnap.id);
          next[titleId] = {
            titleId,
            title: String(d.title || ''),
            mediaType: d.mediaType === 'series' ? 'series' : 'movie',
            status:
              d.status === 'watching' || d.status === 'completed' ? d.status : 'queued',
            notes: typeof d.notes === 'string' ? d.notes : '',
            addedAtMs: d.addedAt?.toMillis ? d.addedAt.toMillis() : Date.now(),
            updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now(),
          };
        });
        setWatchlist(next);
        setSyncStatus('synced');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, watchlistPath)
    );

    // Subscribe to Interactions (up to 500 items)
    const interactionsPath = `users/${uid}/interactions`;
    const intQuery = query(
      collection(db, 'users', uid, 'interactions'),
      where('uid', '==', uid),
      limit(500)
    );
    const unsubInteractions = onSnapshot(
      intQuery,
      (snapshot) => {
        if (!active) return;
        const next: Record<string, UserInteractionRecord> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const titleId = String(d.titleId || docSnap.id);
          const keys = Array.isArray(d.watchedEpisodeKeys)
            ? d.watchedEpisodeKeys.filter((k): k is string => typeof k === 'string')
            : [];
          next[titleId] = {
            titleId,
            reaction:
              d.reaction === 'love' ||
              d.reaction === 'like' ||
              d.reaction === 'not_for_me'
                ? d.reaction
                : 'none',
            watchedEpisodeKeys: keys,
            watchedEpisodesCount:
              typeof d.watchedEpisodesCount === 'number' ? d.watchedEpisodesCount : keys.length,
            updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now(),
          };
        });
        setInteractions(next);
        setSyncStatus('synced');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, interactionsPath)
    );

    // Subscribe to Connected Platforms
    const platformsPath = `users/${uid}/platforms`;
    const platQuery = query(
      collection(db, 'users', uid, 'platforms'),
      where('uid', '==', uid),
      limit(20)
    );
    const unsubPlatforms = onSnapshot(
      platQuery,
      (snapshot) => {
        if (!active) return;
        const next: Record<string, PlatformConnectionRecord> = {};
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const platformId = String(d.platformId || docSnap.id) as PlatformId;
          next[platformId] = {
            platformId,
            platformName: String(d.platformName || platformId),
            connected: Boolean(d.connected),
            connectionMethod:
              d.connectionMethod === 'portal_sync' || d.connectionMethod === 'csv_import'
                ? d.connectionMethod
                : 'subscription',
            importedCount: typeof d.importedCount === 'number' ? d.importedCount : 0,
            connectedAtMs: d.connectedAt?.toMillis ? d.connectedAt.toMillis() : Date.now(),
            updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now(),
          };
        });
        setPlatforms(next);
        setSyncStatus('synced');
      },
      (err) => handleFirestoreError(err, OperationType.LIST, platformsPath)
    );

    // Subscribe to Personal Synced Title Snapshots (for Watchlist / For You without altering shared Discover)
    const syncedPath = `users/${uid}/synced_titles`;
    const syncedQuery = query(
      collection(db, 'users', uid, 'synced_titles'),
      where('uid', '==', uid),
      limit(250)
    );
    const unsubSynced = onSnapshot(
      syncedQuery,
      (snapshot) => {
        if (!active) return;
        const restored: MediaTitle[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const title = String(d.title || '');
          if (!title) return;
          const pIds = Array.isArray(d.platformIds)
            ? d.platformIds.filter((p): p is PlatformId => typeof p === 'string' && p in STREAMING_PLATFORMS)
            : [];
          const offers = pIds.map((pid) => ({
            platformId: pid,
            availability: 'subscription' as const,
            quality: '4K HDR' as const,
            directUrl: STREAMING_PLATFORMS[pid].buildWatchUrl(title),
          }));

          restored.push({
            id: String(d.titleId || docSnap.id),
            title,
            mediaType: d.mediaType === 'series' ? 'series' : 'movie',
            year: typeof d.year === 'number' ? d.year : 2024,
            era:
              typeof d.year === 'number' && d.year >= 2020
                ? 'contemporary'
                : typeof d.year === 'number' && d.year >= 2010
                  ? '2010s'
                  : 'modern_90s_00s',
            directorOrCreator: String(d.directorOrCreator || 'Featured'),
            cast: ['Ensemble Cast'],
            runtimeMin: typeof d.runtimeMin === 'number' ? d.runtimeMin : 100,
            rating: typeof d.rating === 'number' ? d.rating : 7.8,
            maturity: d.mediaType === 'series' ? 'TV-14' : 'PG-13',
            synopsis: String(d.synopsis || ''),
            editorialNote: 'Synced from your Frameward library.',
            genres: (Array.isArray(d.genres) ? d.genres : ['Drama']) as GenreKey[],
            moods: (Array.isArray(d.moods) ? d.moods : ['Atmospheric']) as MoodKey[],
            pace: (d.pace as PaceKey) || 'steady',
            platforms: offers,
            artwork: {
              motif: 'noir_horizon',
              paletteFrom: '#121821',
              paletteTo: '#222D3A',
              accentColor: '#D8A85A',
            },
          });
        });

        setPersonalSyncedTitles(restored);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, syncedPath)
    );

    return () => {
      active = false;
      unsubWatchlist();
      unsubInteractions();
      unsubPlatforms();
      unsubSynced();
    };
  }, [authReady, authUid, authEmailVerified, persistSyncedTitleSnapshot]);

  // Debounced sync of the on-device taste profile weights to Firestore private/taste_sync
  const lastSyncedSignatureRef = useRef<string>('');
  useEffect(() => {
    if (!authReady || !authUid || !authEmailVerified) return;
    if (tasteProfile.interactionCount === 0) return;

    const uid = authUid;
    const signature = JSON.stringify({
      g: tasteProfile.genreWeights,
      m: tasteProfile.moodWeights,
      p: tasteProfile.paceWeights,
      e: tasteProfile.eraWeights,
      c: tasteProfile.interactionCount,
    });
    if (signature === lastSyncedSignatureRef.current) return;

    const timer = window.setTimeout(async () => {
      const tastePath = `users/${uid}/private/taste_sync`;
      const tasteRef = doc(db, 'users', uid, 'private', 'taste_sync');
      try {
        const snap = await getDoc(tasteRef);
        const payload = {
          uid,
          genreWeights: tasteProfile.genreWeights,
          moodWeights: tasteProfile.moodWeights,
          paceWeights: tasteProfile.paceWeights,
          eraWeights: tasteProfile.eraWeights,
          interactionCount: Math.floor(tasteProfile.interactionCount),
          updatedAt: serverTimestamp(),
        };
        if (!snap.exists()) {
          await setDoc(tasteRef, payload);
        } else {
          await updateDoc(tasteRef, {
            genreWeights: payload.genreWeights,
            moodWeights: payload.moodWeights,
            paceWeights: payload.paceWeights,
            eraWeights: payload.eraWeights,
            interactionCount: payload.interactionCount,
            updatedAt: serverTimestamp(),
          });
        }
        lastSyncedSignatureRef.current = signature;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, tastePath);
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [authReady, authUid, authEmailVerified, tasteProfile]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google Sign-In.';
      setAuthError(msg);
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const persistInteractionToCloud = useCallback(
    async (record: UserInteractionRecord) => {
      if (!user || !user.emailVerified) return;
      const uid = user.uid;
      const safeTitleId = sanitizeId(record.titleId);
      const path = `users/${uid}/interactions/${safeTitleId}`;
      const ref = doc(db, 'users', uid, 'interactions', safeTitleId);
      const keys = record.watchedEpisodeKeys.slice(0, 200);
      const count = Math.floor(Math.min(200, keys.length));
      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            uid,
            titleId: safeTitleId,
            reaction: record.reaction,
            watchedEpisodesCount: count,
            watchedEpisodeKeys: keys,
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            reaction: record.reaction,
            watchedEpisodesCount: count,
            watchedEpisodeKeys: keys,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      await persistSyncedTitleSnapshot(safeTitleId, uid);
    },
    [user, persistSyncedTitleSnapshot]
  );

  const setReaction = useCallback(
    async (titleId: string, reaction: ReactionType) => {
      const safeId = sanitizeId(titleId);
      const now = Date.now();
      const current = latestStateRef.current.interactions[safeId];
      const nextReaction: ReactionType =
        current?.reaction === reaction ? 'none' : reaction;
      const updatedRecord: UserInteractionRecord = {
        titleId: safeId,
        reaction: nextReaction,
        watchedEpisodeKeys: current?.watchedEpisodeKeys || [],
        watchedEpisodesCount: current?.watchedEpisodesCount || 0,
        updatedAtMs: now,
      };
      setInteractions((prev) => ({ ...prev, [safeId]: updatedRecord }));
      await persistInteractionToCloud(updatedRecord);
    },
    [persistInteractionToCloud]
  );

  const toggleEpisodeWatched = useCallback(
    async (titleId: string, episodeKey: string) => {
      const safeId = sanitizeId(titleId);
      const safeEp = episodeKey.slice(0, 64);
      const now = Date.now();
      const current = latestStateRef.current.interactions[safeId];
      const existingKeys = current?.watchedEpisodeKeys || [];
      const hasKey = existingKeys.includes(safeEp);
      const nextKeys = hasKey
        ? existingKeys.filter((k) => k !== safeEp)
        : [...existingKeys, safeEp].slice(0, 200);
      const updatedRecord: UserInteractionRecord = {
        titleId: safeId,
        reaction: current?.reaction || 'none',
        watchedEpisodeKeys: nextKeys,
        watchedEpisodesCount: nextKeys.length,
        updatedAtMs: now,
      };
      setInteractions((prev) => ({ ...prev, [safeId]: updatedRecord }));
      await persistInteractionToCloud(updatedRecord);
    },
    [persistInteractionToCloud]
  );

  const toggleWatchlist = useCallback(
    async (item: MediaTitle, status: WatchlistStatus = 'queued') => {
      const safeId = sanitizeId(item.id);
      const existsLocally = Boolean(watchlist[safeId]);
      const now = Date.now();

      if (existsLocally) {
        setWatchlist((prev) => {
          const next = { ...prev };
          delete next[safeId];
          return next;
        });
        if (user && user.emailVerified) {
          const path = `users/${user.uid}/watchlist/${safeId}`;
          try {
            await deleteDoc(doc(db, 'users', user.uid, 'watchlist', safeId));
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        }
        return;
      }

      const record: WatchlistRecord = {
        titleId: safeId,
        title: (item.title || 'Untitled').trim().slice(0, 200) || 'Untitled',
        mediaType: item.mediaType,
        status,
        notes: '',
        addedAtMs: now,
        updatedAtMs: now,
      };
      setWatchlist((prev) => ({ ...prev, [safeId]: record }));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/watchlist/${safeId}`;
        const ref = doc(db, 'users', user.uid, 'watchlist', safeId);
        try {
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid: user.uid,
              titleId: safeId,
              title: record.title,
              mediaType: record.mediaType,
              status: record.status,
              notes: '',
              addedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(ref, {
              status: record.status,
              notes: '',
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
        await persistSyncedTitleSnapshot(safeId, user.uid);
      }
    },
    [user, watchlist, persistSyncedTitleSnapshot]
  );

  const updateWatchlistStatus = useCallback(
    async (titleId: string, status: WatchlistStatus, notes?: string) => {
      const safeId = sanitizeId(titleId);
      const existing = watchlist[safeId];
      if (!existing) return;
      const cleanNotes = (notes ?? existing.notes).slice(0, 500);
      const now = Date.now();
      setWatchlist((prev) => ({
        ...prev,
        [safeId]: { ...existing, status, notes: cleanNotes, updatedAtMs: now },
      }));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/watchlist/${safeId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'watchlist', safeId), {
            status,
            notes: cleanNotes,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user, watchlist]
  );

  const connectPlatform = useCallback(
    async (
      platformId: PlatformId,
      method: 'subscription' | 'portal_sync' | 'csv_import',
      importedIds: string[] = []
    ) => {
      const platform = STREAMING_PLATFORMS[platformId];
      const now = Date.now();
      const prevRecord = platforms[platformId];
      const mergedCount = Math.floor(
        Math.min(
          50000,
          Math.max(prevRecord?.importedCount || 0, importedIds.length) +
            (method === 'csv_import' ? importedIds.length : 0)
        )
      );

      if (importedIds.length > 0) {
        setImportedTitleIds((prev) => Array.from(new Set([...prev, ...importedIds])));
      }

      const record: PlatformConnectionRecord = {
        platformId,
        platformName: platform.name,
        connected: true,
        connectionMethod: method,
        importedCount: importedIds.length > 0 ? importedIds.length : prevRecord?.importedCount || 0,
        connectedAtMs: prevRecord?.connectedAtMs || now,
        updatedAtMs: now,
      };

      setPlatforms((prev) => ({ ...prev, [platformId]: record }));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/platforms/${platformId}`;
        const ref = doc(db, 'users', user.uid, 'platforms', platformId);
        try {
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid: user.uid,
              platformId,
              platformName: platform.name,
              connected: true,
              connectionMethod: method,
              importedCount: Math.floor(record.importedCount || mergedCount),
              connectedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(ref, {
              connected: true,
              connectionMethod: method,
              importedCount: Math.floor(record.importedCount),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      }
    },
    [platforms, user]
  );

  const disconnectPlatform = useCallback(
    async (platformId: PlatformId) => {
      const existing = platforms[platformId];
      const now = Date.now();
      setPlatforms((prev) => ({
        ...prev,
        [platformId]: {
          platformId,
          platformName: STREAMING_PLATFORMS[platformId].name,
          connected: false,
          connectionMethod: existing?.connectionMethod || 'subscription',
          importedCount: existing?.importedCount || 0,
          connectedAtMs: existing?.connectedAtMs || now,
          updatedAtMs: now,
        },
      }));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/platforms/${platformId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'platforms', platformId), {
            connected: false,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [platforms, user]
  );

  const resetLocalModel = useCallback(async () => {
    setInteractions({});
    setImportedTitleIds([]);
    if (user && user.emailVerified) {
      const path = `users/${user.uid}/private/taste_sync`;
      try {
        const ref = doc(db, 'users', user.uid, 'private', 'taste_sync');
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const empty = createEmptyTasteProfile();
          await updateDoc(ref, {
            genreWeights: empty.genreWeights,
            moodWeights: empty.moodWeights,
            paceWeights: empty.paceWeights,
            eraWeights: empty.eraWeights,
            interactionCount: 0,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  }, [user]);

  const exportLocalData = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        privacyNote: 'Generated locally on your device by Frameward. Zero external analytics.',
        tasteProfile,
        watchlist: Object.values(watchlist),
        interactions: Object.values(interactions),
        platforms: Object.values(platforms),
      },
      null,
      2
    );
  }, [tasteProfile, watchlist, interactions, platforms]);

  const value: FramewardContextValue = {
    user,
    authReady,
    authBusy,
    authError,
    syncStatus,
    catalog,
    discoverCatalog,
    catalogSyncing,
    catalogHasMore,
    catalogSyncError,
    interactions,
    watchlist,
    platforms,
    importedTitleIds,
    tasteProfile,
    recommendations,
    connectedPlatformIds,
    signInWithGoogle,
    signOutUser,
    syncMoreCatalog,
    searchLiveCatalog,
    loadSeriesEpisodes,
    setReaction,
    toggleEpisodeWatched,
    toggleWatchlist,
    updateWatchlistStatus,
    connectPlatform,
    disconnectPlatform,
    resetLocalModel,
    exportLocalData,
  };

  return <FramewardContext.Provider value={value}>{children}</FramewardContext.Provider>;
}

export function useFrameward() {
  const ctx = useContext(FramewardContext);
  if (!ctx) {
    throw new Error('useFrameward must be used inside FramewardProvider');
  }
  return ctx;
}

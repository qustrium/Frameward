import { Check, ExternalLink, Link2, Unlink, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PLATFORM_LIST, STREAMING_PLATFORMS } from '../data/platforms';
import { useFrameward } from '../context/FramewardContext';
import { parseWatchHistoryCsv } from '../engine/localRecommender';
import type { MediaTitle, PlatformId, StreamingPlatform } from '../types/media';

const SAMPLE_NETFLIX_CSV = `"Title","Date"
"Dark: Season 1: Secrets","11/14/2025"
"Mindhunter: Season 1: Episode 1","10/29/2025"
"Blade Runner 2049","10/18/2025"
"Past Lives","09/30/2025"
"Arcane: Season 2: Heavy Is the Crown","09/12/2025"`;

export function PlatformsView() {
  const { catalog, platforms, connectPlatform, disconnectPlatform, setReaction, syncMoreCatalog } =
    useFrameward();
  const [activePlatform, setActivePlatform] = useState<StreamingPlatform | null>(null);
  const [csvText, setCsvText] = useState('');
  const [selectedQuickIds, setSelectedQuickIds] = useState<string[]>([]);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const platformCatalogMap = useMemo(() => {
    const map = new Map<PlatformId, MediaTitle[]>();
    for (const p of PLATFORM_LIST) {
      map.set(
        p.id,
        catalog.filter((item) => item.platforms.some((o) => o.platformId === p.id))
      );
    }
    return map;
  }, [catalog]);

  const openModal = (platform: StreamingPlatform) => {
    setActivePlatform(platform);
    setCsvText('');
    setSelectedQuickIds([]);
    setImportFeedback(null);
    if ((platformCatalogMap.get(platform.id)?.length || 0) < 12) {
      void syncMoreCatalog(platform.id);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleRunCsvImport = async () => {
    if (!activePlatform) return;
    const result = parseWatchHistoryCsv(csvText, catalog);
    if (result.matchedIds.length === 0 && selectedQuickIds.length === 0) {
      setImportFeedback(
        `Scanned ${result.parsedLineCount} entries, but none matched titles currently in the catalog. You can still connect your subscription or select titles below.`
      );
      return;
    }

    const combined = Array.from(new Set([...result.matchedIds, ...selectedQuickIds]));
    await connectPlatform(activePlatform.id, 'csv_import', combined);
    setImportFeedback(
      `Locally parsed ${result.parsedLineCount} lines and matched ${combined.length} title(s) into your offline taste model.`
    );
  };

  const handleConnectSubscription = async () => {
    if (!activePlatform) return;
    for (const id of selectedQuickIds) {
      await setReaction(id, 'like');
    }
    await connectPlatform(
      activePlatform.id,
      selectedQuickIds.length > 0 ? 'portal_sync' : 'subscription',
      selectedQuickIds
    );
    setActivePlatform(null);
  };

  const toggleQuickId = (id: string) => {
    setSelectedQuickIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-white/[0.08] pb-6">
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
          Connected Streaming Platforms
        </h1>
        <p className="mt-2 text-sm text-[#9C9990] max-w-2xl">
          Link your active subscriptions, jump directly to each provider’s official viewing-activity
          portal, or import an exported watch history CSV locally in your browser.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {PLATFORM_LIST.map((platform) => {
          const record = platforms[platform.id];
          const isConnected = Boolean(record?.connected);
          const count = platformCatalogMap.get(platform.id)?.length || 0;

          return (
            <div
              key={platform.id}
              className="bg-[#13151B] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#F4F1EA]">{platform.name}</h2>
                    <p className="mt-1 text-xs text-[#9C9990] tabular-nums">
                      {count} indexed titles available
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      isConnected ? 'text-emerald-300' : 'text-[#9C9990]'
                    }`}
                  >
                    {isConnected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Connected</span>
                      </>
                    ) : (
                      <span>Not linked</span>
                    )}
                  </span>
                </div>

                <p className="mt-4 text-xs text-[#A6A39B] leading-relaxed">
                  {platform.csvGuide}
                </p>

                {isConnected && record && (
                  <p className="mt-3 text-xs font-mono text-[#E4B86E] tabular-nums">
                    Sync mode: {record.connectionMethod.replace('_', ' ')}
                    {record.importedCount > 0 ? ` · ${record.importedCount} titles imported` : ''}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openModal(platform)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{isConnected ? 'Sync History' : 'Connect Account'}</span>
                </button>

                <a
                  href={platform.viewingActivityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#DEDAD0] hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Official Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {isConnected && (
                  <button
                    type="button"
                    onClick={() => void disconnectPlatform(platform.id)}
                    aria-label={`Disconnect ${platform.name}`}
                    className="ml-auto inline-flex items-center gap-1 px-2.5 py-2 text-xs text-[#9C9990] hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Platform Connection & Watch History Modal */}
      {activePlatform && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Connect ${activePlatform.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setActivePlatform(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#13151B] border border-white/15 rounded-xl p-6 sm:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#D8A85A]">PLATFORM CONNECTION &amp; HISTORY</p>
                <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  Connect {activePlatform.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePlatform(null)}
                aria-label="Close modal"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-white/10 text-[#F4F1EA] hover:border-[#D8A85A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: Official Site Authentication Link */}
            <div className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  1. Authenticate directly on {activePlatform.name}
                </h3>
                <a
                  href={activePlatform.viewingActivityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#F4F1EA] text-[#0A0B0E] hover:bg-white transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open {activePlatform.shortName} History</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-xs text-[#9C9990] leading-relaxed">
                For your security, Frameward never asks for your {activePlatform.name} password.
                Sign in directly on {activePlatform.name}’s official viewing-activity page to review
                or download your watch history CSV.
              </p>
            </div>

            {/* Step 2: Local CSV Import */}
            <div className="p-4 rounded-lg bg-[#0A0B0E] border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  2. Import Viewing History Locally (CSV / Title List)
                </h3>
                <div className="flex items-center gap-2">
                  {activePlatform.id === 'netflix' && (
                    <button
                      type="button"
                      onClick={() => setCsvText(SAMPLE_NETFLIX_CSV)}
                      className="text-xs text-[#D8A85A] hover:underline cursor-pointer"
                    >
                      Load sample CSV
                    </button>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 text-[#DEDAD0] hover:border-white/30 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload CSV</span>
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder='Paste lines from NetflixViewingHistory.csv or list titles (one per line), e.g. "Dark: Season 1: Secrets"'
                className="w-full p-3 bg-[#13151B] border border-white/10 rounded-lg text-xs font-mono text-[#F4F1EA] placeholder:text-[#6E6C66] focus:outline-none focus:border-[#D8A85A]"
              />

              {importFeedback && (
                <p className="text-xs text-emerald-300 leading-relaxed">{importFeedback}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!csvText.trim()}
                  onClick={() => void handleRunCsvImport()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] disabled:opacity-40 hover:bg-[#E4B86E] transition-colors cursor-pointer"
                >
                  Parse &amp; Train Local Model
                </button>
              </div>
            </div>

            {/* Step 3: Quick Watched Calibration */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F4F1EA]">
                3. Or select titles you’ve watched on {activePlatform.name}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {(platformCatalogMap.get(activePlatform.id) || []).map((item) => {
                  const checked = selectedQuickIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleQuickId(item.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#D8A85A]/15 border-[#D8A85A] text-[#F4F1EA]'
                          : 'bg-[#0A0B0E] border-white/[0.08] text-[#B5B2A9] hover:border-white/20'
                      }`}
                    >
                      <span className="truncate font-medium">{item.title}</span>
                      <span className="text-[11px] font-mono text-[#9C9990] shrink-0">
                        {checked ? 'Selected' : item.year}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setActivePlatform(null)}
                className="px-4 py-2 text-xs font-medium text-[#9C9990] hover:text-[#F4F1EA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConnectSubscription()}
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#D8A85A] text-[#0A0B0E] hover:bg-[#E4B86E] transition-colors cursor-pointer"
              >
                Save {STREAMING_PLATFORMS[activePlatform.id].shortName} Connection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

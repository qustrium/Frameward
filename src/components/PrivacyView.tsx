import { Download, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useFrameward } from '../context/FramewardContext';

export function PrivacyView() {
  const { tasteProfile, resetLocalModel, exportLocalData } = useFrameward();
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownloadJson = () => {
    const content = exportLocalData();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'frameward-local-taste-profile.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderWeightTable = (title: string, weights: Record<string, number>) => {
    const entries = Object.entries(weights).sort((a, b) => b[1] - a[1]);
    return (
      <div className="bg-[#13151B] border border-white/[0.08] rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#F4F1EA]">{title}</h3>
        {entries.length === 0 ? (
          <p className="text-xs text-[#9C9990]">
            No local weights recorded yet. Rate titles or import viewing history to train.
          </p>
        ) : (
          <div className="space-y-2.5">
            {entries.slice(0, 8).map(([label, value]) => {
              const clamped = Math.max(-6, Math.min(8, value));
              const pct = Math.min(100, Math.round((Math.abs(clamped) / 8) * 100));
              const isPositive = value >= 0;
              return (
                <div key={label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#DEDAD0]">{label}</span>
                    <span
                      className={`font-mono tabular-nums ${
                        isPositive ? 'text-[#E4B86E]' : 'text-rose-300'
                      }`}
                    >
                      {value > 0 ? `+${value.toFixed(2)}` : value.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#0A0B0E] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isPositive ? 'bg-[#D8A85A]' : 'bg-rose-400'
                      }`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-white/[0.08] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#D8A85A]">
            <ShieldCheck className="w-4 h-4" />
            <span>ZERO EXTERNAL TRACKING · ON-DEVICE COMPUTATION</span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
            Privacy &amp; Local Algorithm Inspector
          </h1>
          <p className="mt-2 text-sm text-[#9C9990] max-w-2xl">
            Frameward runs its recommendation engine completely offline inside your browser using
            weighted feature vectors with recency decay and diversity re-ranking. No LLM prompts, no
            ad networks, and no third-party telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-white/15 text-[#F4F1EA] hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Local JSON</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Local Model</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                void resetLocalModel();
                setConfirmReset(false);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-500 text-white hover:bg-rose-600 transition-colors cursor-pointer"
            >
              Confirm Reset
            </button>
          )}
        </div>
      </div>

      {/* Algorithm Principles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#13151B] border border-white/[0.08] rounded-xl p-6 space-y-2">
          <p className="text-xs font-mono text-[#D8A85A]">01. Feature Vectors</p>
          <h2 className="text-base font-semibold text-[#F4F1EA]">Multi-Axis Representation</h2>
          <p className="text-xs text-[#9C9990] leading-relaxed">
            Every title is scored across 14 genres, 10 moods, 4 pacing profiles, release era, and
            director affinity. Positive reactions amplify weights; “Not for me” applies negative
            suppression.
          </p>
        </div>
        <div className="bg-[#13151B] border border-white/[0.08] rounded-xl p-6 space-y-2">
          <p className="text-xs font-mono text-[#D8A85A]">02. Recency &amp; Diversity</p>
          <h2 className="text-base font-semibold text-[#F4F1EA]">90-Day Half-Life Decay</h2>
          <p className="text-xs text-[#9C9990] leading-relaxed">
            Recent ratings carry stronger influence while older preferences gently decay, paired
            with diversity re-ranking so feeds stay balanced rather than repetitive.
          </p>
        </div>
        <div className="bg-[#13151B] border border-white/[0.08] rounded-xl p-6 space-y-2">
          <p className="text-xs font-mono text-[#D8A85A]">03. Private Vault</p>
          <h2 className="text-base font-semibold text-[#F4F1EA]">Owner-Only Firebase Sync</h2>
          <p className="text-xs text-[#9C9990] leading-relaxed">
            When signed in with Google, your watchlist and preference vectors sync solely under your
            authenticated UID via verified Firestore security rules.
          </p>
        </div>
      </div>

      {/* Live Learned Weights */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {renderWeightTable('Genre Affinity Weights', tasteProfile.genreWeights)}
        {renderWeightTable('Mood & Tone Weights', tasteProfile.moodWeights)}
        {renderWeightTable('Pacing & Era Weights', {
          ...tasteProfile.paceWeights,
          ...tasteProfile.eraWeights,
        })}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { MediaTitle } from '../types/media';

interface CinemaPosterProps {
  item: MediaTitle;
  className?: string;
}

export function CinemaPoster({ item, className = '' }: CinemaPosterProps) {
  const { artwork } = item;
  const [attempt, setAttempt] = useState(0);
  const [activeSrc, setActiveSrc] = useState<string | undefined>(artwork.imageUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setAttempt(0);
    setActiveSrc(artwork.imageUrl);
    setImgFailed(false);
  }, [artwork.imageUrl]);

  const handleImageError = () => {
    if (!artwork.imageUrl) {
      setImgFailed(true);
      return;
    }

    if (attempt === 0 && artwork.imageUrl.includes('/s592/')) {
      setAttempt(1);
      setActiveSrc(artwork.imageUrl.replace('/s592/', '/s332/'));
      return;
    }

    if (attempt < 2) {
      const nextAttempt = attempt + 1;
      setAttempt(nextAttempt);
      const baseSrc = artwork.imageUrl.includes('/s592/')
        ? artwork.imageUrl.replace('/s592/', '/s332/')
        : artwork.imageUrl;
      const delay = 350 + Math.floor(Math.random() * 550);
      window.setTimeout(() => {
        setActiveSrc(`${baseSrc}${baseSrc.includes('?') ? '&' : '?'}r=${nextAttempt}`);
      }, delay);
      return;
    }

    setImgFailed(true);
  };

  if (activeSrc && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#13151B] ${className}`}
        style={{
          backgroundImage: `linear-gradient(155deg, ${artwork.paletteFrom}, ${artwork.paletteTo})`,
        }}
      >
        <img
          src={activeSrc}
          alt={`${item.title} (${item.year}) cinema artwork`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0A0B0E]/80 via-transparent to-black/15 pointer-events-none"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden select-none flex flex-col justify-between p-5 border border-white/[0.08] ${className}`}
      style={{
        backgroundImage: `linear-gradient(155deg, ${artwork.paletteFrom} 0%, ${artwork.paletteTo} 100%)`,
      }}
    >
      {/* Bespoke geometric cinema SVG composition */}
      <svg
        aria-hidden="true"
        viewBox="0 0 300 400"
        className="absolute inset-0 w-full h-full opacity-75 pointer-events-none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id={`glow-${item.id}`} cx="50%" cy="38%" r="55%">
            <stop offset="0%" stopColor={artwork.accentColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={artwork.paletteTo} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="300" height="400" fill={`url(#glow-${item.id})`} />

        {artwork.motif === 'orbital_ring' && (
          <g stroke={artwork.accentColor} fill="none" strokeOpacity="0.45">
            <circle cx="150" cy="172" r="88" strokeWidth="1.2" />
            <circle cx="150" cy="172" r="58" strokeWidth="0.8" strokeDasharray="3 5" />
            <ellipse cx="150" cy="172" rx="124" ry="34" transform="rotate(-18 150 172)" strokeWidth="1" />
            <circle cx="150" cy="172" r="10" fill={artwork.accentColor} fillOpacity="0.35" stroke="none" />
          </g>
        )}

        {artwork.motif === 'noir_horizon' && (
          <g stroke={artwork.accentColor} strokeOpacity="0.38">
            <line x1="0" y1="215" x2="300" y2="215" strokeWidth="1.2" />
            <line x1="28" y1="75" x2="28" y2="215" strokeWidth="0.8" />
            <line x1="272" y1="75" x2="272" y2="215" strokeWidth="0.8" />
            <path d="M28 215 L150 120 L272 215" fill={artwork.accentColor} fillOpacity="0.1" strokeWidth="1" />
            <line x1="0" y1="238" x2="300" y2="238" strokeOpacity="0.2" strokeWidth="0.8" />
            <line x1="0" y1="262" x2="300" y2="262" strokeOpacity="0.12" strokeWidth="0.8" />
          </g>
        )}

        {artwork.motif === 'brutalist_grid' && (
          <g stroke={artwork.accentColor} fill="none" strokeOpacity="0.3">
            <rect x="34" y="42" width="232" height="210" strokeWidth="1" />
            <line x1="112" y1="42" x2="112" y2="252" strokeWidth="0.8" />
            <line x1="188" y1="42" x2="188" y2="252" strokeWidth="0.8" />
            <line x1="34" y1="112" x2="266" y2="112" strokeWidth="0.8" />
            <line x1="34" y1="182" x2="266" y2="182" strokeWidth="0.8" />
            <rect x="112" y="112" width="76" height="70" fill={artwork.accentColor} fillOpacity="0.16" stroke="none" />
          </g>
        )}

        {artwork.motif === 'amber_aperture' && (
          <g stroke={artwork.accentColor} fill="none" strokeOpacity="0.45">
            <circle cx="150" cy="162" r="92" strokeWidth="1.2" />
            <circle cx="150" cy="162" r="68" strokeWidth="0.8" />
            <path d="M150 70 L214 162 L150 254 L86 162 Z" strokeWidth="0.9" fill={artwork.accentColor} fillOpacity="0.1" />
          </g>
        )}

        {artwork.motif === 'velvet_curtain' && (
          <g stroke={artwork.accentColor} strokeOpacity="0.35" fill="none">
            <path d="M40 36 Q95 160 40 270" strokeWidth="1.1" />
            <path d="M90 36 Q135 160 90 270" strokeWidth="0.8" />
            <path d="M210 36 Q165 160 210 270" strokeWidth="0.8" />
            <path d="M260 36 Q205 160 260 270" strokeWidth="1.1" />
            <circle cx="150" cy="150" r="36" fill={artwork.accentColor} fillOpacity="0.18" strokeWidth="1" />
          </g>
        )}

        {artwork.motif === 'chromatic_prism' && (
          <g stroke={artwork.accentColor} fill="none" strokeOpacity="0.45">
            <polygon points="150,52 246,228 54,228" strokeWidth="1.2" fill={artwork.accentColor} fillOpacity="0.08" />
            <polygon points="150,86 218,210 82,210" strokeWidth="0.9" />
            <line x1="20" y1="168" x2="128" y2="146" strokeWidth="1" />
            <line x1="176" y1="146" x2="284" y2="178" strokeWidth="1" />
          </g>
        )}
      </svg>

      {/* Top editorial index line */}
      <div className="relative z-10 flex items-center justify-between text-[11px] font-mono tracking-wider text-[#F4F1EA]/70">
        <span className="tabular-nums">{item.year}</span>
        <span>{item.mediaType === 'series' ? 'SERIES' : 'FILM'}</span>
      </div>

      {/* Bottom typographic poster centerpiece */}
      <div className="relative z-10 pt-10">
        <div
          className="h-[1px] w-10 mb-3"
          style={{ backgroundColor: artwork.accentColor }}
        />
        <h3 className="font-editorial text-xl leading-tight font-semibold text-[#F4F1EA] tracking-tight">
          {item.title}
        </h3>
        <p className="mt-1.5 text-xs text-[#C6C2B8] truncate">
          {item.directorOrCreator}
        </p>
      </div>
    </div>
  );
}

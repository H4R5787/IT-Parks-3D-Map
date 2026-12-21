import React from 'react';
import type { Campus } from '../types/campus';

interface ElevationBlueprintProps {
  campus: Campus;
}

/**
 * Bespoke architectural SVG facade elevation diagram rendered for campuses
 * without a dedicated generated photograph, ensuring every building has a
 * crisp "how it looks" preview with zero broken images.
 */
export const ElevationBlueprint: React.FC<ElevationBlueprintProps> = ({ campus }) => {
  const { palette, archetype, dimensions } = campus;
  const floorLines = Math.min(12, Math.max(4, dimensions.floors));

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-100">
      <svg
        viewBox="0 0 420 260"
        className="h-full w-full"
        role="img"
        aria-label={`${campus.name} architectural elevation diagram`}
      >
        <defs>
          <linearGradient id={`sky-${campus.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dbeafe" />
            <stop offset="100%" stopColor="#f1f5f9" />
          </linearGradient>
          <linearGradient id={`glass-${campus.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.glass} stopOpacity="0.95" />
            <stop offset="100%" stopColor={palette.accent} stopOpacity="0.78" />
          </linearGradient>
        </defs>

        {/* Background drafting sky */}
        <rect width="420" height="260" fill={`url(#sky-${campus.id})`} />
        {/* Faint drafting grid */}
        {Array.from({ length: 14 }).map((_, i) => (
          <line
            key={`v-${i}`}
            x1={i * 32}
            y1="0"
            x2={i * 32}
            y2="215"
            stroke="#94a3b8"
            strokeWidth="0.4"
            strokeOpacity="0.25"
          />
        ))}
        {Array.from({ length: 8 }).map((_, i) => (
          <line
            key={`h-${i}`}
            x1="0"
            y1={i * 28}
            x2="420"
            y2={i * 28}
            stroke="#94a3b8"
            strokeWidth="0.4"
            strokeOpacity="0.25"
          />
        ))}

        {/* Ground plaza & subtle reflection strip */}
        <rect x="0" y="212" width="420" height="48" fill="#cbd5e1" />
        <rect x="44" y="212" width="332" height="10" fill={palette.podium} />
        <rect x="130" y="226" width="160" height="10" fill={palette.water} fillOpacity="0.7" rx="1" />

        {/* Archetype-specific elevation silhouette */}
        {archetype === 'butterfly' && (
          <g>
            <path d="M58 212 V96 Q116 62 174 96 V212 Z" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <path d="M246 212 V96 Q304 62 362 96 V212 Z" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="166" y="122" width="88" height="28" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="2.5" />
            {[0, 1, 2, 3, 4].map((i) => (
              <React.Fragment key={i}>
                <line x1={82 + i * 20} y1="88" x2={82 + i * 20} y2="212" stroke={palette.frame} strokeWidth="2" />
                <line x1={270 + i * 20} y1="88" x2={270 + i * 20} y2="212" stroke={palette.frame} strokeWidth="2" />
              </React.Fragment>
            ))}
          </g>
        )}

        {archetype === 'stepped_louvers' && (
          <g>
            <rect x="210" y="66" width="142" height="146" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="68" y="142" width="150" height="70" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="92" y="106" width="126" height="38" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="122" y="76" width="96" height="32" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <line x1="60" y1="184" x2="146" y2="184" stroke={palette.frame} strokeWidth="4" />
            {Array.from({ length: 6 }).map((_, i) => (
              <line key={i} x1="210" y1={86 + i * 21} x2="352" y2={86 + i * 21} stroke={palette.frame} strokeWidth="2.5" />
            ))}
          </g>
        )}

        {archetype === 'pavilion_wings' && (
          <g>
            <path d="M52 212 V118 Q210 86 368 118 V212 Z" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            {[136, 158, 180, 198].map((y, i) => (
              <line key={i} x1="56" y1={y} x2="364" y2={y} stroke={palette.frame} strokeWidth="3" />
            ))}
            <g transform="translate(248, 86) rotate(12)">
              <ellipse cx="0" cy="64" rx="38" ry="68" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
              <line x1="-34" y1="36" x2="34" y2="36" stroke={palette.frame} strokeWidth="1.5" />
              <line x1="-37" y1="64" x2="37" y2="64" stroke={palette.frame} strokeWidth="1.5" />
              <line x1="-34" y1="92" x2="34" y2="92" stroke={palette.frame} strokeWidth="1.5" />
            </g>
          </g>
        )}

        {archetype === 'diagrid_cantilever' && (
          <g>
            <rect x="64" y="102" width="128" height="110" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="228" y="68" width="128" height="144" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="134" y="106" width="166" height="44" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            {/* Diagrid X braces */}
            <path d="M64 102 L128 212 M128 102 L64 212 M128 102 L192 212 M192 102 L128 212" stroke={palette.frame} strokeWidth="2.4" />
            <path d="M228 68 L292 212 M292 68 L228 212 M292 68 L356 212 M356 68 L292 212" stroke={palette.frame} strokeWidth="2.2" />
          </g>
        )}

        {archetype === 'biophilic_terraces' && (
          <g>
            {[0, 1, 2, 3, 4].map((i) => {
              const inset = i * 24;
              const y = 186 - i * 26;
              return (
                <g key={i}>
                  <rect x={58 + inset} y={y} width={304 - inset * 2} height="26" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
                  <rect x={54 + inset} y={y - 5} width={312 - inset * 2} height="5" fill="#5a874f" />
                </g>
              );
            })}
          </g>
        )}

        {archetype === 'chamfered_tower' && (
          <g>
            <rect x="134" y="176" width="152" height="36" fill={palette.podium} stroke={palette.frame} strokeWidth="2.5" />
            {[152, 178, 204, 230, 256].map((x) => (
              <line key={x} x1={x} y1="176" x2={x} y2="212" stroke={palette.frame} strokeWidth="4" />
            ))}
            <polygon points="158,42 262,42 276,176 144,176" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            {Array.from({ length: Math.min(8, floorLines) }).map((_, i) => (
              <line key={i} x1="152" y1={58 + i * 15} x2="268" y2={58 + i * 15} stroke={palette.frame} strokeWidth="1.8" />
            ))}
            <line x1="210" y1="22" x2="210" y2="42" stroke={palette.accent} strokeWidth="3" />
          </g>
        )}

        {archetype === 'twin_bridge' && (
          <g>
            <rect x="92" y="72" width="90" height="140" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="238" y="54" width="90" height="158" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="180" y="102" width="60" height="18" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="2.5" />
            <rect x="180" y="152" width="60" height="18" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="2.5" />
            {Array.from({ length: 7 }).map((_, i) => (
              <React.Fragment key={i}>
                <line x1="92" y1={90 + i * 18} x2="182" y2={90 + i * 18} stroke={palette.frame} strokeWidth="1.5" />
                <line x1="238" y1={76 + i * 20} x2="328" y2={76 + i * 20} stroke={palette.frame} strokeWidth="1.5" />
              </React.Fragment>
            ))}
          </g>
        )}

        {archetype === 'courtyard_quad' && (
          <g>
            <rect x="58" y="108" width="304" height="104" fill={`url(#glass-${campus.id})`} stroke={palette.frame} strokeWidth="3" />
            <rect x="150" y="138" width="120" height="74" fill="#d9e5d6" stroke={palette.frame} strokeWidth="2" />
            <line x1="48" y1="98" x2="372" y2="98" stroke={palette.accent} strokeWidth="4" />
            {Array.from({ length: 9 }).map((_, i) => (
              <line key={i} x1={68 + i * 35} y1="98" x2={68 + i * 35} y2="108" stroke={palette.frame} strokeWidth="2" />
            ))}
          </g>
        )}

        {/* Dimension callout line */}
        <g fill="#334155" fontFamily="JetBrains Mono, monospace" fontSize="10">
          <line x1="58" y1="246" x2="362" y2="246" stroke="#64748b" strokeWidth="1" />
          <line x1="58" y1="241" x2="58" y2="251" stroke="#64748b" strokeWidth="1" />
          <line x1="362" y1="241" x2="362" y2="251" stroke="#64748b" strokeWidth="1" />
          <text x="210" y="255" textAnchor="middle">
            {dimensions.width}m × {dimensions.depth}m · {dimensions.height}m high · {dimensions.floors} floors
          </text>
        </g>
      </svg>

      <div className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium text-slate-700 shadow-sm">
        Architectural elevation
      </div>
    </div>
  );
};

import React from 'react';
import { BusinessMode, CartItem } from '../types';

interface DiablitoCargoProps {
  mode: BusinessMode;
  items: CartItem[];
  tarasCount: number;
  dispatching?: boolean;
}

const CRATE_STENCILS: Record<string, { code: string; accent: string; fill: string }> = {
  aguacate: { code: 'AGU', accent: '#2D6A4F', fill: '#E7D7B9' },
  jitomate: { code: 'JIT', accent: '#C93B2B', fill: '#EEDBC0' },
  limon: { code: 'LIM', accent: '#4C9A2A', fill: '#E5D5B5' },
  cebolla: { code: 'CEB', accent: '#6B705C', fill: '#EFE1C6' },
  fresa: { code: 'FRE', accent: '#B8293D', fill: '#EAD5B7' },
  papa: { code: 'PAP', accent: '#9C6644', fill: '#E4CFAF' },
  chile: { code: 'CHI', accent: '#1B5E3A', fill: '#E7D7B9' },
  platano: { code: 'PLA', accent: '#C98A1C', fill: '#EFE0C2' },
  cilantro: { code: 'CIL', accent: '#2F7D4A', fill: '#E7D7B9' },
  charola: { code: 'FRU', accent: '#D94E28', fill: '#F1DFC2' },
};

function getStencil(name: string) {
  const n = name.toLowerCase();
  for (const [k, v] of Object.entries(CRATE_STENCILS)) {
    if (n.includes(k)) return v;
  }
  return { code: name.slice(0, 3).toUpperCase(), accent: '#1C5E3A', fill: '#E8D5B5' };
}

export const DiablitoCargo: React.FC<DiablitoCargoProps> = ({
  mode,
  items,
  tarasCount,
  dispatching = false,
}) => {
  const isRetail = mode === 'verduleria';
  const totalKg = items.reduce((s, it) => s + (it.unit === 'kg' ? it.qty : it.qty * 1.2), 0);
  const maxCapacity = isRetail ? 25 : 150;
  const pct = Math.min(100, Math.round((totalKg / maxCapacity) * 100));

  // Build visible crates stacked on the hand-truck (max 5 visible + overflow callout)
  const crateList = items.flatMap((it) => {
    const count = isRetail ? 1 : Math.max(1, Math.min(3, Math.ceil(it.qty / 18)));
    return Array.from({ length: count }).map((_, i) => ({
      key: `${it.uid}-${i}`,
      name: it.name,
      weightLabel: it.unit === 'kg' ? `${Number((it.qty / count).toFixed(1))}k` : `${it.qty}${it.unit.slice(0, 2)}`,
      ...getStencil(it.name),
    }));
  });

  const visibleCrates = crateList.slice(0, 5);
  const extraCrates = Math.max(0, crateList.length - visibleCrates.length);

  // Physical tilt increases smoothly with load weight (0deg empty -> -10deg heavy)
  const tiltDeg = items.length === 0 ? 0 : -Math.min(10, 2.5 + (totalKg / maxCapacity) * 7.5);
  const tireSquat = items.length === 0 ? 1 : Math.max(0.92, 1 - (totalKg / maxCapacity) * 0.08);

  const loadBadge =
    totalKg === 0
      ? { label: isRetail ? 'Canasta vacía' : 'Diablito libre', cls: 'bg-[#EFECE5] text-[#5C5750]' }
      : totalKg <= maxCapacity * 0.35
      ? { label: isRetail ? 'Bolsa ligera' : 'Carga ligera', cls: 'bg-[#E7F3EC] text-[#1C5E3A]' }
      : totalKg <= maxCapacity * 0.78
      ? { label: isRetail ? 'Canasta llena' : '1 Diablito óptimo', cls: 'bg-[#FDF5E6] text-[#8A4B08]' }
      : totalKg <= maxCapacity
      ? { label: isRetail ? 'Pedido grande' : 'Carga pesada', cls: 'bg-[#FDEEE9] text-[#B03A1A]' }
      : { label: isRetail ? 'Mandar en moto' : '2 viajes / Camioneta', cls: 'bg-[#FEF2F2] text-[#991B1B]' };

  return (
    <div className="rounded-2xl bg-[#F7F5F0] border border-[#E5E0D8] p-3.5 space-y-2.5 overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C5750]">
            {isRetail ? 'Cargamento del cliente' : 'Diablito de carga en vivo'}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
            <span className="font-precision text-xl font-bold text-[#181614] whitespace-nowrap">
              {totalKg.toFixed(isRetail ? 2 : 1)} kg
            </span>
            <span className="font-precision text-xs text-[#5C5750] whitespace-nowrap">
              {crateList.length} {crateList.length === 1 ? (isRetail ? 'bulto' : 'caja') : isRetail ? 'bultos' : 'cajas'}
              {!isRetail && tarasCount > 0 ? ` · ${tarasCount} taras` : ''}
            </span>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 whitespace-nowrap ${loadBadge.cls}`}>
          {loadBadge.label}
        </span>
      </div>

      {/* ARCHITECTURAL EDITORIAL DUOTONE SVG DIABLITO */}
      <div className="relative h-[132px] w-full flex items-end justify-center bg-white rounded-xl border border-[#E5E0D8] px-3 overflow-hidden">
        {/* Subtle drafting grid lines */}
        <svg className="absolute inset-0 w-full h-full opacity-35 pointer-events-none" aria-hidden="true">
          <defs>
            <pattern id="draft-grid" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#DDD7CC" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#draft-grid)" />
        </svg>

        <svg
          viewBox="0 0 260 132"
          className={`relative z-10 w-full max-w-[260px] h-[126px] overflow-visible ${dispatching ? 'diablito-dispatching' : ''}`}
          role="img"
          aria-label={`Diablito cargado con ${totalKg.toFixed(1)} kilogramos`}
        >
          {/* Floor horizon line + dynamic shadow */}
          <line x1="16" y1="118" x2="244" y2="118" stroke="#D5CFC4" strokeWidth="1.2" />
          <ellipse
            cx={118 + (items.length > 0 ? 4 : 0)}
            cy="118.5"
            rx={items.length === 0 ? 34 : Math.min(64, 42 + visibleCrates.length * 5)}
            ry="3.5"
            fill="#181614"
            opacity="0.10"
          />

          {/* Tilting hand-truck + stacked crates group pivoted around wheel axle (76, 104) */}
          <g
            style={{
              transform: `rotate(${tiltDeg}deg)`,
              transformOrigin: '76px 104px',
              transition: 'transform 360ms cubic-bezier(0.22, 1.25, 0.36, 1)',
            }}
          >
            {/* Tubular Steel Frame (Industrial Vermilion #D94E28 + Espresso 1.75px stroke) */}
            <path
              d="M 54 16 C 54 10 64 10 66 16 L 76 102 L 164 102 L 164 107 L 72 107 L 60 18"
              fill="#D94E28"
              stroke="#181614"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Handle grip */}
            <path
              d="M 46 14 L 58 14"
              stroke="#181614"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Cross-braces */}
            <line x1="64" y1="42" x2="72" y2="42" stroke="#181614" strokeWidth="1.75" strokeLinecap="round" />
            <line x1="68" y1="72" x2="76" y2="72" stroke="#181614" strokeWidth="1.75" strokeLinecap="round" />
            {/* Wheel guard fender */}
            <path
              d="M 75 88 C 86 88 92 94 92 102"
              fill="none"
              stroke="#181614"
              strokeWidth="1.75"
              strokeLinecap="round"
            />

            {/* STACKED PRODUCE CRATES WITH GRAVITY DROP ANIMATION */}
            {visibleCrates.length === 0 ? (
              <g opacity="0.55">
                <rect
                  x="84"
                  y="74"
                  width="70"
                  height="26"
                  rx="3"
                  fill="none"
                  stroke="#9C958B"
                  strokeWidth="1.3"
                  strokeDasharray="4 3"
                />
                <text
                  x="119"
                  y="90"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  fill="#7A746B"
                >
                  TOCA UN SKU
                </text>
              </g>
            ) : (
              visibleCrates.map((crate, idx) => {
                const crateH = 19;
                const y = 101 - (idx + 1) * crateH;
                const jitterX = idx % 2 === 0 ? 0 : 1.8;
                const x = 82 + jitterX;
                return (
                  <g key={crate.key} className="crate-drop">
                    {/* Wooden/Market Crate Body */}
                    <rect
                      x={x}
                      y={y}
                      width="76"
                      height={crateH - 1.5}
                      rx="2.5"
                      fill={crate.fill}
                      stroke="#181614"
                      strokeWidth="1.5"
                    />
                    {/* Color-coded Produce Botanical Strip */}
                    <rect x={x + 1.5} y={y + 1.5} width="8" height={crateH - 4.5} rx="1" fill={crate.accent} />
                    {/* Slat detail line */}
                    <line x1={x + 13} y1={y + 5.5} x2={x + 71} y2={y + 5.5} stroke="#C7B28E" strokeWidth="1" />
                    {/* Handle cutout */}
                    <rect x={x + 62} y={y + 6.5} width="9" height="4" rx="1.5" fill="#FFFFFF" stroke="#181614" strokeWidth="1" />
                    {/* Crisp Monospace Stencil Label */}
                    <text
                      x={x + 14}
                      y={y + 13.5}
                      fontSize="8.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="700"
                      fill="#181614"
                    >
                      {crate.code} {crate.weightLabel}
                    </text>
                  </g>
                );
              })
            )}

            {/* Overflow Architectural Callout if > 5 crates */}
            {extraCrates > 0 && (
              <g>
                <line x1="164" y1="22" x2="180" y2="22" stroke="#D94E28" strokeWidth="1.4" />
                <rect x="180" y="12" width="66" height="20" rx="4" fill="#181614" />
                <text
                  x="213"
                  y="25"
                  textAnchor="middle"
                  fontSize="9"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  +{extraCrates} CAJAS
                </text>
              </g>
            )}
          </g>

          {/* Pneumatic Wheel with dynamic load compression */}
          <g
            style={{
              transform: `scaleY(${tireSquat})`,
              transformOrigin: '76px 118px',
              transition: 'transform 260ms ease',
            }}
          >
            <circle cx="76" cy="104" r="14" fill="#292524" stroke="#181614" strokeWidth="1.75" />
            <circle cx="76" cy="104" r="7" fill="#E5E0D8" stroke="#181614" strokeWidth="1.5" />
            <circle cx="76" cy="104" r="2.5" fill="#D94E28" />
          </g>
        </svg>
      </div>

      {/* CAPACITY SCALE BAR */}
      <div className="space-y-1">
        <div className="w-full h-2 rounded-full bg-[#E5E0D8] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: pct > 95 ? '#B42318' : pct > 75 ? '#D94E28' : '#1C5E3A',
            }}
          />
        </div>
        <div className="flex justify-between font-precision text-[10px] text-[#5C5750]">
          <span>0 kg</span>
          <span>{Math.round(maxCapacity * 0.33)} kg</span>
          <span>{Math.round(maxCapacity * 0.66)} kg</span>
          <span>{maxCapacity} kg máx</span>
        </div>
      </div>
    </div>
  );
};

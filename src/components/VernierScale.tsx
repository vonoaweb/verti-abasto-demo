import React, { useRef } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { BusinessMode, ScaleConfig } from '../types';

interface VernierScaleProps {
  mode: BusinessMode;
  config: ScaleConfig;
  grossWeight: number;
  taraWeight: number;
  taraLabel: string;
  stable: boolean;
  onSetGross: (val: number) => void;
  onSelectTara: (kg: number, label: string, crates: number) => void;
  onToggleStable: () => void;
}

export const VernierScale: React.FC<VernierScaleProps> = ({
  mode,
  config,
  grossWeight,
  taraWeight,
  taraLabel,
  stable,
  onSetGross,
  onSelectTara,
  onToggleStable,
}) => {
  const isRetail = mode === 'verduleria';
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const startWeightRef = useRef(grossWeight);

  const rawNet = grossWeight - taraWeight;
  const net = Math.max(0, rawNet);
  const dec = isRetail ? 3 : 2;
  const fineStep = isRetail ? 0.05 : 0.5;
  const pxPerUnit = isRetail ? 72 : 14; // pixels per 1 kg on ruler

  const clampWeight = (val: number) => {
    const stepped = Math.round(val / config.step) * config.step;
    return Number(Math.max(0, Math.min(config.max, stepped)).toFixed(dec));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    startXRef.current = e.clientX;
    startWeightRef.current = grossWeight;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = startXRef.current - e.clientX; // drag left increases weight like a real Vernier ruler
    const next = clampWeight(startWeightRef.current + dx / pxPerUnit);
    onSetGross(next);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  // Generate tick marks around current grossWeight
  const tickStep = isRetail ? 0.1 : 1; // minor tick every 100g (retail) or 1kg (bodega)
  const majorEvery = 5;
  const centerTick = Math.round(grossWeight / tickStep);
  const ticks = [];
  for (let offset = -22; offset <= 22; offset++) {
    const idx = centerTick + offset;
    const val = Number((idx * tickStep).toFixed(2));
    if (val < 0 || val > config.max) continue;
    const isMajor = idx % majorEvery === 0;
    const xPct = 50 + ((val - grossWeight) / tickStep) * 3.1;
    ticks.push({ idx, val, isMajor, xPct });
  }

  return (
    <div className="space-y-3">
      {/* DARK RECESSED DIGITAL SCALE WINDOW (TORREY / TEENAGE ENGINEERING AESTHETIC) */}
      <div className="rounded-2xl bg-[#181614] text-white p-4 space-y-3 border border-[#2C2824]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${stable ? 'bg-[#34D399]' : 'bg-[#F59E0B]'}`} />
            <span className="font-precision text-xs uppercase tracking-wider text-[#B8B2A7]">
              {config.model}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleStable}
              className={`px-2.5 py-0.5 rounded-full font-precision text-[11px] font-semibold cursor-pointer transition ${
                stable ? 'bg-[#1C5E3A] text-[#A7F3D0]' : 'bg-[#78350F] text-[#FDE68A]'
              }`}
            >
              {stable ? 'ESTABLE' : 'MOVIMIENTO'}
            </button>
            <button
              onClick={() => onSetGross(0)}
              className="px-2.5 py-0.5 rounded-full bg-[#2C2824] hover:bg-[#3A3530] text-[#E5E0D8] font-precision text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> CERO
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] text-[#9E978D] uppercase tracking-wider">Bruto</div>
            <div className="font-precision text-base sm:text-lg font-semibold text-[#E5E0D8] whitespace-nowrap">
              {grossWeight.toFixed(dec)} <span className="text-[11px] text-[#9E978D]">kg</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] text-[#9E978D] uppercase tracking-wider">Tara</div>
            <div className="font-precision text-base sm:text-lg font-semibold text-[#FBBF24] whitespace-nowrap">
              -{taraWeight.toFixed(dec)} <span className="text-[11px] text-[#9E978D]">kg</span>
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#9E978D] truncate">{taraLabel}</div>
          </div>
          <div className="text-right min-w-0">
            <div className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider ${rawNet <= 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'}`}>
              {rawNet <= 0 ? 'Insuficiente' : 'Neto a cobrar'}
            </div>
            <div className={`font-precision text-xl sm:text-4xl font-bold leading-none mt-1 whitespace-nowrap ${rawNet <= 0 ? 'text-[#FCA5A5]' : 'text-white'}`}>
              {net.toFixed(dec)}
              <span className="text-xs sm:text-sm font-medium text-[#9E978D] ml-0.5 sm:ml-1">kg</span>
            </div>
          </div>
        </div>

        {/* INTERACTIVE DRAGGABLE VERNIER RULER (REPLACES RAW BROWSER SLIDER) */}
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={() => onSetGross(clampWeight(grossWeight - fineStep))}
            aria-label="Restar peso"
            className="w-10 h-10 rounded-xl bg-[#26221F] hover:bg-[#342F2B] border border-[#3C3732] flex items-center justify-center text-white cursor-pointer shrink-0 active:translate-y-0.5"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div
            ref={rulerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative flex-1 h-12 rounded-xl bg-[#100E0D] border border-[#342F2B] overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
            title="Arrastra izquierda o derecha para ajustar el peso de la báscula"
          >
            {/* Fixed Vermilion Center Hairline */}
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-[#D94E28] z-20" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-1.5 bg-[#D94E28] rounded-b-sm z-20" />

            {/* Moving Vernier Ticks */}
            {ticks.map((t) => (
              <div
                key={t.idx}
                style={{ left: `${t.xPct}%` }}
                className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
              >
                {t.isMajor && (
                  <span className="font-precision text-[10px] text-[#9E978D] mb-1">
                    {isRetail ? `${t.val.toFixed(1)}` : `${t.val}`}
                  </span>
                )}
                <div
                  className={`w-[1.5px] ${
                    t.isMajor ? 'h-4 bg-[#D8D2C8]' : 'h-2.5 bg-[#524C46]'
                  }`}
                />
              </div>
            ))}
          </div>

          <button
            onClick={() => onSetGross(clampWeight(grossWeight + fineStep))}
            aria-label="Sumar peso"
            className="w-10 h-10 rounded-xl bg-[#26221F] hover:bg-[#342F2B] border border-[#3C3732] flex items-center justify-center text-white cursor-pointer shrink-0 active:translate-y-0.5"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* 1-TAP PRESET WEIGHT CHIPS + AUTO-TARA */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#9E978D]">Pesos rápidos:</span>
            {config.presets.map((val) => (
              <button
                key={val}
                onClick={() => onSetGross(val)}
                className="px-2.5 py-1 rounded-lg bg-[#26221F] hover:bg-[#342F2B] border border-[#3C3732] text-[#F7F5F0] font-precision text-xs font-semibold cursor-pointer"
              >
                {val < 1 ? `${Math.round(val * 1000)}g` : `${val} kg`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#9E978D]">Tara:</span>
            {config.taras.map((t) => {
              const active = Math.abs(taraWeight - t.kg) < 0.0005;
              return (
                <button
                  key={t.short}
                  onClick={() => onSelectTara(t.kg, t.label, t.crates)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    active
                      ? 'bg-[#B03A1A] text-white'
                      : 'bg-[#26221F] text-[#D8D2C8] border border-[#3C3732] hover:bg-[#342F2B]'
                  }`}
                >
                  {t.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardList,
  EyeOff,
  FileText,
  Lock,
  Minus,
  PackagePlus,
  Plus,
  Send,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import { BusinessMode, Lot, ProfileData } from '../types';
import { FRESH_META } from '../data/initialData';
import { fmtMoney, fmtShort, getLotRemaining } from '../utils/format';

interface CargoFinanceViewProps {
  mode: BusinessMode;
  profile: ProfileData;
  privacyMode: boolean;
  onOpenReceiveCargo: () => void;
  onOpenShrinkModal: (lot: Lot) => void;
  onConfirmFlashSale: (lotId: string, flashPrice: number) => void;
  onTransformToRescue: (lotId: string) => void;
  onAddPettyCash: (label: string, amount: number) => void;
  onRunBlindClose: (counted: number) => void;
  onNudgeBuyBox: (idx: number, delta: number) => void;
  onScanCentralNote: () => void;
  onIssueGlobalInvoice: () => void;
  onNotify: (msg: string) => void;
}

export const CargoFinanceView: React.FC<CargoFinanceViewProps> = ({
  mode,
  profile,
  privacyMode,
  onOpenReceiveCargo,
  onOpenShrinkModal,
  onConfirmFlashSale,
  onTransformToRescue,
  onAddPettyCash,
  onRunBlindClose,
  onNudgeBuyBox,
  onScanCentralNote,
  onIssueGlobalInvoice,
  onNotify,
}) => {
  const isRetail = mode === 'verduleria';
  const [tab, setTab] = useState<'lots' | 'cash'>('lots');
  const [liqLotId, setLiqLotId] = useState<string | null>(null);
  const [flashLotId, setFlashLotId] = useState<string | null>(null);
  // TRUE Blind Cash Close: starts EMPTY, never leaks expected cash before closing!
  const [blindInput, setBlindInput] = useState<string>('');

  useEffect(() => {
    setBlindInput('');
    setLiqLotId(null);
    setFlashLotId(null);
  }, [mode]);

  const netProfit = profile.grossSalesToday - profile.cogsToday - profile.shrinkToday;
  const marginPct = profile.grossSalesToday > 0 ? ((netProfit / profile.grossSalesToday) * 100).toFixed(1) : '0.0';
  const shrinkPct = profile.grossSalesToday > 0 ? ((profile.shrinkToday / profile.grossSalesToday) * 100).toFixed(1) : '0.0';

  const liqLot = liqLotId ? profile.lots.find((l) => l.id === liqLotId) || null : null;
  const flashLot = flashLotId ? profile.lots.find((l) => l.id === flashLotId) || null : null;

  return (
    <div className="space-y-5">
      {/* KPI STRIP (RESPECTS OWNER PRIVACY MODE!) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card-elevated rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#5C5750]">Venta bruta hoy</div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#181614] tabular mt-1">
            {fmtShort(profile.grossSalesToday)}
          </div>
          <div className="text-xs font-bold text-[#1C5E3A] mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> +12.4% vs martes pasado
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#5C5750]">{isRetail ? 'Costo Central' : 'Costo lotes y flete'}</div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#181614] tabular mt-1">
            {privacyMode ? '••••••' : fmtShort(profile.cogsToday)}
          </div>
          <div className="text-xs text-[#5C5750] mt-1">
            {privacyMode ? 'Oculto por privacidad' : isRetail ? `Rescatado: +${fmtShort(profile.rescuedCashToday)}` : 'Con flete y frío'}
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#5C5750]">Merma documentada</div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#8A4B08] tabular mt-1">
            {fmtShort(profile.shrinkToday)}
          </div>
          <div className="text-xs font-precision text-[#5C5750] mt-1">{shrinkPct}% de venta</div>
        </div>

        <div className="rounded-2xl p-4 bg-[#1C5E3A] text-white shadow-sm">
          <div className="text-xs font-semibold text-white/80 flex items-center justify-between">
            <span>Utilidad neta real</span>
            {privacyMode && <EyeOff className="w-3.5 h-3.5" />}
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold tabular mt-1">
            {privacyMode ? '••••••' : fmtShort(netProfit)}
          </div>
          <div className="text-xs font-precision text-[#A7F3D0] mt-1">
            {privacyMode ? 'Activa ojo arriba para ver' : `Margen real: ${marginPct}%`}
          </div>
        </div>
      </div>

      {/* HEADER BAR WITH + RECIBIR CARGAMENTO */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1 text-xs sm:text-sm">
          <button
            onClick={() => setTab('lots')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer ${tab === 'lots' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'}`}
          >
            Cargamentos y Lotes ({profile.lots.length})
          </button>
          <button
            onClick={() => setTab('cash')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer ${tab === 'cash' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'}`}
          >
            {isRetail ? 'Corte Ciego y Compras 4 AM' : 'Corte Ciego y Auditoría'}
          </button>
        </div>

        <button onClick={onOpenReceiveCargo} className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <PackagePlus className="w-4 h-4" /> {isRetail ? 'Registrar Compra Central' : 'Recibir Nuevo Cargamento'}
        </button>
      </div>

      {/* SUB-VIEW 1: LOTS & CARGO */}
      {tab === 'lots' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {profile.lots.map((lot) => {
            const rem = getLotRemaining(lot);
            const soldPct = Math.min(100, Math.round((lot.soldQty / lot.initialQty) * 100));
            const shrinkBarPct = Math.min(100 - soldPct, Math.round((lot.shrinkQty / lot.initialQty) * 100));
            const unit = lot.unitLabel || 'kg';
            const isClosed = rem <= 0 || lot.status === 'closed';
            const zone = profile.storageZones.find((z) => z.id === lot.storageZoneId);
            const freshMeta = lot.status === 'closed' ? null : FRESH_META[lot.status];

            return (
              <div
                key={lot.id}
                className={`rounded-2xl p-5 border space-y-3.5 ${
                  !isClosed && (lot.status === 'rescate' || lot.status === 'maduro')
                    ? 'bg-[#FFF9F7] border-[#F4C7B8]'
                    : 'card-elevated'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <img src={lot.image} alt={lot.productName} className="w-15 h-15 rounded-xl object-cover border border-[#E5E0D8] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-precision text-xs font-bold px-2 py-0.5 rounded bg-[#EFECE5]">{lot.id}</span>
                        <h3 className="font-display text-base font-bold text-[#181614]">{lot.productName}</h3>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${freshMeta ? freshMeta.pillCls : 'bg-[#EFECE5] text-[#5C5750] border-[#E5E0D8]'}`}>
                        {isClosed ? 'Agotado' : `${freshMeta?.short} · ${lot.hoursLeft}h`}
                      </span>
                    </div>
                    <div className="text-xs text-[#5C5750] mt-0.5">{lot.origin}</div>
                    <div className="flex flex-wrap gap-2 mt-1.5 text-[11px] font-semibold">
                      <span className="px-2 py-0.5 rounded bg-[#F7F5F0] border border-[#E5E0D8]">{zone?.name || 'Bodega'}</span>
                      <span className="px-2 py-0.5 rounded bg-[#F7F5F0] border border-[#E5E0D8]">{lot.regime}</span>
                      <span className="font-precision text-[#5C5750]">{lot.qc.tempC}°C · {lot.qc.brix}° Brix</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between font-precision">
                    <span>
                      Vendido: <strong>{lot.soldQty.toLocaleString('es-MX')} {unit}</strong> ({soldPct}%) · Merma:{' '}
                      <strong className="text-[#8A4B08]">{lot.shrinkQty} {unit}</strong>
                    </span>
                    <strong className="text-[#1C5E3A]">Quedan {rem.toLocaleString('es-MX')} {unit}</strong>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#E5E0D8] overflow-hidden flex">
                    <div className="h-full bg-[#1C5E3A]" style={{ width: `${soldPct}%` }} />
                    <div className="h-full bg-[#D94E28]" style={{ width: `${shrinkBarPct}%` }} />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => onOpenShrinkModal(lot)}
                    disabled={rem <= 0}
                    className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Camera className="w-3.5 h-3.5" /> Merma (elegir kg)
                  </button>
                  {!isRetail && lot.isConsignment && (
                    <button
                      onClick={() => setLiqLotId(lot.id)}
                      className="px-3.5 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Liquidar productor
                    </button>
                  )}
                  {isRetail && !isClosed && (lot.status === 'maduro' || lot.status === 'rescate') && (
                    <button
                      onClick={() => onTransformToRescue(lot.id)}
                      className="px-3 py-2 rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] text-[#1C5E3A] text-xs font-bold cursor-pointer"
                    >
                      Armar bolsitas $18
                    </button>
                  )}
                  {!isClosed && (lot.status === 'rescate' || lot.status === 'maduro') && (
                    <button
                      onClick={() => setFlashLotId(lot.id)}
                      className="px-3.5 py-2 rounded-xl bg-[#B03A1A] hover:bg-[#922F14] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> {isRetail ? 'Oferta vecinos' : 'Remate flash'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-VIEW 2: TRUE BLIND CASH CLOSE + PETTY CASH + 4 AM BUY LIST */}
      {tab === 'cash' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* TRUE BLIND CLOSE (Expected cash is hidden until declared!) */}
          <div className="card-elevated rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#181614]">Corte de Caja Ciego Real</h3>
                <p className="text-xs text-[#5C5750]">
                  El efectivo esperado permanece oculto hasta que el cajero declara cuánto contó físicamente en cajón.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#EFECE5] text-[#181614] text-xs font-bold flex items-center gap-1">
                <Lock className="w-3 h-3" /> Esperado oculto
              </span>
            </div>

            <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-4 space-y-3 text-xs">
              <div className="font-bold text-[#181614]">Gastos de Caja Chica en este turno</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { l: 'Bolsas camiseta', a: 120 },
                  { l: 'Hielo vitrina', a: 80 },
                  { l: 'Gasolina moto / flete', a: 150 },
                ].map((g) => (
                  <button
                    key={g.l}
                    onClick={() => onAddPettyCash(g.l, g.a)}
                    className="px-3 py-1.5 rounded-lg keycap font-bold cursor-pointer"
                  >
                    -${g.a} {g.l}
                  </button>
                ))}
              </div>
              {profile.pettyCashLog.length > 0 && (
                <div className="divide-y divide-[#E5E0D8] pt-1">
                  {profile.pettyCashLog.slice(0, 4).map((e) => (
                    <div key={e.id} className="py-1.5 flex justify-between font-precision">
                      <span>{e.label} ({e.time})</span>
                      <strong className="text-[#B42318]">-{fmtShort(e.amount)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 space-y-3">
              <label className="text-xs font-bold text-[#1C5E3A] block">
                ¿Cuánto efectivo físico contaste en el cajón? ($ MXN)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={blindInput}
                  onChange={(e) => setBlindInput(e.target.value)}
                  placeholder="Ej. 9390"
                  className="flex-1 rounded-xl bg-white border border-[#C4DFCE] px-3.5 py-2.5 text-lg font-precision font-bold"
                />
                <button
                  onClick={() => {
                    if (blindInput !== '') onRunBlindClose(parseFloat(blindInput) || 0);
                  }}
                  disabled={blindInput === ''}
                  className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer disabled:opacity-45"
                >
                  Declarar corte
                </button>
              </div>
              {profile.blindCloseMessage && (
                <div
                  className={`rounded-xl p-3 text-xs font-bold ${
                    profile.blindCloseMessage.diff === 0 ? 'bg-white text-[#1C5E3A]' : 'bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  <div>{profile.blindCloseMessage.text}</div>
                  <div className="font-precision text-[11px] opacity-85 mt-1">
                    Declarado: {fmtMoney(profile.blindCloseMessage.counted)} · Esperado sistema: {fmtMoney(profile.blindCloseMessage.expected)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: 4 AM BUY LIST (VERDULERÍA) OR ANTI-LEAK AUDIT (BODEGA) */}
          {isRetail ? (
            <div className="card-elevated rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[#1C5E3A]" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#181614]">Compras para la Central (4 AM)</h3>
                    <p className="text-xs text-[#5C5750]">Con techo SNIIM para no comprar caro</p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={onScanCentralNote} className="px-2.5 py-1.5 rounded-lg keycap text-xs font-bold cursor-pointer">
                    Foto Nota IA
                  </button>
                  <button onClick={onIssueGlobalInvoice} className="px-2.5 py-1.5 rounded-lg bg-[#E7F3EC] text-[#1C5E3A] text-xs font-bold cursor-pointer">
                    {profile.globalInvoiceIssued ? 'Global Timbrada' : 'Factura Global'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {profile.buyList.map((row, idx) => (
                  <div key={row.productId} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={row.image} alt={row.name} className="w-9 h-9 rounded-lg object-cover" />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{row.name}</div>
                        <div className="text-[11px] text-[#5C5750] font-precision">
                          Stock {row.stockNow} · SNIIM {fmtShort(row.sniimKg)}/kg
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => onNudgeBuyBox(idx, -1)} className="w-7 h-7 rounded-lg keycap flex items-center justify-center cursor-pointer">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-precision font-bold w-10 text-center">{row.suggestedBoxes} cj</span>
                      <button onClick={() => onNudgeBuyBox(idx, 1)} className="w-7 h-7 rounded-lg keycap flex items-center justify-center cursor-pointer">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-[#E5E0D8] text-xs">
                <span>
                  Presupuesto estimado:{' '}
                  <strong className="font-precision text-sm text-[#1C5E3A]">
                    {fmtShort(profile.buyList.reduce((s, r) => s + r.suggestedBoxes * r.boxKg * r.sniimKg, 0))}
                  </strong>
                </span>
                <button onClick={() => onNotify('Lista de compras enviada a tu WhatsApp.')} className="px-3.5 py-2 rounded-xl keycap-primary font-bold cursor-pointer">
                  Enviar a WhatsApp
                </button>
              </div>
            </div>
          ) : (
            <div className="card-elevated rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#181614]">Bitácora Anti-Fuga de Bodega</h3>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 flex items-start gap-2.5 text-[#991B1B]">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">04:18 AM · Intento de peso manual bloqueado</div>
                    <div className="mt-0.5">Andén #2 intentó modificar -2.40 kg en Aguacate Hass sin lectura estable de Torrey.</div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] p-3.5 flex items-start gap-2.5 text-[#1C5E3A]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">05:05 AM · {profile.tarasRecoveredToday} cajas plásticas conciliadas</div>
                    <div className="mt-0.5">Ahorro directo en reposición de envases hoy: {fmtShort(profile.tarasRecoveredToday * 180)}.</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRODUCER CONSIGNMENT LIQUIDATION MODAL */}
      {liqLot && (
        <div onClick={(e) => e.target === e.currentTarget && setLiqLotId(null)} className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
            <div className="flex justify-between items-start border-b border-[#E5E0D8] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold">Liquidación al Productor · {liqLot.id}</h3>
                <p className="text-xs text-[#5C5750]">{liqLot.origin}</p>
              </div>
              <button onClick={() => setLiqLotId(null)} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const blocks = liqLot.salesBreakdown || [];
              const gross = blocks.reduce((s, b) => s + b.revenue, 0);
              const comm = gross * ((liqLot.commissionPct || 10) / 100);
              const costs = liqLot.freightCost + liqLot.handlingCost + liqLot.coolingCost;
              const net = gross - comm - costs;
              return (
                <div className="space-y-3 text-xs">
                  {blocks.map((b, i) => (
                    <div key={i} className="flex justify-between p-2.5 rounded-xl bg-[#F7F5F0] font-precision">
                      <span>{b.label} ({b.kg.toLocaleString('es-MX')} kg)</span>
                      <strong>{fmtMoney(b.revenue)}</strong>
                    </div>
                  ))}
                  <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-4 space-y-1.5 font-precision">
                    <div className="flex justify-between"><span>Venta bruta</span><strong>{fmtMoney(gross)}</strong></div>
                    <div className="flex justify-between text-[#B42318]"><span>(-) Comisión ({liqLot.commissionPct}%)</span><span>-{fmtMoney(comm)}</span></div>
                    <div className="flex justify-between text-[#B42318]"><span>(-) Flete, descarga y frío</span><span>-{fmtMoney(costs)}</span></div>
                    <div className="border-t border-[#E5E0D8] pt-2 flex justify-between text-base font-extrabold text-[#1C5E3A]">
                      <span>Neto al productor</span><span>{fmtMoney(net)}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onNotify(`Liquidación PDF + ${liqLot.shrinkPhotos} fotos de merma enviada por WhatsApp al productor.`);
                      setLiqLotId(null);
                    }}
                    className="w-full py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer"
                  >
                    Enviar Liquidación por WhatsApp
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* FLASH SALE MODAL */}
      {flashLot && (
        <div onClick={(e) => e.target === e.currentTarget && setFlashLotId(null)} className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2 text-[#D94E28]">
                <AlertCircle className="w-5 h-5" />
                <h3 className="font-display text-lg font-bold text-[#181614]">Difusión Oferta Flash</h3>
              </div>
              <button onClick={() => setFlashLotId(null)} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const p = profile.products.find((pr) => pr.id === flashLot.productId)!;
              const rem = getLotRemaining(flashLot);
              const fp = Math.max(10, Math.round(p.price * 0.72));
              return (
                <>
                  <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-4 text-xs italic">
                    “¡Oferta hoy en {profile.businessName}! Quedan {rem} {flashLot.unitLabel || p.unit} de <strong>{p.name}</strong> a <strong>{fmtShort(fp)}</strong> (normal {fmtShort(p.price)}).”
                  </div>
                  <button
                    onClick={() => {
                      onConfirmFlashSale(flashLot.id, fp);
                      setFlashLotId(null);
                    }}
                    className="w-full py-3 rounded-xl bg-[#B03A1A] hover:bg-[#922F14] text-white text-sm font-bold cursor-pointer"
                  >
                    Enviar oferta ahora
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

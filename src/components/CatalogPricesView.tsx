import React, { useState } from 'react';
import {
  ArrowDownRight,
  Edit3,
  Leaf,
  Lock,
  Minus,
  Plus,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { BusinessMode, FreshStatus, Product, ProfileData } from '../types';
import { FRESH_META } from '../data/initialData';
import { fmtMoney, fmtShort, getLotRemaining } from '../utils/format';

interface CatalogPricesViewProps {
  mode: BusinessMode;
  profile: ProfileData;
  onOpenNewProduct: () => void;
  onEditProduct: (p: Product) => void;
  onSetPrice: (productId: string, newPrice: number) => void;
  onBulkPriceAction: (action: 'discount_maduro' | 'match_sniim' | 'up_5_frutas') => void;
  onUpdateFreshness: (productId: string, status: FreshStatus, applyDiscount?: boolean) => void;
  onBroadcastPrices: () => void;
}

const Sparkline: React.FC<{ points: number[] }> = ({ points }) => {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(0.5, max - min);
  const poly = points
    .map((v, i) => `${(2 + (i / (points.length - 1)) * 68).toFixed(1)},${(20 - ((v - min) / span) * 16).toFixed(1)}`)
    .join(' ');
  const isUp = points[points.length - 1] >= points[0];
  return (
    <svg width="72" height="22" viewBox="0 0 72 22">
      <polyline fill="none" stroke={isUp ? '#D94E28' : '#1C5E3A'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={poly} />
    </svg>
  );
};

export const CatalogPricesView: React.FC<CatalogPricesViewProps> = ({
  mode,
  profile,
  onOpenNewProduct,
  onEditProduct,
  onSetPrice,
  onBulkPriceAction,
  onUpdateFreshness,
  onBroadcastPrices,
}) => {
  const isRetail = mode === 'verduleria';
  const [tab, setTab] = useState<'prices' | 'products' | 'freshness'>('prices');
  const [search, setSearch] = useState('');

  const filtered = profile.products.filter(
    (p) => !search.trim() || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="card-elevated rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#181614]">Catálogo, Precios y Frescura</h2>
          <p className="text-xs sm:text-sm text-[#5C5750] mt-0.5">
            Agrega productos, actualiza tus precios del día contra SNIIM y controla qué está recién llegado o maduro para oferta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={onBroadcastPrices} className="px-4 py-2.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Enviar lista WhatsApp
          </button>
          <button onClick={onOpenNewProduct} className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Nuevo Producto
          </button>
        </div>
      </div>

      {/* SUB-TABS + SEARCH */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1 text-xs">
          {[
            { id: 'prices', label: 'Cambiar Precios (Pizarra)' },
            { id: 'products', label: `Mis Productos (${profile.products.length})` },
            { id: 'freshness', label: 'Semáforo de Frescura' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg font-bold cursor-pointer transition ${
                tab === t.id ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750] hover:text-[#181614]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#5C5750] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar producto o clave..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E5E0D8] text-xs"
          />
        </div>
      </div>

      {/* VIEW 1: PIZARRA DE PRECIOS CON INPUT DIRECTO Y AJUSTE MASIVO */}
      {tab === 'prices' && (
        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#5C5750]">
              Edita el precio directo en el recuadro y presiona Enter. Actualiza <strong>Vender</strong> y <strong>Mi Tienda</strong> al instante.
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => onBulkPriceAction('discount_maduro')}
                className="px-3 py-1.5 rounded-lg bg-[#FDEEE9] text-[#B03A1A] border border-[#F4C7B8] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowDownRight className="w-3.5 h-3.5" /> -20% a Maduros/Rescate
              </button>
              <button
                onClick={() => onBulkPriceAction('match_sniim')}
                className="px-3 py-1.5 rounded-lg bg-[#E7F3EC] text-[#1C5E3A] border border-[#C4DFCE] text-xs font-bold cursor-pointer"
              >
                Igualar SNIIM
              </button>
              <button
                onClick={() => onBulkPriceAction('up_5_frutas')}
                className="px-3 py-1.5 rounded-lg keycap text-xs font-bold cursor-pointer"
              >
                +5% Frutas
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E5E0D8] text-[#5C5750]">
                  <th className="py-2.5 pr-3 font-bold">Producto y Zona</th>
                  <th className="py-2.5 px-2 font-bold">Tendencia</th>
                  <th className="py-2.5 px-2 font-bold">Costo</th>
                  <th className="py-2.5 px-2 font-bold">Ref. SNIIM</th>
                  <th className="py-2.5 px-2 font-bold">Precio de Hoy (Editable)</th>
                  <th className="py-2.5 px-2 font-bold">Margen</th>
                  <th className="py-2.5 pl-2 font-bold">Frescura / Regla</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {filtered.map((p) => {
                  const zone = profile.storageZones.find((z) => z.id === p.storageZoneId);
                  const margin = p.price > 0 ? (((p.price - p.cost) / p.price) * 100).toFixed(1) : '0';
                  const mNum = parseFloat(margin);
                  const meta = FRESH_META[p.status];
                  return (
                    <tr key={p.id} className="hover:bg-[#F7F5F0]">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-[#E5E0D8]" />
                          <div>
                            <div className="font-bold text-[#181614]">{p.name}</div>
                            <div className="text-[11px] text-[#5C5750]">
                              {p.sku} · {zone?.name || 'Bodega'} · {p.iva > 0 ? 'IVA 16%' : 'IVA 0%'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <Sparkline points={p.trend} />
                      </td>
                      <td className="py-3 px-2 font-precision text-[#5C5750]">{fmtMoney(p.cost)}</td>
                      <td className="py-3 px-2 font-precision font-semibold">
                        {p.sniim > 0 ? fmtMoney(p.sniim) : '—'}
                      </td>
                      <td className="py-3 px-2">
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => onSetPrice(p.id, Math.max(1, p.price - 5))} className="px-2 h-8 rounded-lg keycap font-precision font-bold cursor-pointer">-5</button>
                          <button onClick={() => onSetPrice(p.id, Math.max(1, p.price - 1))} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer"><Minus className="w-3.5 h-3.5" /></button>
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 font-precision text-[#5C5750]">$</span>
                            <input
                              type="number"
                              step="0.5"
                              value={p.price}
                              onChange={(e) => onSetPrice(p.id, Math.max(1, parseFloat(e.target.value) || 1))}
                              className="w-20 pl-5 pr-1.5 h-8 rounded-lg bg-white border border-[#D8D2C8] font-precision text-sm font-bold text-right"
                            />
                          </div>
                          <button onClick={() => onSetPrice(p.id, p.price + 1)} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
                          <button onClick={() => onSetPrice(p.id, p.price + 5)} className="px-2 h-8 rounded-lg keycap font-precision font-bold cursor-pointer">+5</button>
                        </div>
                      </td>
                      <td className={`py-3 px-2 font-precision font-bold ${mNum <= 0 ? 'text-[#B42318]' : mNum < 18 ? 'text-[#8A4B08]' : 'text-[#1C5E3A]'}`}>
                        {margin}%
                      </td>
                      <td className="py-3 pl-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${meta.pillCls}`}>{meta.short}</span>
                          {p.contractLocked && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFECE5] text-[#181614] text-[11px] font-bold" title={`Precio protegido contrato VIP: ${fmtMoney(p.contractPrice || p.price)}`}>
                              <Lock className="w-3 h-3" /> Contrato {p.contractPrice ? fmtShort(p.contractPrice) : ''}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: DIRECTORY OF ALL PRODUCTS WITH EDIT */}
      {tab === 'products' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const zone = profile.storageZones.find((z) => z.id === p.storageZoneId);
            const lot = profile.lots.find((l) => l.id === p.lotId);
            const rem = lot ? getLotRemaining(lot) : p.stockCount ?? 0;
            const meta = FRESH_META[p.status];
            return (
              <div key={p.id} className="card-elevated rounded-2xl p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <img src={p.image} alt={p.name} className="w-16 h-16 rounded-xl object-cover border border-[#E5E0D8] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-precision text-[11px] font-bold text-[#5C5750]">{p.sku}</span>
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${meta.pillCls}`}>{meta.short}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#181614] truncate mt-0.5">{p.name}</h3>
                    <div className="text-xs text-[#5C5750] truncate">{p.subtitle}</div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-2.5 grid grid-cols-3 gap-2 text-xs font-precision">
                  <div>
                    <div className="text-[10px] text-[#5C5750]">Venta</div>
                    <div className="font-bold text-[#1C5E3A]">{fmtMoney(p.price)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5C5750]">Stock</div>
                    <div className="font-bold text-[#181614]">{rem} {lot?.unitLabel || p.unit}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5C5750]">Zona</div>
                    <div className="font-bold text-[#181614] truncate">{zone?.name.split(' ')[0] || 'Bodega'}</div>
                  </div>
                </div>

                <button
                  onClick={() => onEditProduct(p)}
                  className="w-full py-2 rounded-xl keycap text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Editar producto, foto o zona
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: 4-STAGE FRESHNESS KANBAN BOARD */}
      {tab === 'freshness' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {(['prime', 'punto', 'maduro', 'rescate'] as FreshStatus[]).map((st) => {
            const meta = FRESH_META[st];
            const list = filtered.filter((p) => p.status === st);
            return (
              <div key={st} className="card-elevated rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ background: meta.dotColor }} />
                    <div>
                      <div className="font-display text-sm font-bold text-[#181614]">{meta.short}</div>
                      <div className="text-[11px] text-[#5C5750]">{meta.hoursHint}</div>
                    </div>
                  </div>
                  <span className="font-precision text-xs font-bold px-2 py-0.5 rounded-full bg-[#EFECE5]">{list.length}</span>
                </div>

                <div className="space-y-2.5">
                  {list.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#5C5750] border border-dashed border-[#E5E0D8] rounded-xl">
                      Sin productos aquí
                    </div>
                  ) : (
                    list.map((p) => (
                      <div key={p.id} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3 space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-[#E5E0D8]" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#181614] truncate">{p.name}</div>
                            <div className="text-xs font-precision font-bold text-[#1C5E3A]">{fmtMoney(p.price)}/{p.unit}</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(['prime', 'punto', 'maduro', 'rescate'] as FreshStatus[])
                            .filter((x) => x !== st)
                            .map((target) => (
                              <button
                                key={target}
                                onClick={() => onUpdateFreshness(p.id, target, false)}
                                className="px-2 py-1 rounded-md bg-white border border-[#E5E0D8] hover:border-[#181614] text-[10px] font-bold cursor-pointer"
                              >
                                → {FRESH_META[target].short}
                              </button>
                            ))}
                        </div>
                        {(st === 'maduro' || st === 'rescate') && (
                          <button
                            onClick={() => onUpdateFreshness(p.id, st, true)}
                            className="w-full py-1.5 rounded-lg bg-[#B03A1A] hover:bg-[#922F14] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" /> -20% oferta rápida
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

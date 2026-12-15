import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  MapPin,
  MessageSquare,
  Mic,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { BusinessMode, IncomingOrder, OrderLine, Product, ProfileData, RipenessPref } from '../types';
import { FRESH_META } from '../data/initialData';
import { fmtMoney, fmtShort, getDeliveryFeeForZone, getEffectivePrice } from '../utils/format';
import { QuickComandaStudio } from './QuickComandaStudio';

interface OrdersAndStoreViewProps {
  mode: BusinessMode;
  profile: ProfileData;
  onAcceptToComanda: (orderId: string) => void;
  onCreateComanda: (payload: {
    clientId: string;
    source: IncomingOrder['source'];
    rawNote: string;
    items: OrderLine[];
    sendToPos: boolean;
  }) => IncomingOrder | null;
  onOpenComandaTicket: (order: IncomingOrder) => void;
  onNudgeActualWeight: (orderId: string, itemIdx: number, delta: number) => void;
  onApproveOrder: (orderId: string, sendToPos: boolean) => void;
  onPlaceCustomerOrder: (payload: {
    clientId: string;
    deliveryZoneId: string;
    deliveryWindow: string;
    deliveryFee: number;
    notes: string;
    items: OrderLine[];
  }) => void;
  onGoToPos: () => void;
  onNotify: (msg: string) => void;
}

const RIPENESS_OPTS: RipenessPref[] = ['Firme / Verde', 'Al punto hoy', 'Maduro para salsa'];

export const OrdersAndStoreView: React.FC<OrdersAndStoreViewProps> = ({
  mode,
  profile,
  onAcceptToComanda,
  onCreateComanda,
  onOpenComandaTicket,
  onNudgeActualWeight,
  onApproveOrder,
  onPlaceCustomerOrder,
  onGoToPos,
  onNotify,
}) => {
  const isRetail = mode === 'verduleria';

  // UNMISTAKABLE 3-STEP FLOW + STOREFRONT PREVIEW
  // step1 = Mensajes que llegaron (WhatsApp / Audio / Foto) -> 1 toque para volverlo Comanda
  // step2 = Comandas surtiéndose (Hoja del diablero para tachar cajas y pesar)
  // step3 = En Caja / Listas (ya en el Diablito o cobradas)
  // store = Vista previa de tu Tienda Online
  const [tab, setTab] = useState<'step1' | 'step2' | 'step3' | 'store'>('step1');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [routeFilter, setRouteFilter] = useState<string>('ALL');
  const [pickedChecks, setPickedChecks] = useState<Record<string, boolean>>({});

  const selectableClients = profile.clients.filter((c) => c.id !== 'c0' && c.id !== 'vc0');

  // Storefront preview state
  const [buyerId, setBuyerId] = useState(selectableClients[0]?.id || profile.clients[0].id);
  const [storeSearch, setStoreSearch] = useState('');
  const [storeNotes, setStoreNotes] = useState('');
  const [basket, setBasket] = useState<Record<string, { qty: number; ripeness: RipenessPref }>>({});

  useEffect(() => {
    const first = profile.clients.find((c) => c.id !== 'c0' && c.id !== 'vc0') || profile.clients[0];
    setBuyerId(first.id);
    setRouteFilter('ALL');
    setBasket({});
    setPickedChecks({});
    setShowPasteBox(false);
  }, [mode]);

  const inboxOrders = profile.orders.filter((o) => o.status === 'inbox');
  const pickingOrders = profile.orders.filter((o) => o.status === 'picking');
  const doneOrders = profile.orders.filter((o) => o.status === 'in_pos' || o.status === 'approved');

  const visiblePicking = pickingOrders.filter((o) => routeFilter === 'ALL' || o.deliveryZoneId === routeFilter);

  // Consolidated Picking Sheet by Storage Zone for active Comandas
  const zonePickTotals = useMemo(() => {
    const map = new Map<string, { name: string; totalKg: number; lines: number }>();
    pickingOrders.forEach((o) => {
      o.items.forEach((it) => {
        const p = profile.products.find((pr) => pr.id === it.productId);
        if (!p) return;
        const z = profile.storageZones.find((sz) => sz.id === p.storageZoneId);
        const key = z?.id || 'general';
        const cur = map.get(key) || { name: z?.name || 'Bodega', totalKg: 0, lines: 0 };
        cur.totalKg = Number((cur.totalKg + (p.unit === 'kg' ? it.actualQty : it.actualQty * 1.2)).toFixed(1));
        cur.lines += 1;
        map.set(key, cur);
      });
    });
    return Array.from(map.values());
  }, [pickingOrders, profile.products, profile.storageZones]);

  const computeTotals = (ord: IncomingOrder) => {
    const client = profile.clients.find((c) => c.id === ord.clientId) || profile.clients[0];
    let estTotal = ord.deliveryFee || 0;
    let actualTotal = ord.deliveryFee || 0;
    let totalKg = 0;
    ord.items.forEach((it) => {
      const p = profile.products.find((pr) => pr.id === it.productId);
      if (!p) return;
      const up = it.lockedPrice !== undefined ? it.lockedPrice : getEffectivePrice(p, client);
      estTotal += it.estQty * up * (1 + p.iva);
      actualTotal += it.actualQty * up * (1 + p.iva);
      totalKg += p.unit === 'kg' ? it.actualQty : it.actualQty * (p.boxKg || 1);
    });
    return { estTotal, actualTotal, diff: actualTotal - estTotal, totalKg, client };
  };

  // Storefront calculations
  const buyer = profile.clients.find((c) => c.id === buyerId) || selectableClients[0] || profile.clients[0];
  const buyerZone = profile.deliveryZones.find((z) => z.id === buyer.deliveryZoneId);
  const storeProducts = profile.products.filter(
    (p) => !storeSearch.trim() || p.name.toLowerCase().includes(storeSearch.toLowerCase())
  );

  const basketEntries = Object.entries(basket)
    .map(([pid, entry]) => {
      const p = profile.products.find((pr) => pr.id === pid);
      return p ? { product: p, ...entry } : null;
    })
    .filter(Boolean) as { product: Product; qty: number; ripeness: RipenessPref }[];

  const storeSubtotal = basketEntries.reduce(
    (s, e) => s + e.qty * getEffectivePrice(e.product, buyer) * (1 + e.product.iva),
    0
  );
  const storeFee = getDeliveryFeeForZone(buyerZone, storeSubtotal);

  const updateBasket = (p: Product, delta: number) => {
    setBasket((prev) => {
      const cur = prev[p.id] || { qty: 0, ripeness: 'Al punto hoy' as RipenessPref };
      const nextQty = Math.max(0, Number((cur.qty + delta).toFixed(2)));
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[p.id];
        return copy;
      }
      return { ...prev, [p.id]: { ...cur, qty: nextQty } };
    });
  };

  const loadUsualOrder = () => {
    if (isRetail) {
      setBasket({
        vp1: { qty: 1, ripeness: 'Al punto hoy' },
        vp2: { qty: 2, ripeness: 'Firme / Verde' },
        vp3: { qty: 1, ripeness: 'Al punto hoy' },
        vc_p1: { qty: 1, ripeness: 'Al punto hoy' },
      });
    } else {
      setBasket({
        p1: { qty: 20, ripeness: 'Al punto hoy' },
        p2: { qty: 40, ripeness: 'Firme / Verde' },
        p3: { qty: 18, ripeness: 'Al punto hoy' },
        p4: { qty: 25, ripeness: 'Firme / Verde' },
      });
    }
  };

  const submitStoreOrder = () => {
    if (basketEntries.length === 0) return;
    onPlaceCustomerOrder({
      clientId: buyer.id,
      deliveryZoneId: buyer.deliveryZoneId,
      deliveryWindow: buyerZone ? `${buyerZone.name} (${buyerZone.cutoffTime})` : 'Entrega estándar',
      deliveryFee: storeFee,
      notes: storeNotes.trim() || `Pedido desde Tienda Verti (${basketEntries.length} productos).`,
      items: basketEntries.map((e) => ({
        productId: e.product.id,
        estQty: e.qty,
        actualQty: e.qty,
        ripeness: e.ripeness,
        note: `${e.qty} ${e.product.unit} · ${e.ripeness}`,
      })),
    });
    setBasket({});
    setStoreNotes('');
    setTab('step1');
  };

  return (
    <div className="space-y-5">
      {/* =====================================================================
          VISUAL 3-STEP COMANDA BAR (EXPLAINS THE ENTIRE WORKFLOW IN 3 SECONDS!)
          ===================================================================== */}
      <div className="card-elevated rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#181614]">
              ¿Cómo funciona tu Comanda? En 3 pasos simples
            </h2>
            <p className="text-xs text-[#5C5750]">
              1) Llega el WhatsApp → 2) Tu empleado surte la comanda tachando cajas → 3) Sube a Caja y se cobra.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab(tab === 'store' ? 'step1' : 'store')}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'store' ? 'bg-[#181614] text-white' : 'keycap text-[#181614]'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              {tab === 'store' ? 'Volver a Comandas' : 'Mi Tienda Online'}
            </button>
          </div>
        </div>

        {/* 3 BIG NUMBERED STEP CARDS */}
        {tab !== 'store' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setTab('step1')}
              className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                tab === 'step1'
                  ? 'bg-[#E7F3EC] border-[#1C5E3A]'
                  : 'bg-[#FAF8F4] border-[#E5E0D8] hover:border-[#C7C1B6]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl font-precision text-sm font-bold flex items-center justify-center shrink-0 ${
                    tab === 'step1' ? 'bg-[#1C5E3A] text-white' : 'bg-[#E5E0D8] text-[#181614]'
                  }`}
                >
                  1
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#181614] leading-tight">Mensajes nuevos</div>
                  <div className="text-[11px] text-[#5C5750] truncate">WhatsApp, audios y fotos</div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-precision text-xs font-bold shrink-0 ${
                  inboxOrders.length > 0 ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                }`}
              >
                {inboxOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('step2')}
              className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                tab === 'step2'
                  ? 'bg-[#E7F3EC] border-[#1C5E3A]'
                  : 'bg-[#FAF8F4] border-[#E5E0D8] hover:border-[#C7C1B6]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl font-precision text-sm font-bold flex items-center justify-center shrink-0 ${
                    tab === 'step2' ? 'bg-[#1C5E3A] text-white' : 'bg-[#E5E0D8] text-[#181614]'
                  }`}
                >
                  2
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#181614] leading-tight">Comandas en surtido</div>
                  <div className="text-[11px] text-[#5C5750] truncate">Hoja del diablero y báscula</div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-precision text-xs font-bold shrink-0 ${
                  pickingOrders.length > 0 ? 'bg-[#B03A1A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                }`}
              >
                {pickingOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('step3')}
              className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                tab === 'step3'
                  ? 'bg-[#E7F3EC] border-[#1C5E3A]'
                  : 'bg-[#FAF8F4] border-[#E5E0D8] hover:border-[#C7C1B6]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl font-precision text-sm font-bold flex items-center justify-center shrink-0 ${
                    tab === 'step3' ? 'bg-[#1C5E3A] text-white' : 'bg-[#E5E0D8] text-[#181614]'
                  }`}
                >
                  3
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#181614] leading-tight">En Caja / Listas</div>
                  <div className="text-[11px] text-[#5C5750] truncate">Subidas al Diablito o cobradas</div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full font-precision text-xs font-bold bg-[#EFECE5] text-[#181614] shrink-0">
                {doneOrders.length}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* =====================================================================
          STEP 1: MENSAJES NUEVOS (REAL WHATSAPP INBOX -> 1-TAP TO COMANDA!)
          ===================================================================== */}
      {tab === 'step1' && (
        <div className="space-y-4">
          {/* Action Strip: Toggle Paste/Dictate Box Only When Needed */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F4] border border-[#E5E0D8] rounded-2xl px-4 py-3">
            <div className="text-xs text-[#181614]">
              <strong>Paso 1:</strong> Revisa los mensajes que acaban de llegar. Verti ya tradujo cada fruta y kilo por ti.
            </div>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="px-3.5 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {showPasteBox ? 'Ocultar captura manual' : 'Pegar o Dictar un WhatsApp nuevo'}
            </button>
          </div>

          {showPasteBox && (
            <QuickComandaStudio
              mode={mode}
              profile={profile}
              onCreateComanda={(payload) => {
                const created = onCreateComanda(payload);
                setShowPasteBox(false);
                if (!payload.sendToPos) setTab('step2');
                return created;
              }}
              onOpenTicket={onOpenComandaTicket}
              onNotify={onNotify}
            />
          )}

          {inboxOrders.length === 0 ? (
            <div className="card-elevated rounded-2xl p-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#1C5E3A] mx-auto" />
              <div className="font-display text-lg font-extrabold text-[#181614]">
                ¡No tienes mensajes sin leer!
              </div>
              <p className="text-xs text-[#5C5750] max-w-md mx-auto">
                Todos tus WhatsApps ya pasaron al <strong>Paso 2 (Comandas en surtido)</strong> para que el diablero los cargue.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTab('step2')}
                  className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer"
                >
                  Ir al Paso 2: Ver Comandas ({pickingOrders.length}) →
                </button>
                <button
                  type="button"
                  onClick={() => setShowPasteBox(true)}
                  className="px-4 py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer"
                >
                  + Pegar o Dictar mensaje nuevo
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {inboxOrders.map((ord) => {
                const { estTotal, totalKg, client } = computeTotals(ord);
                const creditBlocked =
                  client.creditLimit > 0 && (client.overdueDays >= 15 || client.balance + estTotal > client.creditLimit);

                return (
                  <div key={ord.id} className="card-elevated rounded-2xl p-5 flex flex-col justify-between gap-4 border-l-4 border-l-[#1C5E3A]">
                    <div className="space-y-3.5">
                      {/* Sender Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#E7F3EC] text-[#1C5E3A] font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                            {ord.clientName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-base font-extrabold text-[#181614] truncate">
                              {ord.clientName}
                            </div>
                            <div className="text-xs text-[#5C5750] flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#1C5E3A] inline-flex items-center gap-1">
                                {ord.source === 'Audio WhatsApp' ? (
                                  <Mic className="w-3.5 h-3.5" />
                                ) : ord.source === 'Foto Libreta IA' ? (
                                  <Camera className="w-3.5 h-3.5" />
                                ) : (
                                  <MessageSquare className="w-3.5 h-3.5" />
                                )}
                                {ord.source}
                              </span>
                              <span>· {ord.time}</span>
                              <span>· {ord.deliveryWindow}</span>
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#E7F3EC] text-[#1C5E3A] text-[11px] font-bold whitespace-nowrap shrink-0">
                          Recién llegado
                        </span>
                      </div>

                      {/* Original WhatsApp Bubble */}
                      <div className="rounded-2xl rounded-tl-sm bg-[#EDF8F1] border border-[#C4DFCE] p-3.5 space-y-2">
                        <div className="text-[11px] font-bold text-[#1C5E3A] flex items-center justify-between">
                          <span>Mensaje original del cliente:</span>
                          {ord.source === 'Audio WhatsApp' && (
                            <span className="font-precision text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#C4DFCE]">
                              🎤 Audio 0:18 transcrito
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-[#181614] leading-relaxed">{ord.rawNote}</p>
                      </div>

                      {creditBlocked && (
                        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#991B1B] font-bold flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>Aviso: Saldo vencido ({fmtShort(client.balance)} / {fmtShort(client.creditLimit)}). Cobrar de contado al entregar.</span>
                        </div>
                      )}

                      {/* What Verti Automatically Understood */}
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-[#181614] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#1C5E3A]" />
                          Verti ya armó esta lista ({ord.items.length} productos · ~{totalKg.toFixed(0)} kg):
                        </div>
                        <div className="space-y-1.5">
                          {ord.items.map((it, idx) => {
                            const p = profile.products.find((pr) => pr.id === it.productId);
                            if (!p) return null;
                            const z = profile.storageZones.find((sz) => sz.id === p.storageZoneId);
                            return (
                              <div
                                key={idx}
                                className="rounded-xl bg-[#FAF8F4] border border-[#E5E0D8] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <img src={p.image} alt={p.name} className="w-8 h-8 rounded-lg object-cover border border-[#E5E0D8] shrink-0" />
                                  <div className="min-w-0">
                                    <div className="font-bold text-[#181614] truncate">{p.name}</div>
                                    <div className="text-[11px] text-[#5C5750] truncate">
                                      {z?.name || 'Bodega'} · {it.ripeness || 'Al punto hoy'}
                                    </div>
                                  </div>
                                </div>
                                <span className="font-precision text-sm font-bold text-[#1C5E3A] whitespace-nowrap shrink-0">
                                  {it.estQty} {p.unit}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* UNMISTAKABLE 1-TAP ACTION */}
                    <div className="border-t border-[#E5E0D8] pt-3.5 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-[#5C5750]">Total aproximado</span>
                        <span className="font-display text-xl font-extrabold text-[#181614] tabular">
                          {fmtMoney(estTotal)}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onAcceptToComanda(ord.id);
                            setTab('step2');
                          }}
                          className="w-full py-3 px-4 rounded-xl keycap-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4 shrink-0" /> Aceptar y hacer Comanda →
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveOrder(ord.id, true)}
                          className="w-full py-3 px-3 rounded-xl keycap text-xs sm:text-sm font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4 text-[#1C5E3A] shrink-0" /> Cobrar directo
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          STEP 2: COMANDAS EN SURTIDO (HOJA VIVA DEL DIABLERO + PESO REAL!)
          ===================================================================== */}
      {tab === 'step2' && (
        <div className="space-y-4">
          {/* Explanation + Consolidated Picking Summary */}
          <div className="card-elevated rounded-2xl p-4 space-y-3">
            <div className="text-xs text-[#181614]">
              <strong>Paso 2 (La Comanda):</strong> Aquí el diablero o empleado va tachando lo que ya cargó, corrige los kilos exactos de báscula y al terminar la manda a <strong>Caja</strong>.
            </div>

            {zonePickTotals.length > 0 && (
              <div className="rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] p-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[#1C5E3A]">Resumen para sacar de bodega:</span>
                {zonePickTotals.map((z) => (
                  <span key={z.name} className="px-2.5 py-1 rounded-lg bg-white border border-[#C4DFCE] font-precision font-bold text-[#181614]">
                    {z.name}: {z.totalKg} kg
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-bold text-[#5C5750]">Ruta:</span>
              <button
                onClick={() => setRouteFilter('ALL')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${routeFilter === 'ALL' ? 'bg-[#181614] text-white' : 'bg-[#EFECE5] text-[#5C5750]'}`}
              >
                Todas ({pickingOrders.length})
              </button>
              {profile.deliveryZones.map((z) => (
                <button
                  key={z.id}
                  onClick={() => setRouteFilter(z.id)}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${routeFilter === z.id ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'}`}
                >
                  {z.name}
                </button>
              ))}
            </div>
          </div>

          {visiblePicking.length === 0 ? (
            <div className="card-elevated rounded-2xl p-8 text-center space-y-3">
              <ClipboardList className="w-9 h-9 text-[#8F897F] mx-auto" />
              <div className="font-display text-lg font-bold text-[#181614]">No hay comandas surtiéndose ahora</div>
              <p className="text-xs text-[#5C5750]">Acepta un mensaje del Paso 1 para que aparezca aquí lista para el diablero.</p>
              <button
                type="button"
                onClick={() => setTab('step1')}
                className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer"
              >
                ← Ver Mensajes nuevos ({inboxOrders.length})
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visiblePicking.map((ord) => {
                const { estTotal, actualTotal, diff, totalKg, client } = computeTotals(ord);
                const checkedCount = ord.items.filter((_, idx) => pickedChecks[`${ord.id}-${idx}`]).length;
                const allDone = checkedCount === ord.items.length && ord.items.length > 0;

                return (
                  <div key={ord.id} className="card-elevated rounded-2xl overflow-hidden flex flex-col justify-between">
                    {/* Dark Kitchen/Warehouse Ticket Header */}
                    <div>
                      <div className="bg-[#181614] text-white px-5 py-3.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-precision text-[11px] text-[#A3E635] uppercase tracking-wider">
                            COMANDA {ord.id} · ~{totalKg.toFixed(0)} KG ({totalKg > 150 ? '2 diablitos' : '1 diablito'})
                          </div>
                          <div className="font-display text-lg font-extrabold truncate mt-0.5">{ord.clientName}</div>
                          <div className="text-xs text-[#D8D2C8] mt-0.5">
                            {ord.deliveryWindow} · {ord.time}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full font-precision text-xs font-bold shrink-0 ${
                            allDone ? 'bg-[#1C5E3A] text-white' : 'bg-white/15 text-white'
                          }`}
                        >
                          {checkedCount} / {ord.items.length} ✓
                        </span>
                      </div>

                      {/* Tappable Checklist Lines */}
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-[#5C5750]">
                          <span className="font-semibold">Toca el cuadrito al cargar · Ajusta el peso real:</span>
                          <span className="font-precision font-bold text-[#181614]">
                            Ajuste: {diff >= 0 ? '+' : ''}{fmtMoney(diff)}
                          </span>
                        </div>

                        {ord.items.map((it, idx) => {
                          const p = profile.products.find((pr) => pr.id === it.productId);
                          if (!p) return null;
                          const zone = profile.storageZones.find((sz) => sz.id === p.storageZoneId);
                          const up = it.lockedPrice !== undefined ? it.lockedPrice : getEffectivePrice(p, client);
                          const step = p.unit === 'kg' ? (isRetail ? 0.05 : 0.5) : 1;
                          const checkKey = `${ord.id}-${idx}`;
                          const isPicked = !!pickedChecks[checkKey];

                          return (
                            <div
                              key={idx}
                              className={`rounded-xl border p-3 space-y-2.5 text-xs transition ${
                                isPicked ? 'bg-[#E7F3EC] border-[#1C5E3A]' : 'bg-[#FAF8F4] border-[#E5E0D8]'
                              }`}
                            >
                              {/* Row 1: Checkbox + Photo + Product/Zone (left) | Money (right) */}
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPickedChecks((prev) => ({ ...prev, [checkKey]: !prev[checkKey] }))}
                                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer flex-1"
                                >
                                  <span
                                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                                      isPicked ? 'bg-[#1C5E3A] border-[#1C5E3A] text-white' : 'bg-white border-[#B8B2A7]'
                                    }`}
                                  >
                                    {isPicked && <Check className="w-4 h-4" />}
                                  </span>
                                  <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-[#E5E0D8] shrink-0" />
                                  <div className="min-w-0">
                                    <div className={`text-sm font-bold truncate ${isPicked ? 'line-through text-[#1C5E3A]' : 'text-[#181614]'}`}>
                                      {p.name}
                                    </div>
                                    <div className="text-[11px] text-[#5C5750] truncate">
                                      📍 {zone?.name || 'Bodega'} · {it.ripeness || 'Al punto'}
                                    </div>
                                  </div>
                                </button>
                                <span className="font-precision text-sm font-bold text-[#181614] shrink-0 whitespace-nowrap">
                                  {fmtMoney(it.actualQty * up * (1 + p.iva))}
                                </span>
                              </div>

                              {/* Row 2: Requested vs Real Weighed Stepper */}
                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]/70">
                                <span className="text-[11px] text-[#5C5750] font-precision">
                                  Pidió: <strong>{it.estQty} {p.unit}</strong>
                                </span>
                                <div className="inline-flex items-center gap-1 bg-white border border-[#E5E0D8] rounded-xl p-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onNudgeActualWeight(ord.id, idx, -step)}
                                    aria-label="Restar peso real"
                                    className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="font-precision text-xs font-bold min-w-[64px] text-center text-[#1C5E3A] whitespace-nowrap">
                                    {it.actualQty} {p.unit}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onNudgeActualWeight(ord.id, idx, step)}
                                    aria-label="Sumar peso real"
                                    className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Footer: Print/WhatsApp Diablero OR Send to Cash Register! */}
                    <div className="px-4 py-3.5 bg-[#FAF8F4] border-t border-[#E5E0D8] space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-[#5C5750]">
                          Estimado {fmtMoney(estTotal)}
                        </span>
                        <div className="text-right">
                          <span className="text-[11px] text-[#5C5750] mr-1.5">Total real:</span>
                          <span className="font-display text-2xl font-extrabold text-[#1C5E3A] tabular">
                            {fmtMoney(actualTotal)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenComandaTicket(ord)}
                          className="w-full py-2.5 px-3 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-4 h-4 text-[#1C5E3A] shrink-0" /> Imprimir / WA Diablero
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveOrder(ord.id, true)}
                          className="w-full py-2.5 px-4 rounded-xl keycap-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4 shrink-0" /> Listo → Cobrar en Caja
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          STEP 3: EN CAJA / LISTAS (HISTORIAL Y ACCESO A COBRAR)
          ===================================================================== */}
      {tab === 'step3' && (
        <div className="space-y-4">
          {doneOrders.length === 0 ? (
            <div className="card-elevated rounded-2xl p-8 text-center space-y-3">
              <ShoppingBag className="w-9 h-9 text-[#8F897F] mx-auto" />
              <div className="font-display text-lg font-bold text-[#181614]">Aún no has enviado comandas a Caja</div>
              <p className="text-xs text-[#5C5750]">
                Cuando toques <strong>«Listo → Cobrar en Caja»</strong> en el Paso 2, aparecerán aquí y en tu Diablito de <strong>Vender</strong>.
              </p>
              <button
                type="button"
                onClick={() => setTab('step2')}
                className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer"
              >
                Ir a Comandas en surtido ({pickingOrders.length})
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {doneOrders.map((ord) => {
                const { actualTotal, totalKg } = computeTotals(ord);
                return (
                  <div key={ord.id} className="card-elevated rounded-2xl p-5 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-precision text-xs font-bold text-[#5C5750]">{ord.id} · {ord.time}</div>
                        <div className="font-display text-base font-extrabold text-[#181614]">{ord.clientName}</div>
                        <div className="text-xs text-[#5C5750]">{ord.items.length} productos · ~{totalKg.toFixed(1)} kg</div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          ord.status === 'approved' ? 'bg-[#E7F3EC] text-[#1C5E3A]' : 'bg-[#EEF4FF] text-[#1D4ED8]'
                        }`}
                      >
                        {ord.status === 'approved' ? 'Cobrada ✓' : 'En Diablito (Caja)'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E5E0D8] pt-3">
                      <span className="font-display text-xl font-extrabold text-[#1C5E3A] tabular">{fmtMoney(actualTotal)}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenComandaTicket(ord)}
                          className="px-3 py-2 rounded-xl keycap text-xs font-bold cursor-pointer"
                        >
                          Ver Comanda
                        </button>
                        {ord.status === 'in_pos' && (
                          <button
                            type="button"
                            onClick={onGoToPos}
                            className="px-3.5 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            Ir a Cobrar <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          VISTA PREVIA: MI TIENDA ONLINE (COMO LA VE EL CLIENTE)
          ===================================================================== */}
      {tab === 'store' && (
        <div className="space-y-5">
          {/* Unmistakable Customer Preview Banner */}
          <div className="rounded-2xl bg-[#181614] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#A3E635]" />
              <span>
                <strong>Vista Previa de Cliente:</strong> Los pedidos que hagan tus clientes aquí llegan directo al <strong>Paso 1 (Mensajes nuevos)</strong>.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNotify('Enlace de tu Tienda Verti copiado para compartir por WhatsApp.')}
                className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> Copiar enlace
              </button>
              <button
                onClick={() => setTab('step1')}
                className="px-3 py-1 rounded-lg bg-white text-[#181614] font-bold cursor-pointer"
              >
                Volver a Comandas
              </button>
            </div>
          </div>

          {/* Editorial Harvest Hero */}
          <div className="relative rounded-3xl overflow-hidden border border-[#E5E0D8] min-h-[210px] flex items-center bg-[#F6F4EF]">
            <img src="./images/hero_storefront.jpg" alt="Cosecha fresca" className="absolute inset-0 w-full h-full object-cover object-left" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F7F5F0]/45 via-[#F7F5F0]/88 to-[#F7F5F0]" />
            <div className="relative z-10 max-w-xl ml-auto p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#181614] leading-[1.08]">
                {isRetail ? 'Fruta y verdura fresca a la puerta de tu casa.' : 'Cosecha de madrugada, lista para tu cocina.'}
              </h2>
              <p className="text-xs sm:text-sm text-[#434A45]">
                Precios actualizados hoy en {profile.businessName}. Elige el punto de madurez y tu pedido se ajusta al peso exacto de báscula.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button onClick={loadUsualOrder} className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" /> Repetir pedido habitual en 1 toque
                </button>
                {buyerZone && (
                  <span className="px-3.5 py-2.5 rounded-xl bg-white/95 border border-[#E5E0D8] text-xs font-semibold text-[#181614] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#1C5E3A]" /> {buyerZone.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Client Selector + Search */}
          <div className="card-elevated rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-[#5C5750]">Comprando como:</span>
              <select
                value={buyer.id}
                onChange={(e) => setBuyerId(e.target.value)}
                className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 font-bold text-[#181614]"
              >
                {selectableClients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {buyerZone && (
                <span className="text-[#1C5E3A] font-semibold flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {buyerZone.name} · Envío {storeFee === 0 ? 'Gratis' : fmtShort(storeFee)}
                </span>
              )}
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-[#5C5750] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                placeholder="Buscar en la tienda..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {storeProducts.map((p) => {
                const eff = getEffectivePrice(p, buyer);
                const cur = basket[p.id];
                const step = isRetail ? (p.unit === 'kg' ? 0.5 : 1) : p.unit === 'kg' ? p.boxKg : 1;
                const fresh = FRESH_META[p.status];
                return (
                  <div key={p.id} className="card-interactive rounded-2xl overflow-hidden flex flex-col">
                    <div className="relative aspect-[4/3] bg-[#F6F4EF]">
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      <span className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${fresh.pillCls}`}>
                        {fresh.short}
                      </span>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="font-display text-sm font-bold text-[#181614]">{p.name}</div>
                        <div className="font-precision text-base font-bold text-[#1C5E3A] mt-0.5">
                          {fmtMoney(eff)} <span className="text-[11px] font-sans font-normal text-[#5C5750]">/ {p.unit}</span>
                        </div>
                      </div>

                      {cur ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between bg-[#E7F3EC] border border-[#C4DFCE] rounded-xl p-1">
                            <button onClick={() => updateBasket(p, -step)} className="w-8 h-8 rounded-lg bg-white flex items-center justify-center cursor-pointer">
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-precision text-xs font-bold text-[#1C5E3A]">{cur.qty} {p.unit}</span>
                            <button onClick={() => updateBasket(p, step)} className="w-8 h-8 rounded-lg bg-[#1C5E3A] text-white flex items-center justify-center cursor-pointer">
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <select
                            value={cur.ripeness}
                            onChange={(e) =>
                              setBasket((prev) => ({ ...prev, [p.id]: { ...prev[p.id], ripeness: e.target.value as RipenessPref } }))
                            }
                            className="w-full rounded-lg bg-[#F7F5F0] border border-[#E5E0D8] px-2 py-1 text-[11px] font-semibold"
                          >
                            {RIPENESS_OPTS.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <button
                          onClick={() => updateBasket(p, step)}
                          className="w-full py-2 rounded-xl keycap text-xs font-bold text-[#181614] cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Agregar ({step} {p.unit})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Storefront Basket */}
            <div className="xl:col-span-4 card-elevated rounded-2xl p-5 space-y-4 sticky top-20">
              <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
                <div>
                  <div className="font-display text-base font-bold text-[#181614]">Pedido del cliente</div>
                  <div className="text-xs text-[#5C5750]">{buyer.name}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#E7F3EC] text-[#1C5E3A] font-precision text-xs font-bold">
                  {basketEntries.length} arts.
                </span>
              </div>

              {basketEntries.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#5C5750]">
                  <ShoppingBag className="w-5 h-5 mx-auto mb-1 text-[#8F897F]" />
                  Agrega productos o usa “Repetir pedido habitual”.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {basketEntries.map((e) => (
                    <div key={e.product.id} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-2.5 flex justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{e.product.name}</div>
                        <div className="text-[11px] text-[#5C5750]">{e.qty} {e.product.unit} · {e.ripeness}</div>
                      </div>
                      <span className="font-precision font-bold">{fmtMoney(e.qty * getEffectivePrice(e.product, buyer))}</span>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                rows={2}
                value={storeNotes}
                onChange={(e) => setStoreNotes(e.target.value)}
                placeholder="Indicaciones de entrega..."
                className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs resize-none"
              />

              <div className="border-t border-[#E5E0D8] pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#5C5750]">
                  <span>Envío ({buyerZone?.name})</span>
                  <span className="font-precision font-bold">{storeFee === 0 ? 'Gratis' : fmtMoney(storeFee)}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-sm">Total estimado</span>
                  <span className="font-display text-2xl font-extrabold text-[#1C5E3A] tabular">
                    {fmtMoney(storeSubtotal + storeFee)}
                  </span>
                </div>
              </div>

              <button
                onClick={submitStoreOrder}
                disabled={basketEntries.length === 0}
                className="w-full py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
              >
                <Truck className="w-4 h-4" /> Enviar pedido a {profile.businessName}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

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
  Scale,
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
  onNotify: (msg: string) => void;
}

const RIPENESS_OPTS: RipenessPref[] = ['Firme / Verde', 'Al punto hoy', 'Maduro para salsa'];

export const OrdersAndStoreView: React.FC<OrdersAndStoreViewProps> = ({
  mode,
  profile,
  onCreateComanda,
  onOpenComandaTicket,
  onNudgeActualWeight,
  onApproveOrder,
  onPlaceCustomerOrder,
  onNotify,
}) => {
  const isRetail = mode === 'verduleria';
  const [view, setView] = useState<'inbox' | 'store'>('inbox');
  const [routeFilter, setRouteFilter] = useState<string>('ALL');
  const [pickedChecks, setPickedChecks] = useState<Record<string, boolean>>({});

  const selectableClients = profile.clients.filter((c) => c.id !== 'c0' && c.id !== 'vc0');

  // Storefront preview state
  const [buyerId, setBuyerId] = useState(selectableClients[0]?.id || profile.clients[0].id);
  const [storeSearch, setStoreSearch] = useState('');
  const [storeNotes, setStoreNotes] = useState('');
  const [basket, setBasket] = useState<Record<string, { qty: number; ripeness: RipenessPref }>>({});

  // Sync defaults cleanly whenever business mode changes (fixes stale-state bug!)
  useEffect(() => {
    const first = profile.clients.find((c) => c.id !== 'c0' && c.id !== 'vc0') || profile.clients[0];
    setBuyerId(first.id);
    setRouteFilter('ALL');
    setBasket({});
    setPickedChecks({});
  }, [mode]);

  const pendingOrders = profile.orders.filter((o) => o.status === 'pending');
  const visibleOrders = profile.orders.filter((o) => routeFilter === 'ALL' || o.deliveryZoneId === routeFilter);

  // Consolidated Picking Sheet by Storage Zone (for diableros!)
  const zonePickTotals = useMemo(() => {
    const map = new Map<string, { name: string; totalKg: number; lines: number }>();
    pendingOrders.forEach((o) => {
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
  }, [pendingOrders, profile.products, profile.storageZones]);

  const computeTotals = (ord: IncomingOrder) => {
    const client = profile.clients.find((c) => c.id === ord.clientId) || profile.clients[0];
    let estTotal = ord.deliveryFee || 0;
    let actualTotal = ord.deliveryFee || 0;
    ord.items.forEach((it) => {
      const p = profile.products.find((pr) => pr.id === it.productId);
      if (!p) return;
      const up = it.lockedPrice !== undefined ? it.lockedPrice : getEffectivePrice(p, client);
      estTotal += it.estQty * up * (1 + p.iva);
      actualTotal += it.actualQty * up * (1 + p.iva);
    });
    return { estTotal, actualTotal, diff: actualTotal - estTotal, client };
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
    setView('inbox');
  };

  return (
    <div className="space-y-5">
      {/* UNMISTAKABLE TOP SWITCH: ORDERS INBOX vs LIVE CUSTOMER STOREFRONT PREVIEW */}
      <div className="card-elevated rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1 text-xs sm:text-sm">
          <button
            onClick={() => setView('inbox')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer flex items-center gap-2 ${
              view === 'inbox' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
            }`}
          >
            <ClipboardList className="w-4 h-4" /> Pedidos por Surtir ({pendingOrders.length})
          </button>
          <button
            onClick={() => setView('store')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer flex items-center gap-2 ${
              view === 'store' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
            }`}
          >
            <Store className="w-4 h-4" /> Vista Previa: Mi Tienda Online
          </button>
        </div>

        <button
          onClick={() => onNotify('Enlace de tu Tienda Verti copiado para compartir por WhatsApp a tus clientes.')}
          className="px-3.5 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copiar enlace de Mi Tienda
        </button>
      </div>

      {/* =====================================================================
          SUB-VIEW 1: PEDIDOS POR SURTIR (WHATSAPP IA + TIENDA + RUTAS)
          ===================================================================== */}
      {view === 'inbox' && (
        <div className="space-y-5">
          {/* HERO: INSTANT MESSAGE-TO-COMANDA STUDIO (3-SECOND WORKFLOW!) */}
          <QuickComandaStudio
            mode={mode}
            profile={profile}
            onCreateComanda={onCreateComanda}
            onOpenTicket={onOpenComandaTicket}
            onNotify={onNotify}
          />

          {/* Consolidated Zone Picking Strip + Route Filter */}
          <div className="card-elevated rounded-2xl p-4 space-y-3">
            {zonePickTotals.length > 0 && (
              <div className="rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#1C5E3A]">Consolidado de surtido pendiente por zona:</span>
                  {zonePickTotals.map((z) => (
                    <span key={z.name} className="px-2.5 py-1 rounded-lg bg-white border border-[#C4DFCE] font-precision font-bold text-[#181614]">
                      {z.name}: {z.totalKg} kg ({z.lines} líns)
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Filter by Delivery Route */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-bold text-[#5C5750]">Filtrar Comandas por Ruta:</span>
              <button
                onClick={() => setRouteFilter('ALL')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${routeFilter === 'ALL' ? 'bg-[#181614] text-white' : 'bg-[#EFECE5] text-[#5C5750]'}`}
              >
                Todas ({profile.orders.length})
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

          {/* Orders Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleOrders.map((ord) => {
              const { estTotal, actualTotal, diff, client } = computeTotals(ord);
              const creditBlocked =
                ord.status === 'pending' &&
                client.creditLimit > 0 &&
                (client.overdueDays >= 15 || client.balance + actualTotal > client.creditLimit);

              return (
                <div key={ord.id} className="card-elevated rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-precision text-xs font-bold px-2 py-0.5 rounded bg-[#EFECE5]">{ord.id}</span>
                          <span className="font-display text-base font-bold text-[#181614]">{ord.clientName}</span>
                        </div>
                        <div className="text-xs text-[#5C5750] mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[#1C5E3A] inline-flex items-center gap-1">
                            {ord.source === 'Audio WhatsApp' ? <Mic className="w-3.5 h-3.5" /> : ord.source === 'Foto Libreta IA' ? <Camera className="w-3.5 h-3.5" /> : ord.source === 'Tienda Verti' ? <Store className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                            {ord.source}
                          </span>
                          <span>· {ord.time} · {ord.deliveryWindow}</span>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          ord.status === 'approved'
                            ? 'bg-[#E7F3EC] text-[#1C5E3A]'
                            : ord.status === 'in_pos'
                            ? 'bg-[#EEF4FF] text-[#1D4ED8]'
                            : 'bg-[#FDF5E6] text-[#8A4B08]'
                        }`}
                      >
                        {ord.status === 'approved' ? 'Liberado' : ord.status === 'in_pos' ? 'En caja' : 'Por pesar'}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs italic text-[#434A45]">
                      {ord.rawNote}
                    </div>

                    {creditBlocked && (
                      <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#991B1B] font-bold flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Retenido por crédito ({fmtShort(client.balance)} / {fmtShort(client.creditLimit)}). Pásalo a Caja para cobro contado.</span>
                      </div>
                    )}

                    {/* Catch-weight actual adjustment lines */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-[#5C5750]">
                        <span className="font-bold">Ajuste automático por peso real</span>
                        <span className="font-precision font-bold">
                          Diferencia: {diff >= 0 ? '+' : ''}{fmtMoney(diff)}
                        </span>
                      </div>
                      {ord.items.map((it, idx) => {
                        const p = profile.products.find((pr) => pr.id === it.productId);
                        if (!p) return null;
                        const up = it.lockedPrice !== undefined ? it.lockedPrice : getEffectivePrice(p, client);
                        const step = p.unit === 'kg' ? (isRetail ? 0.05 : 0.5) : 1;
                        const checkKey = `${ord.id}-${idx}`;
                        const isPicked = !!pickedChecks[checkKey];
                        return (
                          <div
                            key={idx}
                            className={`rounded-xl border p-2.5 space-y-2 text-xs transition ${
                              isPicked ? 'bg-[#E7F3EC] border-[#C4DFCE]' : 'bg-[#F7F5F0] border-[#E5E0D8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setPickedChecks((prev) => ({ ...prev, [checkKey]: !prev[checkKey] }))}
                                  aria-label={`Marcar ${p.name} como surtido`}
                                  className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                                    isPicked ? 'bg-[#1C5E3A] border-[#1C5E3A] text-white' : 'bg-white border-[#C7C1B6]'
                                  }`}
                                >
                                  {isPicked && <Check className="w-3.5 h-3.5" />}
                                </button>
                                <img src={p.image} alt={p.name} className="w-9 h-9 rounded-lg object-cover border border-[#E5E0D8] shrink-0" />
                                <div className="min-w-0">
                                  <div className={`font-bold truncate ${isPicked ? 'line-through text-[#1C5E3A]' : ''}`}>{p.name}</div>
                                  <div className="text-[11px] text-[#5C5750] font-precision truncate">
                                    Pedido {it.estQty}{p.unit} {it.ripeness ? `· ${it.ripeness}` : ''}
                                  </div>
                                </div>
                              </div>
                              <span className="font-precision font-bold text-right shrink-0 whitespace-nowrap">
                                {fmtMoney(it.actualQty * up * (1 + p.iva))}
                              </span>
                            </div>

                            {ord.status === 'pending' && (
                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E5E0D8]/70">
                                <span className="text-[11px] text-[#5C5750]">Peso real báscula:</span>
                                <div className="inline-flex items-center gap-1 bg-white border border-[#E5E0D8] rounded-lg p-0.5 shrink-0">
                                  <button onClick={() => onNudgeActualWeight(ord.id, idx, -step)} className="w-7 h-7 rounded hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer">
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="font-precision font-bold min-w-[58px] text-center text-[#1C5E3A] whitespace-nowrap">{it.actualQty}{p.unit}</span>
                                  <button onClick={() => onNudgeActualWeight(ord.id, idx, step)} className="w-7 h-7 rounded hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer">
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[#E5E0D8] pt-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[#5C5750] font-precision">Estimado {fmtMoney(estTotal)}</div>
                      <div className="font-display text-xl font-extrabold text-[#1C5E3A] tabular">Real {fmtMoney(actualTotal)}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenComandaTicket(ord)}
                        className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1 cursor-pointer text-[#181614]"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#1C5E3A]" /> Ver Comanda
                      </button>
                      {ord.status === 'pending' ? (
                        <>
                          <button onClick={() => onApproveOrder(ord.id, true)} className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1 cursor-pointer">
                            <Scale className="w-3.5 h-3.5" /> Al Diablito
                          </button>
                          <button onClick={() => onApproveOrder(ord.id, false)} className="px-3.5 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1 cursor-pointer">
                            Confirmar <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-[#1C5E3A] flex items-center gap-1 px-2">
                          <CheckCircle2 className="w-4 h-4" /> Procesado
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-VIEW 2: VISTA PREVIA — MI TIENDA ONLINE (COMO LA VE EL CLIENTE)
          ===================================================================== */}
      {view === 'store' && (
        <div className="space-y-5">
          {/* Crystal-Clear Preview Banner so user NEVER confuses this with internal POS */}
          <div className="rounded-2xl bg-[#181614] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#6EE7B7]" />
              <span>
                <strong>Vista Previa de Cliente:</strong> Así ven tus restaurantes o vecinos tu tienda online. Los pedidos que envíes aquí caen directo a <strong>Pedidos por Surtir</strong>.
              </span>
            </div>
            <button onClick={() => setView('inbox')} className="px-3 py-1 rounded-lg bg-white text-[#181614] font-bold cursor-pointer">
              Volver a Pedidos
            </button>
          </div>

          {/* Editorial Storefront Hero */}
          <div className="relative rounded-3xl overflow-hidden border border-[#E5E0D8] min-h-[240px] flex items-center">
            <img src="./images/hero_storefront.jpg" alt="Cosecha fresca" className="absolute inset-0 w-full h-full object-cover object-left" />
            <div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(90deg, rgba(247,245,240,0.12) 0%, rgba(247,245,240,0.92) 48%, rgba(247,245,240,0.98) 100%)' }}
            />
            <div className="relative z-10 w-full p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-5 hidden lg:block" />
              <div className="lg:col-span-7 space-y-3">
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#181614] leading-tight">
                  {isRetail ? 'Fruta y verdura fresca del día, directo a tu casa.' : 'Cosecha de madrugada, lista para tu cocina.'}
                </h2>
                <p className="text-sm text-[#434A45]">
                  Precios actualizados hoy en {profile.businessName}. Elige el punto de madurez y tu pedido se ajusta al peso exacto de báscula.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button onClick={loadUsualOrder} className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <RotateCcw className="w-3.5 h-3.5" /> Repetir pedido habitual en 1 toque
                  </button>
                  <span className="px-3 py-2 rounded-xl bg-white border border-[#E5E0D8] text-xs font-semibold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#1C5E3A]" /> {buyerZone?.name || 'Entrega rápida'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Buyer Selector & Search */}
          <div className="card-elevated rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-bold text-[#5C5750]">Comprando como:</span>
              <select
                value={buyer.id}
                onChange={(e) => setBuyerId(e.target.value)}
                className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-bold"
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

          {/* Store Grid + Customer Basket */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {storeProducts.map((p) => {
                const effPrice = getEffectivePrice(p, buyer);
                const inCart = basket[p.id];
                const step = isRetail ? (p.unit === 'kg' ? 0.5 : 1) : p.unit === 'kg' ? p.boxKg : 1;
                const fresh = FRESH_META[p.status];
                return (
                  <div key={p.id} className={`bg-white rounded-2xl border overflow-hidden flex flex-col ${inCart ? 'border-[#1C5E3A] shadow-md' : 'border-[#E5E0D8]'}`}>
                    <div className="relative aspect-[4/3] bg-[#F6F4EF]">
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      <span className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${fresh.pillCls}`}>
                        {fresh.short}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="font-display text-base font-bold text-[#181614]">{p.name}</div>
                        <div className="text-xs text-[#5C5750]">{p.subtitle}</div>
                        <div className="mt-1.5 font-precision text-base font-bold text-[#1C5E3A]">
                          {fmtMoney(effPrice)} <span className="text-xs font-normal text-[#5C5750]">/{p.unit}</span>
                        </div>
                      </div>

                      {inCart && p.unit === 'kg' && (
                        <div className="flex flex-wrap gap-1">
                          {RIPENESS_OPTS.map((rip) => (
                            <button
                              key={rip}
                              onClick={() => setBasket((prev) => ({ ...prev, [p.id]: { ...prev[p.id], ripeness: rip } }))}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                inCart.ripeness === rip ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                              }`}
                            >
                              {rip}
                            </button>
                          ))}
                        </div>
                      )}

                      {!inCart ? (
                        <button onClick={() => updateBasket(p, step)} className="w-full py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
                          + Agregar {!isRetail && p.unit === 'kg' ? `1 caja (${p.boxKg}k)` : `${step} ${p.unit}`}
                        </button>
                      ) : (
                        <div className="flex items-center justify-between bg-[#E7F3EC] rounded-xl p-1">
                          <button onClick={() => updateBasket(p, -step)} className="w-8 h-8 rounded-lg bg-white flex items-center justify-center cursor-pointer">
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-precision text-xs font-bold text-[#1C5E3A]">{inCart.qty} {p.unit}</span>
                          <button onClick={() => updateBasket(p, step)} className="w-8 h-8 rounded-lg bg-[#1C5E3A] text-white flex items-center justify-center cursor-pointer">
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="xl:col-span-4 card-elevated rounded-2xl p-5 space-y-4 sticky top-20">
              <div className="flex justify-between items-center border-b border-[#E5E0D8] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold">Pedido del cliente</h3>
                  <div className="text-xs text-[#5C5750]">{buyer.name}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E7F3EC] text-[#1C5E3A] font-precision text-xs font-bold">
                  {basketEntries.length} arts.
                </span>
              </div>

              {basketEntries.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#5C5750]">
                  <ShoppingBag className="w-6 h-6 mx-auto mb-1 text-[#8F897F]" />
                  Agrega productos o usa “Repetir pedido habitual”.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {basketEntries.map((e) => (
                    <div key={e.product.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F7F5F0] text-xs">
                      <span className="font-semibold truncate">{e.qty}{e.product.unit} · {e.product.name}</span>
                      <span className="font-precision font-bold">{fmtMoney(e.qty * getEffectivePrice(e.product, buyer) * (1 + e.product.iva))}</span>
                    </div>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={storeNotes}
                onChange={(e) => setStoreNotes(e.target.value)}
                placeholder="Indicaciones de entrega..."
                className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs"
              />

              <div className="border-t border-[#E5E0D8] pt-3 space-y-2">
                {storeFee > 0 && (
                  <div className="flex justify-between text-xs text-[#5C5750]">
                    <span>Envío ({buyerZone?.name})</span>
                    <span className="font-precision">{fmtMoney(storeFee)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline">
                  <span className="text-sm font-bold">Total estimado</span>
                  <span className="font-display text-2xl font-extrabold text-[#1C5E3A] tabular">{fmtMoney(storeSubtotal + storeFee)}</span>
                </div>
                <button
                  onClick={submitStoreOrder}
                  disabled={basketEntries.length === 0}
                  className="w-full py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer disabled:opacity-45"
                >
                  Enviar pedido a {isRetail ? 'la verdulería' : 'la bodega'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Barcode,
  Check,
  CreditCard,
  Edit3,
  Lock,
  MapPin,
  Mic,
  Minus,
  Pause,
  Play,
  Plus,
  Printer,
  QrCode,
  Scale,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { BusinessMode, FreshStatus, Product, ProfileData } from '../types';
import { FRESH_META, TARA_DEPOSIT_MXN } from '../data/initialData';
import { computeVoicePickCode, fmtMoney, fmtShort, getEffectivePrice, getLotRemaining } from '../utils/format';
import { DiablitoCargo } from './DiablitoCargo';
import { VernierScale } from './VernierScale';

interface PosWorkspaceProps {
  mode: BusinessMode;
  profile: ProfileData;
  offline: boolean;
  scaleStable: boolean;
  onToggleStable: () => void;
  onSetGross: (val: number) => void;
  onSelectTara: (kg: number, label: string, crates: number) => void;
  onSelectClient: (clientId: string) => void;
  onOpenNewClient: () => void;
  onEditProduct: (product: Product) => void;
  onCycleFreshness: (productId: string, nextStatus: FreshStatus) => void;
  onAddLine: (payload: { product: Product; qty: number; tarasAdded: number; note: string }) => void;
  onUpdateCartItem: (uid: string, patch: { qty?: number; unitPrice?: number }) => void;
  onRemoveItem: (uid: string) => void;
  onClearCart: () => void;
  onAdjustTaras: (delta: number) => void;
  onHoldTicket: () => void;
  onResumeTicket: () => void;
  onSimulateVoiceOrBarcode: () => void;
  onRequestCreditPin: (callback: () => void, reason: string) => void;
  onCompleteSale: (
    paymentType: 'contado' | 'credito' | 'mixto',
    retailMethod: string,
    taraMode: 'loan' | 'deposit',
    returnedTarasAtCheckout: number,
    forcePinApproved?: boolean
  ) => {
    folio: number;
    total: number;
    iva: number;
    deposit: number;
    items: ProfileData['cart'];
    taras: number;
    returnedTaras: number;
    taraMode: 'loan' | 'deposit';
    paymentLabel: string;
    clientName: string;
  } | null;
}

export const PosWorkspace: React.FC<PosWorkspaceProps> = ({
  mode,
  profile,
  offline,
  scaleStable,
  onToggleStable,
  onSetGross,
  onSelectTara,
  onSelectClient,
  onOpenNewClient,
  onEditProduct,
  onCycleFreshness,
  onAddLine,
  onUpdateCartItem,
  onRemoveItem,
  onClearCart,
  onAdjustTaras,
  onHoldTicket,
  onResumeTicket,
  onSimulateVoiceOrBarcode,
  onRequestCreditPin,
  onCompleteSale,
}) => {
  const isRetail = mode === 'verduleria';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('Todos');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [retailMethod, setRetailMethod] = useState<'efectivo' | 'tarjeta' | 'spei' | 'vales'>('efectivo');
  const [cashGiven, setCashGiven] = useState<number>(200);
  const [taraMode, setTaraMode] = useState<'loan' | 'deposit'>('loan');
  const [returnedTaras, setReturnedTaras] = useState<number>(0);
  const [dispatchingAnim, setDispatchingAnim] = useState(false);

  // Contextual "Pesar / Elegir" Modal for a SPECIFIC product (eliminates hidden top slider confusion!)
  const [pickingProduct, setPickingProduct] = useState<Product | null>(null);
  const [pickTab, setPickTab] = useState<'units' | 'scale' | 'amount'>('units');
  const [customUnits, setCustomUnits] = useState<number>(1);
  const [customPesos, setCustomPesos] = useState<number>(20);
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [receipt, setReceipt] = useState<ReturnType<PosWorkspaceProps['onCompleteSale']>>(null);

  const client = useMemo(
    () => profile.clients.find((c) => c.id === profile.selectedClientId) || profile.clients[0],
    [profile.clients, profile.selectedClientId]
  );

  const effectiveTaraMode: 'loan' | 'deposit' =
    !isRetail && (client.id === 'c0' || (client.crateLimit > 0 && client.tarasOut + profile.cartTaras > client.crateLimit))
      ? 'deposit'
      : taraMode;

  const categories = isRetail
    ? ['Todos', 'Frutas', 'Verduras', 'Chiles y Hierbas', 'Preparados y Rescate']
    : ['Todos', 'Frutas', 'Verduras', 'Chiles y Hierbas'];

  const filteredProducts = useMemo(() => {
    return profile.products.filter((p) => {
      if (category !== 'Todos' && p.category !== category) return false;
      if (zoneFilter !== 'ALL' && p.storageZoneId !== zoneFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q);
      }
      return true;
    });
  }, [profile.products, category, zoneFilter, search]);

  const totals = useMemo(() => {
    const subtotal = profile.cart.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    const iva = profile.cart.reduce((s, i) => s + i.qty * i.unitPrice * i.iva, 0);
    const deposit = !isRetail && effectiveTaraMode === 'deposit' ? profile.cartTaras * TARA_DEPOSIT_MXN : 0;
    return { subtotal, iva, deposit, total: subtotal + iva + deposit };
  }, [profile.cart, profile.cartTaras, isRetail, effectiveTaraMode]);

  // Diablero pickup zones summary from active cart
  const cartZonesSummary = useMemo(() => {
    const map = new Map<string, { id: string; name: string; kg: number }>();
    profile.cart.forEach((it) => {
      const z = profile.storageZones.find((sz) => sz.id === it.storageZoneId);
      if (!z) return;
      const cur = map.get(z.id) || { id: z.id, name: z.name, kg: 0 };
      cur.kg = Number((cur.kg + (it.unit === 'kg' ? it.qty : it.qty * 1.2)).toFixed(1));
      map.set(z.id, cur);
    });
    return Array.from(map.values());
  }, [profile.cart, profile.storageZones]);

  const projectedBalance = client.balance + totals.total;
  const creditBlocked = client.creditLimit > 0 && (client.overdueDays >= 15 || projectedBalance > client.creditLimit);
  const changeDue = cashGiven - totals.total;

  // 1-TAP INTUITIVE QUICK ADD ON CARD (crystal-clear unit label!)
  const handleQuickTapCard = (p: Product) => {
    if (isRetail) {
      const qty = p.unit === 'kg' ? 0.5 : 1;
      onAddLine({
        product: p,
        qty,
        tarasAdded: 0,
        note: p.unit === 'kg' ? '½ kilo rápido' : `1 ${p.unit}`,
      });
    } else {
      const qty = p.unit === 'kg' ? p.boxKg : 1;
      const taras = p.unit === 'kg' ? 1 : 0;
      onAddLine({
        product: p,
        qty,
        tarasAdded: taras,
        note: p.unit === 'kg' ? `1 caja estándar (${p.boxKg} kg)` : `1 ${p.unit}`,
      });
    }
  };

  const openPickModal = (p: Product, defaultTab: 'units' | 'scale' | 'amount' = 'units') => {
    setPickingProduct(p);
    setPickTab(defaultTab);
    setCustomUnits(1);
    setCustomPesos(20);
  };

  const confirmPickFromModal = () => {
    if (!pickingProduct) return;
    const effPrice = getEffectivePrice(pickingProduct, client);

    if (pickTab === 'scale') {
      const net = Math.max(0, profile.grossWeight - profile.taraWeight);
      if (net <= 0) return;
      const dec = isRetail ? 3 : 2;
      onAddLine({
        product: pickingProduct,
        qty: Number(net.toFixed(dec)),
        tarasAdded: !isRetail ? profile.taraCratesPerWeigh : 0,
        note: `Báscula: ${profile.grossWeight.toFixed(dec)}kg - ${profile.taraWeight.toFixed(dec)}kg tara`,
      });
    } else if (pickTab === 'amount') {
      const qty = Number((customPesos / effPrice).toFixed(4));
      onAddLine({
        product: pickingProduct,
        qty,
        tarasAdded: 0,
        note: `Importe exacto ${fmtShort(customPesos)} (~${Math.round(qty * 1000)}g)`,
      });
    } else {
      const qty = !isRetail && pickingProduct.unit === 'kg' ? Number((customUnits * pickingProduct.boxKg).toFixed(2)) : customUnits;
      onAddLine({
        product: pickingProduct,
        qty,
        tarasAdded: !isRetail && pickingProduct.unit === 'kg' ? Math.ceil(customUnits) : 0,
        note:
          !isRetail && pickingProduct.unit === 'kg'
            ? `${customUnits} caja(s) · ${qty} kg`
            : `${qty} ${pickingProduct.unit}`,
      });
    }
    setPickingProduct(null);
  };

  const finalizeSale = (paymentType: 'contado' | 'credito' | 'mixto', forcePinApproved = false) => {
    if (paymentType === 'credito' && creditBlocked && !forcePinApproved) {
      onRequestCreditPin(
        () => finalizeSale('credito', true),
        `${client.name} excede límite o tiene ${client.overdueDays} días de atraso. Autoriza crédito con tu PIN.`
      );
      return;
    }
    const res = onCompleteSale(paymentType, retailMethod, effectiveTaraMode, returnedTaras, forcePinApproved);
    if (res) {
      setDispatchingAnim(true);
      setTimeout(() => {
        setDispatchingAnim(false);
        setReturnedTaras(0);
        setReceipt(res);
      }, 360);
    }
  };

  const nextFreshMap: Record<FreshStatus, FreshStatus> = {
    prime: 'punto',
    punto: 'maduro',
    maduro: 'rescate',
    rescate: 'prime',
  };

  const labelProduct =
    profile.cart.length > 0
      ? profile.products.find((p) => p.id === profile.cart[profile.cart.length - 1].productId) || profile.products[0]
      : profile.products[0];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* LEFT 8 COLS: CLEAR SELF-EXPLANATORY CATALOG */}
      <div className="xl:col-span-8 space-y-5 min-w-0">
        {/* SELF-EXPLANATORY GUIDANCE STRIP (3-Second Intuitiveness) */}
        <div className="card-elevated rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-bold text-[#181614]">
              {isRetail ? '¿Qué lleva el cliente?' : 'Arma el cargamento del diablito'}
            </h2>
            <p className="text-xs text-[#5C5750]">
              {isRetail
                ? 'Toca “+ ½ kg” para agregar al instante, o “Pesar / $” para usar la báscula o vender por $10, $20 o $50.'
                : 'Toca “+ 1 Caja” para subirla directo al diablito, o “Pesar / Más” para usar la báscula con tara.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowLabelModal(true)}
              className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Barcode className="w-3.5 h-3.5" /> {isRetail ? 'Etiqueta EAN-13' : 'Etiqueta Lote'}
            </button>
            <button
              onClick={onSimulateVoiceOrBarcode}
              className="px-3.5 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isRetail ? <Barcode className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {isRetail ? 'Escanear etiqueta' : 'Dictar en pasillo'}
            </button>
          </div>
        </div>

        {/* CATEGORY + STORAGE ZONE + SEARCH FILTERS */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    category === cat
                      ? 'bg-[#181614] text-white'
                      : 'bg-white border border-[#E5E0D8] text-[#5C5750] hover:text-[#181614]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#5C5750] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar fruta, verdura o clave..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E5E0D8] text-xs font-medium text-[#181614] focus:outline-none focus:border-[#1C5E3A]"
              />
            </div>
          </div>

          {/* Zone filter chips (so cashiers/diableros filter by Cámara Fría / Exhibidor / Oferta!) */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#5C5750] font-semibold flex items-center gap-1 mr-1">
              <MapPin className="w-3.5 h-3.5" /> Zona:
            </span>
            <button
              onClick={() => setZoneFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                zoneFilter === 'ALL' ? 'bg-[#E7F3EC] text-[#1C5E3A] border border-[#C4DFCE]' : 'bg-[#EFECE5] text-[#5C5750]'
              }`}
            >
              Todas
            </button>
            {profile.storageZones.map((z) => (
              <button
                key={z.id}
                onClick={() => setZoneFilter(z.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  zoneFilter === z.id ? 'bg-[#E7F3EC] text-[#1C5E3A] border border-[#C4DFCE]' : 'bg-[#EFECE5] text-[#5C5750]'
                }`}
              >
                {z.name} ({z.tempC}°C)
              </button>
            ))}
          </div>
        </div>

        {/* STUDIO PHOTOGRAPHY PRODUCT GRID WITH CLEAR 1-TAP & SCALE BUTTONS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map((p) => {
            const effPrice = getEffectivePrice(p, client);
            const fresh = FRESH_META[p.status];
            const zone = profile.storageZones.find((z) => z.id === p.storageZoneId);
            const lot = profile.lots.find((l) => l.id === p.lotId);
            const stockRem = lot ? getLotRemaining(lot) : p.stockCount ?? null;

            return (
              <div key={p.id} className="card-interactive rounded-2xl overflow-hidden flex flex-col">
                {/* Studio Photo + Clickable Freshness + Inline Quick Edit */}
                <div className="relative aspect-[16/10] bg-[#F6F4EF] overflow-hidden">
                  <img src={p.image} alt={p.name} className="w-full h-full object-cover" />

                  <button
                    onClick={() => onCycleFreshness(p.id, nextFreshMap[p.status])}
                    title="Toca para cambiar el estado de frescura"
                    className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs ${fresh.pillCls}`}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ background: fresh.dotColor }} />
                    {fresh.short}
                  </button>

                  <button
                    onClick={() => onEditProduct(p)}
                    title="Editar precio, zona o producto"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 hover:bg-white border border-[#E5E0D8] text-[#181614] flex items-center justify-center cursor-pointer shadow-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Details + Unambiguous Action Buttons */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-[#181614] leading-snug">{p.name}</h3>
                      <div className="text-right shrink-0">
                        <div className="font-precision text-base font-bold text-[#1C5E3A]">{fmtMoney(effPrice)}</div>
                        <div className="text-[11px] text-[#5C5750]">por {p.unit}</div>
                      </div>
                    </div>
                    <div className="text-xs text-[#5C5750] mt-1 flex flex-wrap items-center gap-1.5">
                      <span>{zone?.name || 'Bodega'}</span>
                      {stockRem !== null && (
                        <>
                          <span>·</span>
                          <span className="font-precision font-semibold text-[#181614]">
                            Disp: {stockRem} {lot?.unitLabel || p.unit}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* TWO CRYSTAL-CLEAR BUTTONS: 1-TAP LOAD vs WEIGH / CHOOSE */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      onClick={() => handleQuickTapCard(p)}
                      className="py-2.5 px-2 rounded-xl keycap-primary text-[11.5px] font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      {isRetail
                        ? p.unit === 'kg'
                          ? '½ kg'
                          : `1 ${p.unit}`
                        : p.unit === 'kg'
                        ? `1 Caja · ${p.boxKg}k`
                        : `1 ${p.unit}`}
                    </button>
                    <button
                      onClick={() => openPickModal(p, isRetail && p.unit === 'kg' ? 'scale' : 'units')}
                      className="py-2.5 px-2 rounded-xl keycap text-[11.5px] font-bold text-[#181614] cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Scale className="w-3.5 h-3.5 text-[#B03A1A] shrink-0" />
                      {isRetail ? 'Pesar / $' : 'Pesar / Más'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT 4 COLS: LIVE ANIMATED DIABLITO + TICKET PANEL */}
      <div className="xl:col-span-4 card-elevated rounded-2xl p-5 space-y-4 sticky top-20">
        {/* LIVE ANIMATED DIABLITO DE CARGA */}
        <DiablitoCargo
          mode={mode}
          items={profile.cart}
          tarasCount={profile.cartTaras}
          dispatching={dispatchingAnim}
        />

        {/* Pickup Zone Route Strip when items exist */}
        {cartZonesSummary.length > 0 && (
          <div className="rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] px-3 py-2 text-[11px] text-[#1C5E3A] flex flex-wrap items-center gap-1.5">
            <span className="font-bold">Surtir de:</span>
            {cartZonesSummary.map((z) => (
              <button
                key={z.id}
                onClick={() => setZoneFilter(z.id)}
                className="px-2 py-0.5 rounded-md bg-white border border-[#C4DFCE] font-semibold cursor-pointer"
              >
                {z.name} ({z.kg} kg)
              </button>
            ))}
          </div>
        )}

        {/* Ticket Header */}
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
          <div>
            <div className="font-display text-base font-bold text-[#181614]">
              {isRetail ? 'Ticket' : 'Nota de Venta'}{' '}
              <span className="font-precision text-[#5C5750]">#{profile.folioCounter}</span>
            </div>
            <div className="text-[11px] text-[#5C5750]">
              {profile.cart.length} {profile.cart.length === 1 ? 'producto' : 'productos'} en el cargamento
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isRetail && (
              <button
                onClick={onHoldTicket}
                className="px-2.5 py-1 rounded-lg keycap text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Pause className="w-3 h-3" /> Pausar
              </button>
            )}
            {profile.cart.length > 0 && (
              <button onClick={onClearCart} className="text-xs font-bold text-[#B42318] hover:underline cursor-pointer">
                Vaciar
              </button>
            )}
          </div>
        </div>

        {/* Held ticket banner */}
        {isRetail && profile.heldCart && profile.heldCart.length > 0 && (
          <div className="rounded-xl bg-[#FDF5E6] border border-[#F2D59B] px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#8A4B08]">Ticket pausado ({profile.heldCart.length})</span>
            <button onClick={onResumeTicket} className="px-2.5 py-1 rounded-lg bg-white border border-[#E5C17B] font-bold text-[#8A4B08] flex items-center gap-1 cursor-pointer">
              <Play className="w-3 h-3" /> Retomar
            </button>
          </div>
        )}

        {/* Client Selector + Instant "+ Nuevo" button */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#5C5750]">Cliente</label>
            <button
              onClick={onOpenNewClient}
              className="text-xs font-bold text-[#1C5E3A] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Nuevo cliente
            </button>
          </div>
          <select
            value={profile.selectedClientId}
            onChange={(e) => onSelectClient(e.target.value)}
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs font-bold text-[#181614] cursor-pointer"
          >
            {profile.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.segment}
              </option>
            ))}
          </select>

          {client.creditLimit > 0 && (
            <div
              className={`rounded-xl px-3 py-2 text-xs border ${
                creditBlocked ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]' : 'bg-[#E7F3EC] border-[#C4DFCE] text-[#1C5E3A]'
              }`}
            >
              <div className="flex justify-between font-bold">
                <span>{creditBlocked ? `Retenido (${client.overdueDays}d atraso)` : `Crédito OK`}</span>
                <span className="font-precision">
                  {fmtShort(client.balance)} / {fmtShort(client.creditLimit)}
                </span>
              </div>
              {!isRetail && (
                <div className="flex justify-between text-[11px] mt-0.5">
                  <span>Taras con cliente: {client.tarasOut} / tope {client.crateLimit}</span>
                  <span className="font-precision">Valor: {fmtShort(client.tarasOut * TARA_DEPOSIT_MXN)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* INLINE EDITABLE CART LINES (quantity + negotiated price!) */}
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {profile.cart.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D5CFC4] bg-[#F7F5F0] py-6 px-3 text-center text-xs text-[#5C5750]">
              <ShoppingBag className="w-5 h-5 mx-auto mb-1 text-[#8F897F]" />
              Toca un producto a la izquierda para cargarlo al diablito.
            </div>
          ) : (
            profile.cart.map((item) => (
              <div key={item.uid} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-2.5 flex items-center gap-2.5">
                <img src={item.image} alt={item.name} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E5E0D8]" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-bold text-[#181614] truncate">{item.name}</div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <div className="inline-flex items-center bg-white border border-[#E5E0D8] rounded-md">
                      <button
                        onClick={() =>
                          onUpdateCartItem(item.uid, {
                            qty: Math.max(0.25, Number((item.qty - (isRetail ? 0.25 : 1)).toFixed(2))),
                          })
                        }
                        className="px-1.5 py-0.5 hover:bg-[#EFECE5] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-1.5 font-precision font-bold">{Number(item.qty.toFixed(2))} {item.unit}</span>
                      <button
                        onClick={() =>
                          onUpdateCartItem(item.uid, {
                            qty: Number((item.qty + (isRetail ? 0.25 : 1)).toFixed(2)),
                          })
                        }
                        className="px-1.5 py-0.5 hover:bg-[#EFECE5] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    <span className="text-[#5C5750]">×</span>
                    <input
                      type="number"
                      step="0.5"
                      value={item.unitPrice}
                      onChange={(e) => onUpdateCartItem(item.uid, { unitPrice: Math.max(1, parseFloat(e.target.value) || 1) })}
                      title="Precio negociado en mostrador"
                      className="w-16 px-1.5 py-0.5 rounded-md bg-white border border-[#E5E0D8] font-precision font-bold text-[#1C5E3A]"
                    />
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <div className="text-xs font-precision font-bold text-[#181614]">
                    {fmtMoney(item.qty * item.unitPrice * (1 + item.iva))}
                  </div>
                  <button onClick={() => onRemoveItem(item.uid)} className="text-[#8F897F] hover:text-[#B42318] cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5 ml-auto" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* BODEGA: TARAS OUT + RETURN EMPTY TARAS RIGHT AT CHECKOUT! */}
        {!isRetail && (
          <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#181614]">Taras que salen</span>
              <div className="flex items-center gap-1.5">
                <button onClick={() => onAdjustTaras(-1)} className="w-7 h-7 rounded-lg keycap flex items-center justify-center cursor-pointer">
                  <Minus className="w-3 h-3" />
                </button>
                <span className="font-precision font-bold w-6 text-center">{profile.cartTaras}</span>
                <button onClick={() => onAdjustTaras(1)} className="w-7 h-7 rounded-lg keycap flex items-center justify-center cursor-pointer">
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {client.tarasOut > 0 && (
              <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E0D8]">
                <span className="font-semibold text-[#1C5E3A]">¿Trajo taras vacías hoy?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setReturnedTaras((r) => Math.max(0, r - 1))}
                    className="w-7 h-7 rounded-lg keycap flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-precision font-bold w-6 text-center text-[#1C5E3A]">{returnedTaras}</span>
                  <button
                    onClick={() => setReturnedTaras((r) => Math.min(client.tarasOut, r + 1))}
                    className="w-7 h-7 rounded-lg keycap flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5E0D8]">
              <span className="text-[#5C5750]">Envase ($180):</span>
              <select
                value={effectiveTaraMode}
                onChange={(e) => setTaraMode(e.target.value as 'loan' | 'deposit')}
                className="rounded-lg bg-white border border-[#E5E0D8] px-2 py-1 text-xs font-semibold cursor-pointer"
              >
                <option value="loan" disabled={client.id === 'c0'}>Préstamo a cuenta</option>
                <option value="deposit">Cobrar depósito</option>
              </select>
            </div>
          </div>
        )}

        {/* VERDULERÍA: FAST PAYMENT + $1000 & FREE BILL INPUT */}
        {isRetail && (
          <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3 space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'efectivo', label: 'Efectivo' },
                { id: 'tarjeta', label: 'Tarjeta / Clip' },
                { id: 'spei', label: 'Transferencia' },
                { id: 'vales', label: 'Vales' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setRetailMethod(m.id as typeof retailMethod)}
                  className={`py-1.5 rounded-lg font-bold cursor-pointer ${
                    retailMethod === m.id ? 'bg-[#1C5E3A] text-white' : 'bg-white border border-[#E5E0D8] text-[#181614]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {retailMethod === 'efectivo' && (
              <div className="space-y-2 pt-1.5 border-t border-[#E5E0D8]">
                <div className="flex flex-wrap items-center gap-1">
                  {[50, 100, 200, 500, 1000].map((bill) => (
                    <button
                      key={bill}
                      onClick={() => setCashGiven(bill)}
                      className={`px-2 py-1 rounded-lg font-precision font-bold cursor-pointer ${
                        cashGiven === bill ? 'bg-[#181614] text-white' : 'bg-white border border-[#E5E0D8]'
                      }`}
                    >
                      ${bill}
                    </button>
                  ))}
                  <input
                    type="number"
                    value={cashGiven}
                    onChange={(e) => setCashGiven(parseFloat(e.target.value) || 0)}
                    aria-label="Monto recibido"
                    className="w-16 px-2 py-1 rounded-lg bg-white border border-[#E5E0D8] font-precision font-bold text-right"
                  />
                </div>
                <div
                  className={`rounded-lg px-3 py-1.5 flex justify-between items-center font-bold ${
                    totals.total === 0
                      ? 'bg-white text-[#5C5750]'
                      : changeDue < 0
                      ? 'bg-[#FDF5E6] text-[#8A4B08]'
                      : 'bg-[#E7F3EC] text-[#1C5E3A]'
                  }`}
                >
                  <span>Cambio</span>
                  <span className="font-precision text-base">
                    {totals.total === 0 ? '$0.00' : changeDue < 0 ? `Faltan ${fmtMoney(Math.abs(changeDue))}` : fmtMoney(changeDue)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOTAL & CHECKOUT */}
        <div className="border-t border-[#E5E0D8] pt-3 space-y-2">
          {totals.iva > 0 && (
            <div className="flex justify-between text-xs text-[#5C5750]">
              <span>IVA 16% (preparados)</span>
              <span className="font-precision">{fmtMoney(totals.iva)}</span>
            </div>
          )}
          {totals.deposit > 0 && (
            <div className="flex justify-between text-xs font-bold text-[#8A4B08]">
              <span>Depósito taras ({profile.cartTaras})</span>
              <span className="font-precision">{fmtMoney(totals.deposit)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline">
            <span className="text-sm font-bold text-[#181614]">Total a cobrar</span>
            <span className="font-display text-3xl font-extrabold text-[#1C5E3A] tabular">{fmtMoney(totals.total)}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => finalizeSale('contado')}
              className="py-3 px-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <CreditCard className="w-4 h-4" /> Cobrar
            </button>
            <button
              onClick={() => finalizeSale('credito')}
              disabled={client.creditLimit <= 0}
              className="py-3 px-3 rounded-xl keycap text-sm font-bold text-[#181614] cursor-pointer disabled:opacity-45 flex items-center justify-center gap-1.5"
            >
              {creditBlocked && <Lock className="w-3.5 h-3.5 text-[#B42318]" />}
              {creditBlocked ? 'Autorizar PIN' : isRetail ? 'A Cuenta' : 'A Crédito'}
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          INTUITIVE CONTEXTUAL DISPATCH MODAL ("Pesar / Elegir" FOR ONE FRUIT!)
          ===================================================================== */}
      {pickingProduct && (
        <div
          onClick={(e) => e.target === e.currentTarget && setPickingProduct(null)}
          className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 shadow-2xl border border-[#E5E0D8]">
            {/* Header with photo */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={pickingProduct.image}
                  alt={pickingProduct.name}
                  className="w-14 h-14 rounded-2xl object-cover border border-[#E5E0D8]"
                />
                <div>
                  <h3 className="font-display text-xl font-bold text-[#181614] leading-tight">{pickingProduct.name}</h3>
                  <div className="text-xs text-[#5C5750] font-precision mt-0.5">
                    {fmtMoney(getEffectivePrice(pickingProduct, client))} / {pickingProduct.unit}
                    {!isRetail && pickingProduct.unit === 'kg' ? ` · 1 caja ≈ ${pickingProduct.boxKg} kg` : ''}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setPickingProduct(null)}
                aria-label="Cerrar ventana"
                className="w-9 h-9 rounded-xl keycap flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Crystal-Clear Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EFECE5] text-xs">
              <button
                onClick={() => setPickTab('units')}
                className={`py-2 rounded-lg font-bold cursor-pointer ${
                  pickTab === 'units' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
                }`}
              >
                {!isRetail && pickingProduct.unit === 'kg' ? 'Por Cajas' : 'Por Cantidad'}
              </button>
              <button
                onClick={() => setPickTab('scale')}
                disabled={pickingProduct.unit !== 'kg'}
                className={`py-2 rounded-lg font-bold cursor-pointer disabled:opacity-40 ${
                  pickTab === 'scale' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
                }`}
              >
                Pesar en Báscula
              </button>
              <button
                onClick={() => setPickTab('amount')}
                disabled={pickingProduct.unit !== 'kg'}
                className={`py-2 rounded-lg font-bold cursor-pointer disabled:opacity-40 ${
                  pickTab === 'amount' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
                }`}
              >
                Por Pesos ($)
              </button>
            </div>

            {/* TAB A: BY BOXES / QUANTITY */}
            {pickTab === 'units' && (
              <div className="space-y-4">
                <div className="grid grid-cols-5 gap-2">
                  {(isRetail && pickingProduct.unit === 'kg' ? [0.25, 0.5, 1, 2, 5] : [1, 2, 3, 5, 10]).map((n) => (
                    <button
                      key={n}
                      onClick={() => setCustomUnits(n)}
                      className={`py-3 rounded-xl font-precision text-sm font-bold cursor-pointer ${
                        customUnits === n ? 'keycap-primary' : 'keycap text-[#181614]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-[#F7F5F0] border border-[#E5E0D8] p-4">
                  <button
                    onClick={() => setCustomUnits((v) => Math.max(0.25, Number((v - (isRetail ? 0.25 : 1)).toFixed(2))))}
                    className="w-11 h-11 rounded-xl keycap flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <div className="text-center">
                    <div className="font-display text-2xl font-extrabold text-[#181614] tabular">
                      {customUnits} {!isRetail && pickingProduct.unit === 'kg' ? (customUnits === 1 ? 'caja' : 'cajas') : pickingProduct.unit}
                    </div>
                    {!isRetail && pickingProduct.unit === 'kg' && (
                      <div className="text-xs font-precision text-[#5C5750]">= {(customUnits * pickingProduct.boxKg).toFixed(1)} kg</div>
                    )}
                  </div>
                  <button
                    onClick={() => setCustomUnits((v) => Number((v + (isRetail ? 0.25 : 1)).toFixed(2)))}
                    className="w-11 h-11 rounded-xl keycap flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            {/* TAB B: VERNIER SCALE (NO RAW RANGE SLIDER!) */}
            {pickTab === 'scale' && (
              <VernierScale
                mode={mode}
                config={profile.scaleConfig}
                grossWeight={profile.grossWeight}
                taraWeight={profile.taraWeight}
                taraLabel={profile.taraLabel}
                stable={scaleStable}
                onSetGross={onSetGross}
                onSelectTara={onSelectTara}
                onToggleStable={onToggleStable}
              />
            )}

            {/* TAB C: BY PESOS ($10, $15, $20, $30, $50, $100) */}
            {pickTab === 'amount' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {[10, 15, 20, 30, 50, 100].map((amt) => (
                    <button
                      key={amt}
                      onClick={() => setCustomPesos(amt)}
                      className={`py-3 rounded-xl font-precision text-base font-bold cursor-pointer ${
                        customPesos === amt ? 'keycap-primary' : 'keycap text-[#181614]'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
                <div className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#1C5E3A]">Peso exacto a despachar</div>
                    <div className="font-precision text-2xl font-bold text-[#1C5E3A]">
                      ~{Math.round((customPesos / getEffectivePrice(pickingProduct, client)) * 1000)} gramos
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#28593E]">Importe fijo</div>
                    <div className="font-display text-2xl font-extrabold text-[#181614]">{fmtMoney(customPesos)}</div>
                  </div>
                </div>
              </div>
            )}

            {/* CONFIRM CTA */}
            <button
              onClick={confirmPickFromModal}
              className="w-full py-3.5 rounded-2xl keycap-primary text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              {pickTab === 'scale'
                ? `Subir ${Math.max(0, profile.grossWeight - profile.taraWeight).toFixed(isRetail ? 3 : 2)} kg al diablito`
                : pickTab === 'amount'
                ? `Agregar ${fmtMoney(customPesos)} al ticket`
                : `Subir al diablito · ${fmtMoney(
                    (!isRetail && pickingProduct.unit === 'kg' ? customUnits * pickingProduct.boxKg : customUnits) *
                      getEffectivePrice(pickingProduct, client)
                  )}`}
            </button>
          </div>
        </div>
      )}

      {/* THERMAL LABEL MODAL */}
      {showLabelModal && (
        <div
          onClick={(e) => e.target === e.currentTarget && setShowLabelModal(false)}
          className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#181614]">
                {isRetail ? 'Etiqueta Pesable EAN-13' : 'Etiqueta Térmica GS1-128'}
              </h3>
              <button onClick={() => setShowLabelModal(false)} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl border-2 border-dashed border-[#D5CFC4] bg-[#F7F5F0] p-4 space-y-3">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <div className="text-sm font-bold">{labelProduct.name}</div>
                  <div className="text-xs text-[#5C5750]">{labelProduct.subtitle}</div>
                  <div className="text-xs font-precision font-bold text-[#1C5E3A] mt-1">
                    Lote {labelProduct.lotId} · Neto {Math.max(0, profile.grossWeight - profile.taraWeight).toFixed(2)} kg
                  </div>
                </div>
                {!isRetail && (
                  <div className="bg-[#181614] text-white px-3 py-1 rounded-lg text-center">
                    <div className="text-[10px] uppercase opacity-75">Verificador</div>
                    <div className="text-lg font-precision font-bold">
                      {computeVoicePickCode(labelProduct.gtin, labelProduct.lotId, '261214')}
                    </div>
                  </div>
                )}
              </div>
              <svg viewBox="0 0 220 40" className="w-full h-10 text-[#181614]" preserveAspectRatio="none">
                {Array.from({ length: 48 }).map((_, i) =>
                  i % 2 === 0 ? <rect key={i} x={i * 4.5 + 2} y={0} width={i % 3 === 0 ? 3 : 1.7} height={40} fill="currentColor" /> : null
                )}
              </svg>
            </div>
            <button onClick={() => setShowLabelModal(false)} className="w-full py-2.5 rounded-xl keycap-primary text-sm font-bold flex items-center justify-center gap-2 cursor-pointer">
              <Printer className="w-4 h-4" /> Imprimir etiqueta
            </button>
          </div>
        </div>
      )}

      {/* CHECKOUT RECEIPT + VALE DE CARGA PARA DIABLERO + CFDI 4.0 */}
      {receipt && (
        <div
          onClick={(e) => e.target === e.currentTarget && setReceipt(null)}
          className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E7F3EC] text-[#1C5E3A] flex items-center justify-center">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#181614]">Nota #{receipt.folio} lista</h3>
                  <p className="text-xs text-[#5C5750]">
                    {receipt.clientName} · {receipt.paymentLabel}
                  </p>
                </div>
              </div>
              <button onClick={() => setReceipt(null)} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] divide-y divide-[#E5E0D8] text-xs">
              {receipt.items.map((i) => (
                <div key={i.uid} className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="font-semibold">
                    {Number(i.qty.toFixed(2))} {i.unit} · {i.name}
                  </span>
                  <span className="font-precision font-bold">{fmtMoney(i.qty * i.unitPrice * (1 + i.iva))}</span>
                </div>
              ))}
              {receipt.returnedTaras > 0 && (
                <div className="px-3.5 py-2 flex justify-between text-[#1C5E3A] font-bold">
                  <span>Taras devueltas en caja</span>
                  <span>-{receipt.returnedTaras} cajas</span>
                </div>
              )}
              <div className="px-3.5 py-3 flex justify-between text-sm font-bold text-[#1C5E3A]">
                <span>Total</span>
                <span className="font-precision text-base">{fmtMoney(receipt.total)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] p-3.5 flex items-center gap-3 text-xs text-[#1C5E3A]">
              <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shrink-0">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <div className="font-bold">Vale de Diablero + QR Autofactura CFDI 4.0</div>
                <div className="opacity-85 mt-0.5">
                  {offline ? 'Impreso localmente sin internet.' : 'Ticket térmico + pase de salida por zona emitidos.'}
                </div>
              </div>
            </div>

            <button onClick={() => setReceipt(null)} className="w-full py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer">
              Siguiente cliente
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

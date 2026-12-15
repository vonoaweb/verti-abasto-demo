import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  MapPin,
  MessageSquare,
  PackagePlus,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Truck,
  UserPlus,
  Users,
  Warehouse,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  BusinessMode,
  Client,
  DeliveryZone,
  FreshStatus,
  IncomingOrder,
  Lot,
  MainSection,
  OrderLine,
  Product,
  ProfileData,
  StorageZone,
} from './types';
import { FRESH_META, INITIAL_PROFILES, TARA_DEPOSIT_MXN } from './data/initialData';
import { fmtMoney, fmtShort, getEffectivePrice, getLotRemaining } from './utils/format';
import { PosWorkspace } from './components/PosWorkspace';
import { CatalogPricesView } from './components/CatalogPricesView';
import { ClientsZonesView } from './components/ClientsZonesView';
import { OrdersAndStoreView } from './components/OrdersAndStoreView';
import { CargoFinanceView } from './components/CargoFinanceView';
import { ComandaTicketModal, QuickComandaModal } from './components/QuickComandaStudio';
import {
  ClientFormDrawer,
  FreshnessDrawer,
  PinAuthModal,
  ProductFormDrawer,
  QuickPriceDrawer,
  ReceiveCargoDrawer,
  ShrinkReasonModal,
  ZonesDrawer,
} from './components/SlideOverDrawers';

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function App() {
  const [mode, setMode] = useState<BusinessMode>('bodega');
  const [section, setSection] = useState<MainSection>('pos');
  const [profiles, setProfiles] = useState<Record<BusinessMode, ProfileData>>(() =>
    structuredClone(INITIAL_PROFILES)
  );
  const [offline, setOffline] = useState(false);
  const [scaleStable, setScaleStable] = useState(true);
  const [privacyMode, setPrivacyMode] = useState(false);

  // Slide-over drawers & modals
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [priceDrawerOpen, setPriceDrawerOpen] = useState(false);
  const [freshnessDrawerOpen, setFreshnessDrawerOpen] = useState(false);
  const [clientDrawerOpen, setClientDrawerOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [cargoDrawerOpen, setCargoDrawerOpen] = useState(false);
  const [zonesDrawerOpen, setZonesDrawerOpen] = useState(false);
  const [comandaDrawerOpen, setComandaDrawerOpen] = useState(false);
  const [activeComandaTicketId, setActiveComandaTicketId] = useState<string | null>(null);

  const [pinModal, setPinModal] = useState<{ open: boolean; reason: string; callback: (() => void) | null }>({
    open: false,
    reason: '',
    callback: null,
  });
  const [shrinkLotId, setShrinkLotId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  const profile = profiles[mode];

  const notify = (text: string) => {
    const id = Date.now();
    setToast({ id, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  };

  const updateProfile = (updater: (p: ProfileData) => ProfileData) => {
    setProfiles((prev) => ({
      ...prev,
      [mode]: updater(prev[mode]),
    }));
  };

  // Live counters for sidebar & top command bar
  const urgentFreshCount = useMemo(
    () => profile.products.filter((p) => p.status === 'maduro' || p.status === 'rescate').length,
    [profile.products]
  );
  const pendingOrdersCount = useMemo(
    () => profile.orders.filter((o) => o.status === 'inbox' || o.status === 'picking').length,
    [profile.orders]
  );
  const netProfitToday = profile.grossSalesToday - profile.cogsToday - profile.shrinkToday;

  // =========================================================================
  // POS HANDLERS
  // =========================================================================
  const handleSetGross = (val: number) => {
    updateProfile((p) => ({ ...p, grossWeight: Number(val.toFixed(3)) }));
  };

  const handleSelectTara = (kg: number, label: string, crates: number) => {
    updateProfile((p) => ({
      ...p,
      taraWeight: kg,
      taraLabel: label,
      taraCratesPerWeigh: crates,
    }));
  };

  const handleSelectClient = (clientId: string) => {
    updateProfile((p) => {
      const nextClient = p.clients.find((c) => c.id === clientId);
      const repricedCart = p.cart.map((line) => {
        const prod = p.products.find((pr) => pr.id === line.productId);
        return prod ? { ...line, unitPrice: getEffectivePrice(prod, nextClient) } : line;
      });
      return { ...p, selectedClientId: clientId, cart: repricedCart };
    });
  };

  const handleAddLine = ({
    product,
    qty,
    tarasAdded,
    note,
  }: {
    product: Product;
    qty: number;
    tarasAdded: number;
    note: string;
  }) => {
    if (qty <= 0) return;
    updateProfile((p) => {
      const client = p.clients.find((c) => c.id === p.selectedClientId);
      const unitPrice = getEffectivePrice(product, client);

      // Merge into existing line if identical product & compatible note
      const existingIdx = p.cart.findIndex(
        (l) => l.productId === product.id && Math.abs(l.unitPrice - unitPrice) < 0.01 && l.note === note
      );

      let nextCart = [...p.cart];
      if (existingIdx >= 0) {
        const curr = nextCart[existingIdx];
        nextCart[existingIdx] = {
          ...curr,
          qty: Number((curr.qty + qty).toFixed(3)),
          tarasAdded: curr.tarasAdded + tarasAdded,
        };
      } else {
        nextCart.push({
          uid: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          name: product.name,
          image: product.image,
          unit: product.unit,
          qty: Number(qty.toFixed(3)),
          unitPrice,
          iva: product.iva,
          tarasAdded,
          storageZoneId: product.storageZoneId,
          note,
        });
      }

      return {
        ...p,
        cart: nextCart,
        cartTaras: p.cartTaras + tarasAdded,
      };
    });
    notify(`Cargado al diablito: ${product.name} (${qty} ${product.unit})`);
  };

  const handleUpdateCartItem = (uid: string, patch: { qty?: number; unitPrice?: number }) => {
    updateProfile((p) => {
      const nextCart = p.cart.map((line) => {
        if (line.uid !== uid) return line;
        return {
          ...line,
          qty: patch.qty !== undefined ? Math.max(0.05, Number(patch.qty.toFixed(3))) : line.qty,
          unitPrice: patch.unitPrice !== undefined ? Math.max(0.5, Number(patch.unitPrice.toFixed(2))) : line.unitPrice,
        };
      });
      return { ...p, cart: nextCart };
    });
  };

  const handleRemoveItem = (uid: string) => {
    updateProfile((p) => {
      const target = p.cart.find((l) => l.uid === uid);
      return {
        ...p,
        cart: p.cart.filter((l) => l.uid !== uid),
        cartTaras: Math.max(0, p.cartTaras - (target?.tarasAdded || 0)),
      };
    });
  };

  const handleClearCart = () => {
    updateProfile((p) => ({ ...p, cart: [], cartTaras: 0, activeOrderId: null }));
  };

  const handleAdjustTaras = (delta: number) => {
    updateProfile((p) => ({ ...p, cartTaras: Math.max(0, p.cartTaras + delta) }));
  };

  const handleHoldTicket = () => {
    if (profile.cart.length === 0) return;
    updateProfile((p) => ({
      ...p,
      heldCart: [...p.cart],
      cart: [],
      cartTaras: 0,
    }));
    notify('Ticket pausado. Puedes atender al siguiente cliente.');
  };

  const handleResumeTicket = () => {
    if (!profile.heldCart) return;
    updateProfile((p) => ({
      ...p,
      cart: p.heldCart ? [...p.heldCart] : p.cart,
      heldCart: null,
    }));
    notify('Ticket en espera recuperado al diablito.');
  };

  const handleSimulateVoiceOrBarcode = () => {
    const sampleProd = mode === 'verduleria' ? profile.products[0] : profile.products[1] || profile.products[0];
    if (!sampleProd) return;
    const qty = mode === 'verduleria' ? 0.5 : sampleProd.boxKg;
    const taras = mode === 'verduleria' ? 0 : 1;
    handleAddLine({
      product: sampleProd,
      qty,
      tarasAdded: taras,
      note: mode === 'verduleria' ? 'Escaneo rápido' : 'Dictado voz / GS1',
    });
  };

  const handleRequestCreditPin = (callback: () => void, reason: string) => {
    setPinModal({ open: true, reason, callback });
  };

  const handleCompleteSale = (
    paymentType: 'contado' | 'credito' | 'mixto',
    retailMethod: string,
    taraMode: 'loan' | 'deposit',
    returnedTarasAtCheckout: number,
    forcePinApproved?: boolean
  ) => {
    const p = profiles[mode];
    if (p.cart.length === 0) return null;

    const client = p.clients.find((c) => c.id === p.selectedClientId) || p.clients[0];
    const subtotal = p.cart.reduce((s, l) => s + l.qty * l.unitPrice, 0);
    const iva = p.cart.reduce((s, l) => s + l.qty * l.unitPrice * l.iva, 0);
    const deposit = mode === 'bodega' && taraMode === 'deposit' ? p.cartTaras * TARA_DEPOSIT_MXN : 0;
    const total = subtotal + iva + deposit;

    const needsPin =
      mode === 'bodega' &&
      (paymentType === 'credito' || paymentType === 'mixto') &&
      (client.overdueDays > 0 || client.balance + total > client.creditLimit);

    if (needsPin && !forcePinApproved) {
      return null;
    }

    const cogs = p.cart.reduce((s, l) => {
      const prod = p.products.find((pr) => pr.id === l.productId);
      return s + l.qty * (prod?.cost || l.unitPrice * 0.72);
    }, 0);

    const folio = p.folioCounter;
    const isCashPayment =
      mode === 'verduleria'
        ? retailMethod === 'Efectivo'
        : paymentType === 'contado' || paymentType === 'mixto';
    const cashAdded =
      mode === 'verduleria'
        ? retailMethod === 'Efectivo'
          ? total
          : 0
        : paymentType === 'contado'
        ? total
        : paymentType === 'mixto'
        ? total * 0.5
        : 0;
    const creditAdded =
      mode === 'verduleria'
        ? retailMethod === 'Fiado'
          ? total
          : 0
        : paymentType === 'credito'
        ? total
        : paymentType === 'mixto'
        ? total * 0.5
        : 0;
    const digitalAdded =
      mode === 'verduleria' && (retailMethod === 'Tarjeta' || retailMethod === 'SPEI / CoDi') ? total : 0;

    const paymentLabel =
      mode === 'verduleria'
        ? retailMethod
        : paymentType === 'contado'
        ? 'Contado / Efectivo'
        : paymentType === 'credito'
        ? `Crédito (${client.paymentTermsDays} días)`
        : 'Pago Mixto (50% Contado / 50% Crédito)';

    const snapshotItems = [...p.cart];
    const tarasLoaned = mode === 'bodega' && taraMode === 'loan' ? p.cartTaras : 0;
    const returnedTaras = Math.min(client.tarasOut, Math.max(0, returnedTarasAtCheckout));

    updateProfile((curr) => {
      // Deduct from matching lots & append live sale block
      const nextLots = curr.lots.map((lot) => {
        const matchingLines = curr.cart.filter((l) => {
          const pr = curr.products.find((x) => x.id === l.productId);
          return pr?.lotId === lot.id;
        });
        if (matchingLines.length === 0) return lot;
        const addedQty = matchingLines.reduce((s, l) => s + l.qty, 0);
        const addedRev = matchingLines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
        const existingBreakdown = lot.salesBreakdown ? [...lot.salesBreakdown] : [];
        if (lot.isConsignment) {
          existingBreakdown.push({
            label: `Venta #${folio} · ${client.name}`,
            kg: Number(addedQty.toFixed(1)),
            revenue: Number(addedRev.toFixed(2)),
            isLive: true,
          });
        }
        return {
          ...lot,
          soldQty: Number((lot.soldQty + addedQty).toFixed(2)),
          salesBreakdown: existingBreakdown.length ? existingBreakdown : lot.salesBreakdown,
        };
      });

      const nextClients = curr.clients.map((c) => {
        if (c.id !== client.id) return c;
        return {
          ...c,
          balance: Number((c.balance + creditAdded).toFixed(2)),
          tarasOut: Math.max(0, c.tarasOut + tarasLoaned - returnedTaras),
        };
      });

      const nextOrders = curr.activeOrderId
        ? curr.orders.map((o) => (o.id === curr.activeOrderId ? { ...o, status: 'approved' as const } : o))
        : curr.orders;

      return {
        ...curr,
        folioCounter: curr.folioCounter + 1,
        cart: [],
        cartTaras: 0,
        activeOrderId: null,
        grossSalesToday: Number((curr.grossSalesToday + total).toFixed(2)),
        cogsToday: Number((curr.cogsToday + cogs).toFixed(2)),
        cashExpected: Number((curr.cashExpected + (isCashPayment ? cashAdded : 0)).toFixed(2)),
        digitalSalesToday: Number((curr.digitalSalesToday + digitalAdded).toFixed(2)),
        tarasWarehouse: Math.max(0, curr.tarasWarehouse - tarasLoaned + returnedTaras),
        tarasRecoveredToday: curr.tarasRecoveredToday + returnedTaras,
        lots: nextLots,
        clients: nextClients,
        orders: nextOrders,
      };
    });

    notify(`Venta #${folio} cobrada por ${fmtMoney(total)} (${paymentLabel})`);

    return {
      folio,
      total,
      iva,
      deposit,
      items: snapshotItems,
      taras: p.cartTaras,
      returnedTaras,
      taraMode,
      paymentLabel,
      clientName: client.name,
    };
  };

  // =========================================================================
  // PRODUCT, PRICE & FRESHNESS CRUD HANDLERS
  // =========================================================================
  const handleSaveProduct = (
    data: Omit<Product, 'id' | 'lotId' | 'gtin' | 'trend'>,
    existingId?: string
  ) => {
    updateProfile((p) => {
      if (existingId) {
        const nextProducts = p.products.map((pr) =>
          pr.id === existingId ? { ...pr, ...data } : pr
        );
        const nextLots = p.lots.map((l) =>
          l.productId === existingId
            ? { ...l, productName: data.name, storageZoneId: data.storageZoneId, status: data.status }
            : l
        );
        return { ...p, products: nextProducts, lots: nextLots };
      }

      const newId = `prod-${Date.now().toString(36)}`;
      const newLotId = `L-${new Date().getDate()}${String(p.lots.length + 1).padStart(2, '0')}`;
      const newProduct: Product = {
        ...data,
        id: newId,
        lotId: newLotId,
        gtin: `07501000${String(100000 + p.products.length * 137).slice(0, 6)}`,
        trend: [data.price * 0.96, data.price * 0.98, data.price, data.price],
      };

      const initialQty = mode === 'bodega' ? data.boxKg * 20 : data.unit === 'kg' ? 25 : 15;
      const newLot: Lot = {
        id: newLotId,
        productId: newId,
        productName: data.name,
        image: data.image,
        origin: mode === 'bodega' ? 'Alta directa · Proveedor Local' : 'Compra Directa Central',
        regime: 'Compra Firme',
        isConsignment: false,
        status: data.status,
        storageZoneId: data.storageZoneId,
        hoursLeft: data.status === 'prime' ? 96 : data.status === 'punto' ? 48 : 18,
        initialQty,
        soldQty: 0,
        shrinkQty: 0,
        shrinkPhotos: 0,
        unitLabel: data.unit === 'kg' ? undefined : `${data.unit}s`,
        freightCost: mode === 'bodega' ? 600 : 80,
        handlingCost: mode === 'bodega' ? 200 : 0,
        coolingCost: 120,
        qc: { brix: 11.5, tempC: 8, humidity: 85, defectsPct: 1.5, gradeLabel: 'Calidad 1ª' },
      };

      return {
        ...p,
        products: [newProduct, ...p.products],
        lots: [newLot, ...p.lots],
      };
    });

    notify(existingId ? `Producto actualizado: ${data.name}` : `Nuevo producto agregado al catálogo: ${data.name}`);
  };

  const handleSetPrice = (productId: string, newPrice: number) => {
    const cleanPrice = Math.max(1, Number(newPrice.toFixed(2)));
    updateProfile((p) => {
      const client = p.clients.find((c) => c.id === p.selectedClientId);
      const nextProducts = p.products.map((pr) =>
        pr.id === productId
          ? { ...pr, price: cleanPrice, trend: [...pr.trend.slice(-4), cleanPrice] }
          : pr
      );
      const updatedProd = nextProducts.find((pr) => pr.id === productId);
      const nextCart = p.cart.map((line) =>
        line.productId === productId && updatedProd
          ? { ...line, unitPrice: getEffectivePrice(updatedProd, client) }
          : line
      );
      return { ...p, products: nextProducts, cart: nextCart };
    });
  };

  const handleBulkPriceAction = (action: 'discount_maduro' | 'match_sniim' | 'up_5_frutas') => {
    let count = 0;
    updateProfile((p) => {
      const nextProducts = p.products.map((pr) => {
        if (action === 'discount_maduro' && (pr.status === 'maduro' || pr.status === 'rescate')) {
          count++;
          const np = Math.max(pr.cost, Math.round(pr.price * 0.8));
          return { ...pr, price: np, trend: [...pr.trend.slice(-4), np] };
        }
        if (action === 'match_sniim' && pr.sniim > 0) {
          count++;
          const np = Math.round(pr.sniim);
          return { ...pr, price: np, trend: [...pr.trend.slice(-4), np] };
        }
        if (action === 'up_5_frutas' && pr.category === 'Frutas') {
          count++;
          const np = Math.round(pr.price * 1.05);
          return { ...pr, price: np, trend: [...pr.trend.slice(-4), np] };
        }
        return pr;
      });
      return { ...p, products: nextProducts };
    });

    const msgMap = {
      discount_maduro: `Descuento -20% aplicado a ${count} producto(s) maduros/rescate.`,
      match_sniim: `Precios igualados a referencia SNIIM en ${count} producto(s).`,
      up_5_frutas: `Ajuste +5% aplicado a ${count} fruta(s).`,
    };
    notify(msgMap[action]);
  };

  const handleUpdateFreshness = (productId: string, status: FreshStatus, applyDiscount?: boolean) => {
    const target = profile.products.find((pr) => pr.id === productId);
    updateProfile((p) => {
      const nextProducts = p.products.map((pr) => {
        if (pr.id !== productId) return pr;
        const nextPrice = applyDiscount ? Math.max(pr.cost, Math.round(pr.price * 0.8)) : pr.price;
        return { ...pr, status, price: nextPrice };
      });
      const nextLots = p.lots.map((l) =>
        l.productId === productId
          ? {
              ...l,
              status,
              hoursLeft: status === 'prime' ? 96 : status === 'punto' ? 48 : status === 'maduro' ? 16 : 6,
            }
          : l
      );
      return { ...p, products: nextProducts, lots: nextLots };
    });
    if (target) {
      notify(
        applyDiscount
          ? `${target.name} pasó a ${FRESH_META[status].short} con -20% de oferta en Caja y Tienda.`
          : `Frescura de ${target.name} actualizada a "${FRESH_META[status].short}".`
      );
    }
  };

  // =========================================================================
  // CLIENTS, ZONES & TARAS HANDLERS
  // =========================================================================
  const handleSaveClient = (
    data: Omit<Client, 'id' | 'balance' | 'overdueDays' | 'tarasOut' | 'score'>,
    existingId?: string
  ) => {
    updateProfile((p) => {
      if (existingId) {
        return {
          ...p,
          clients: p.clients.map((c) => (c.id === existingId ? { ...c, ...data } : c)),
        };
      }
      const newClient: Client = {
        ...data,
        id: `cli-${Date.now().toString(36)}`,
        balance: 0,
        overdueDays: 0,
        tarasOut: 0,
        score: 90,
      };
      return {
        ...p,
        clients: [...p.clients, newClient],
        selectedClientId: section === 'pos' ? newClient.id : p.selectedClientId,
      };
    });
    notify(existingId ? `Cliente actualizado: ${data.name}` : `Nuevo cliente registrado: ${data.name}`);
  };

  const handleRegisterPayment = (clientId: string, amount: number, method: string) => {
    const target = profile.clients.find((c) => c.id === clientId);
    if (!target || amount <= 0) return;
    const applied = Math.min(target.balance, amount);
    updateProfile((p) => ({
      ...p,
      cashExpected: method === 'Efectivo' ? p.cashExpected + applied : p.cashExpected,
      digitalSalesToday: method !== 'Efectivo' ? p.digitalSalesToday + applied : p.digitalSalesToday,
      clients: p.clients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              balance: Number(Math.max(0, c.balance - applied).toFixed(2)),
              overdueDays: c.balance - applied <= 0 ? 0 : c.overdueDays,
            }
          : c
      ),
    }));
    notify(`Abono de ${fmtMoney(applied)} (${method}) aplicado a ${target.name}.`);
  };

  const handleReturnTaras = (clientId: string, qty: number) => {
    const target = profile.clients.find((c) => c.id === clientId);
    if (!target || target.tarasOut <= 0) return;
    const actual = Math.min(target.tarasOut, qty);
    updateProfile((p) => ({
      ...p,
      tarasWarehouse: p.tarasWarehouse + actual,
      tarasRecoveredToday: p.tarasRecoveredToday + actual,
      clients: p.clients.map((c) => (c.id === clientId ? { ...c, tarasOut: c.tarasOut - actual } : c)),
    }));
    notify(`Recuperaste ${actual} taras vacías de ${target.name} (+${fmtShort(actual * TARA_DEPOSIT_MXN)} en envase).`);
  };

  const handleReconcileCarriers = () => {
    const recovered = Math.min(profile.tarasCarriers, 10);
    if (recovered <= 0) {
      notify('Todos los fleteros ya están conciliados en cero.');
      return;
    }
    updateProfile((p) => ({
      ...p,
      tarasCarriers: p.tarasCarriers - recovered,
      tarasWarehouse: p.tarasWarehouse + recovered,
      tarasRecoveredToday: p.tarasRecoveredToday + recovered,
    }));
    notify(`Fleteros conciliados: +${recovered} taras regresaron al patio.`);
  };

  const handleAddStorageZone = (zone: Omit<StorageZone, 'id'>) => {
    updateProfile((p) => ({
      ...p,
      storageZones: [...p.storageZones, { ...zone, id: `sz-${Date.now().toString(36)}` }],
    }));
    notify(`Nueva zona de almacén creada: ${zone.name}`);
  };

  const handleAddDeliveryZone = (zone: Omit<DeliveryZone, 'id'>) => {
    updateProfile((p) => ({
      ...p,
      deliveryZones: [...p.deliveryZones, { ...zone, id: `dz-${Date.now().toString(36)}` }],
    }));
    notify(`Nueva ruta de reparto creada: ${zone.name}`);
  };

  // =========================================================================
  // ORDERS, QUICK COMANDA & STOREFRONT HANDLERS
  // =========================================================================
  const handleAcceptToComanda = (orderId: string) => {
    const target = profile.orders.find((o) => o.id === orderId);
    if (!target) return;
    updateProfile((p) => ({
      ...p,
      orders: p.orders.map((o) => (o.id === orderId ? { ...o, status: 'picking' } : o)),
    }));
    notify(`¡Listo! ${target.clientName} pasó a Comanda (${orderId}) para que el diablero la surta.`);
  };

  const handleCreateComanda = (payload: {
    clientId: string;
    source: IncomingOrder['source'];
    rawNote: string;
    items: OrderLine[];
    sendToPos: boolean;
  }): IncomingOrder | null => {
    if (payload.items.length === 0) return null;
    const client = profile.clients.find((c) => c.id === payload.clientId) || profile.clients[0];
    const zone = profile.deliveryZones.find((z) => z.id === client.deliveryZoneId);
    const newOrder: IncomingOrder = {
      id: `COM-${String(profile.orders.length + 101)}`,
      clientId: client.id,
      clientName: client.name,
      deliveryZoneId: client.deliveryZoneId,
      time: nowHHMM(),
      source: payload.source,
      deliveryWindow: zone ? zone.name : mode === 'verduleria' ? 'Hoy · Próximo reparto' : 'Mañana 06:00 AM',
      rawNote: payload.rawNote,
      status: payload.sendToPos ? 'in_pos' : 'picking',
      items: payload.items,
    };

    if (payload.sendToPos) {
      const cartLines = payload.items
        .map((it, idx) => {
          const prod = profile.products.find((pr) => pr.id === it.productId);
          if (!prod) return null;
          const boxes = mode === 'bodega' && prod.unit === 'kg' ? Math.max(1, Math.round(it.actualQty / prod.boxKg)) : 0;
          return {
            uid: `com-${newOrder.id}-${idx}-${Date.now()}`,
            productId: prod.id,
            name: prod.name,
            image: prod.image,
            unit: prod.unit,
            qty: it.actualQty,
            unitPrice: it.lockedPrice || getEffectivePrice(prod, client),
            iva: prod.iva,
            tarasAdded: boxes,
            storageZoneId: prod.storageZoneId,
            note: `${newOrder.id} · ${it.ripeness || it.note}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const totalTaras = cartLines.reduce((s, l) => s + l.tarasAdded, 0);

      updateProfile((p) => ({
        ...p,
        orders: [newOrder, ...p.orders],
        selectedClientId: client.id,
        cart: cartLines,
        cartTaras: totalTaras,
        activeOrderId: newOrder.id,
      }));
      setSection('pos');
      notify(`Comanda ${newOrder.id} subida directo al Diablito para ${client.name}.`);
    } else {
      updateProfile((p) => ({ ...p, orders: [newOrder, ...p.orders] }));
      notify(`Comanda ${newOrder.id} creada para ${client.name} (${payload.items.length} productos).`);
    }

    return newOrder;
  };

  const handleNudgeActualWeight = (orderId: string, itemIdx: number, delta: number) => {
    updateProfile((p) => ({
      ...p,
      orders: p.orders.map((o) => {
        if (o.id !== orderId) return o;
        const items = o.items.map((it, i) =>
          i === itemIdx ? { ...it, actualQty: Math.max(0.1, Number((it.actualQty + delta).toFixed(2))) } : it
        );
        return { ...o, items };
      }),
    }));
  };

  const handleApproveOrder = (orderId: string, sendToPos: boolean) => {
    const order = profile.orders.find((o) => o.id === orderId);
    if (!order) return;
    const client = profile.clients.find((c) => c.id === order.clientId);

    if (sendToPos) {
      const cartLines = order.items
        .map((it, idx) => {
          const prod = profile.products.find((pr) => pr.id === it.productId);
          if (!prod) return null;
          const boxes = mode === 'bodega' && prod.unit === 'kg' ? Math.max(1, Math.round(it.actualQty / prod.boxKg)) : 0;
          return {
            uid: `ord-${order.id}-${idx}-${Date.now()}`,
            productId: prod.id,
            name: prod.name,
            image: prod.image,
            unit: prod.unit,
            qty: it.actualQty,
            unitPrice: it.lockedPrice || getEffectivePrice(prod, client),
            iva: prod.iva,
            tarasAdded: boxes,
            storageZoneId: prod.storageZoneId,
            note: `${order.id} · ${it.ripeness || it.note}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const totalTaras = cartLines.reduce((s, l) => s + l.tarasAdded, 0);

      updateProfile((p) => ({
        ...p,
        selectedClientId: order.clientId,
        cart: cartLines,
        cartTaras: totalTaras,
        activeOrderId: order.id,
        orders: p.orders.map((o) => (o.id === order.id ? { ...o, status: 'in_pos' } : o)),
      }));
      setSection('pos');
      notify(`Pedido ${order.id} cargado en el Diablito de Caja. Listo para cobrar y despachar.`);
    } else {
      updateProfile((p) => ({
        ...p,
        orders: p.orders.map((o) => (o.id === order.id ? { ...o, status: 'approved' } : o)),
      }));
      notify(`Pedido ${order.id} marcado como surtido.`);
    }
  };

  const handlePlaceCustomerOrder = (payload: {
    clientId: string;
    deliveryZoneId: string;
    deliveryWindow: string;
    deliveryFee: number;
    notes: string;
    items: OrderLine[];
  }) => {
    const client = profile.clients.find((c) => c.id === payload.clientId) || profile.clients[0];
    const newOrder: IncomingOrder = {
      id: `WEB-${String(profile.orders.length + 201)}`,
      clientId: client.id,
      clientName: client.name,
      deliveryZoneId: payload.deliveryZoneId,
      time: nowHHMM(),
      source: 'Tienda Verti',
      deliveryWindow: payload.deliveryWindow,
      rawNote: payload.notes || 'Pedido enviado desde la Tienda Online con madurez seleccionada.',
      status: 'inbox',
      deliveryFee: payload.deliveryFee,
      items: payload.items,
    };
    updateProfile((p) => ({ ...p, orders: [newOrder, ...p.orders] }));
    notify(`Pedido ${newOrder.id} recibido desde la Tienda Online para ${client.name}.`);
  };

  // =========================================================================
  // CARGO, LOTS, SHRINKAGE & CASH HANDLERS
  // =========================================================================
  const handleReceiveCargo = (payload: {
    productId: string;
    origin: string;
    isConsignment: boolean;
    commissionPct: number;
    boxes: number;
    kgPerBox: number;
    buyCostPerKg: number;
    freightCost: number;
    handlingCost: number;
    storageZoneId: string;
    status: FreshStatus;
    growerTaras: number;
  }) => {
    const prod = profile.products.find((pr) => pr.id === payload.productId);
    if (!prod) return;

    const totalQty = Math.max(1, payload.boxes * payload.kgPerBox);
    const landedCost = Number(
      (payload.buyCostPerKg + (payload.freightCost + payload.handlingCost) / totalQty).toFixed(2)
    );
    const newLotId = `CARGA-${String(profile.lots.length + 10)}`;

    const newLot: Lot = {
      id: newLotId,
      productId: prod.id,
      productName: prod.name,
      image: prod.image,
      origin: payload.origin,
      regime: payload.isConsignment ? `Consignación (${payload.commissionPct}% comisión)` : 'Compra Firme',
      isConsignment: payload.isConsignment,
      status: payload.status,
      storageZoneId: payload.storageZoneId,
      hoursLeft: payload.status === 'prime' ? 120 : payload.status === 'punto' ? 60 : 20,
      initialQty: totalQty,
      soldQty: 0,
      shrinkQty: 0,
      shrinkPhotos: 0,
      freightCost: payload.freightCost,
      handlingCost: payload.handlingCost,
      coolingCost: mode === 'bodega' ? 450 : 0,
      commissionPct: payload.isConsignment ? payload.commissionPct : undefined,
      qc: { brix: 12.2, tempC: 7.5, humidity: 86, defectsPct: 1.2, gradeLabel: 'Calidad 1ª · Nuevo ingreso' },
      salesBreakdown: payload.isConsignment ? [] : undefined,
    };

    updateProfile((p) => ({
      ...p,
      lots: [newLot, ...p.lots],
      tarasGrowers: p.tarasGrowers + payload.growerTaras,
      tarasWarehouse: p.tarasWarehouse + payload.growerTaras,
      products: p.products.map((pr) =>
        pr.id === prod.id
          ? {
              ...pr,
              lotId: newLotId,
              cost: landedCost,
              storageZoneId: payload.storageZoneId,
              status: payload.status,
            }
          : pr
      ),
    }));

    notify(
      `Cargamento ${newLotId} ingresado: +${totalQty.toLocaleString('es-MX')} kg de ${prod.name} (costo real ${fmtMoney(landedCost)}/kg).`
    );
  };

  const handleConfirmShrink = (lotId: string, qty: number, reason: string) => {
    const lot = profile.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const prod = profile.products.find((pr) => pr.id === lot.productId);
    const shrinkCost = Number((qty * (prod?.cost || 20)).toFixed(2));

    updateProfile((p) => ({
      ...p,
      shrinkToday: Number((p.shrinkToday + shrinkCost).toFixed(2)),
      lots: p.lots.map((l) =>
        l.id === lotId
          ? {
              ...l,
              shrinkQty: Number((l.shrinkQty + qty).toFixed(2)),
              shrinkPhotos: l.shrinkPhotos + 1,
              shrinkLog: [...(l.shrinkLog || []), { qty, reason, time: nowHHMM() }],
            }
          : l
      ),
    }));
    setShrinkLotId(null);
    notify(`Merma registrada en ${lot.id}: ${qty} ${lot.unitLabel || 'kg'} (${reason}) · -${fmtShort(shrinkCost)}.`);
  };

  const handleConfirmFlashSale = (lotId: string, flashPrice: number) => {
    const lot = profile.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const rem = getLotRemaining(lot);
    const revenue = Number((rem * flashPrice).toFixed(2));

    updateProfile((p) => ({
      ...p,
      grossSalesToday: Number((p.grossSalesToday + revenue).toFixed(2)),
      rescuedCashToday: Number((p.rescuedCashToday + revenue).toFixed(2)),
      cashExpected: Number((p.cashExpected + revenue).toFixed(2)),
      lots: p.lots.map((l) =>
        l.id === lotId
          ? {
              ...l,
              soldQty: Number((l.soldQty + rem).toFixed(2)),
              status: 'closed',
              salesBreakdown: [
                ...(l.salesBreakdown || []),
                { label: `Remate Flash (${fmtMoney(flashPrice)}/kg)`, kg: rem, revenue, isLive: true },
              ],
            }
          : l
      ),
    }));
    notify(`Remate Flash cerrado en ${lot.id}: recuperaste ${fmtShort(revenue)} en efectivo.`);
  };

  const handleTransformToRescue = (lotId: string) => {
    const lot = profile.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const rem = getLotRemaining(lot);
    const takeQty = Math.min(rem, 4);
    if (takeQty <= 0) return;

    updateProfile((p) => ({
      ...p,
      rescuedCashToday: p.rescuedCashToday + 140,
      lots: p.lots.map((l) =>
        l.id === lotId
          ? {
              ...l,
              soldQty: Number((l.soldQty + takeQty).toFixed(2)),
              rescuedBags: (l.rescuedBags || 0) + 4,
            }
          : l
      ),
    }));
    notify(`Armaste 4 Bolsas de Rescate ($35 c/u) con ${lot.productName}. ¡Cero basura!`);
  };

  const handleAddPettyCash = (label: string, amount: number) => {
    if (!label.trim() || amount <= 0) return;
    updateProfile((p) => ({
      ...p,
      pettyCashTotal: Number((p.pettyCashTotal + amount).toFixed(2)),
      cashExpected: Number(Math.max(0, p.cashExpected - amount).toFixed(2)),
      pettyCashLog: [{ id: `pc-${Date.now()}`, label: label.trim(), amount, time: nowHHMM() }, ...p.pettyCashLog],
    }));
    notify(`Gasto de caja chica registrado: ${label} (-${fmtShort(amount)}).`);
  };

  const handleRunBlindClose = (counted: number) => {
    const expected = profile.cashExpected;
    const diff = Number((counted - expected).toFixed(2));
    const text =
      Math.abs(diff) < 1
        ? 'Caja cuadrada al centavo. Turno validado.'
        : diff > 0
        ? `Sobrante de ${fmtMoney(diff)} en gaveta.`
        : `Faltante de ${fmtMoney(Math.abs(diff))} detectado contra lo esperado.`;

    updateProfile((p) => ({
      ...p,
      blindCloseMessage: { diff, text, expected, counted },
    }));
    notify(`Corte ciego registrado: ${text}`);
  };

  const handleNudgeBuyBox = (idx: number, delta: number) => {
    updateProfile((p) => ({
      ...p,
      buyList: p.buyList.map((b, i) =>
        i === idx ? { ...b, suggestedBoxes: Math.max(0, b.suggestedBoxes + delta) } : b
      ),
    }));
  };

  const handleScanCentralNote = () => {
    updateProfile((p) => ({
      ...p,
      buyList: p.buyList.map((b, i) => (i === 0 ? { ...b, suggestedBoxes: b.suggestedBoxes + 2 } : b)),
    }));
    notify('Nota de Central escaneada: costos y cajas actualizadas en tu lista.');
  };

  const handleIssueGlobalInvoice = () => {
    updateProfile((p) => ({ ...p, globalInvoiceIssued: true }));
    notify('Factura Global CFDI 4.0 timbrada separando 0% Fresco y 16% Preparados.');
  };

  const activeShrinkLot = shrinkLotId ? profile.lots.find((l) => l.id === shrinkLotId) || null : null;

  const navItems: { id: MainSection; label: string; sub: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'pos',
      label: 'Vender',
      sub: mode === 'bodega' ? 'Caja y Diablito' : 'Mostrador Ágil',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: profile.cart.length > 0 ? profile.cart.length : undefined,
    },
    {
      id: 'catalog',
      label: 'Catálogo y Precios',
      sub: 'Precios, productos y frescura',
      icon: <Tag className="w-4 h-4" />,
      badge: urgentFreshCount > 0 ? urgentFreshCount : undefined,
    },
    {
      id: 'clients',
      label: 'Clientes y Zonas',
      sub: 'Altas, rutas, crédito y taras',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'orders',
      label: 'Comandas y Mensajes',
      sub: 'WhatsApp, surtido y tienda',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
    {
      id: 'cargo',
      label: 'Cargamentos y Caja',
      sub: 'Camiones, mermas y corte',
      icon: <Truck className="w-4 h-4" />,
    },
  ];

  const sectionMeta: Record<MainSection, { title: string; hint: string }> = {
    pos: {
      title: mode === 'bodega' ? 'Mostrador de Bodega y Diablito' : 'Caja Rápida de Verdulería',
      hint: 'Toca "+1 Caja / +½ kg" para sumar directo o "Pesar / Elegir" para báscula Vernier y venta por pesos.',
    },
    catalog: {
      title: 'Catálogo, Precios y Frescura',
      hint: 'Cambia precios del día directo, da de alta productos y controla la maduración.',
    },
    clients: {
      title: 'Clientes, Rutas de Reparto y Zonas',
      hint: 'Registra clientes, cobra abonos, recupera taras y organiza cámaras frías.',
    },
    orders: {
      title: 'Comandas y Mensajes WhatsApp',
      hint: 'Paso 1: Llega el mensaje → Paso 2: Diablero surte y pesa → Paso 3: Cobrar en Caja.',
    },
    cargo: {
      title: 'Cargamentos, Consignaciones y Corte de Caja',
      hint: 'Recibe camiones, liquida a productores, registra mermas y haz el corte ciego.',
    },
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181614] flex">
      {/* ===================================================================== */}
      {/* LEFT FLAT NAVIGATION SIDEBAR (5 UNMISTAKABLE SECTIONS)                 */}
      {/* ===================================================================== */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col bg-[#FAF8F4] border-r border-[#E5E0D8] sticky top-0 h-screen">
        {/* Brand Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#E5E0D8]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1C5E3A] text-white flex items-center justify-center shadow-sm">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg font-extrabold tracking-tight text-[#181614] leading-none">
                Verti Abasto
              </div>
              <div className="text-[11px] font-medium text-[#5C5750] truncate mt-0.5">
                {profile.businessName}
              </div>
            </div>
          </div>

          {/* Hybrid Mode Switcher: Verdulería <-> Bodega */}
          <div className="mt-4 grid grid-cols-2 p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1">
            <button
              onClick={() => setMode('verduleria')}
              className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'verduleria'
                  ? 'bg-white text-[#181614] shadow-sm'
                  : 'text-[#5C5750] hover:text-[#181614]'
              }`}
            >
              <Store className="w-3.5 h-3.5" /> Verdulería
            </button>
            <button
              onClick={() => setMode('bodega')}
              className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'bodega'
                  ? 'bg-white text-[#181614] shadow-sm'
                  : 'text-[#5C5750] hover:text-[#181614]'
              }`}
            >
              <Warehouse className="w-3.5 h-3.5" /> Bodega
            </button>
          </div>
        </div>

        {/* 5 Flat Nav Sections */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#1C5E3A] text-white shadow-sm'
                    : 'text-[#2D2A26] hover:bg-[#EFECE5]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-white' : 'text-[#5C5750]'}>{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold leading-tight truncate">{item.label}</div>
                    <div className={`text-[11px] truncate mt-0.5 ${active ? 'text-[#D6EFE0]' : 'text-[#5C5750]'}`}>
                      {item.sub}
                    </div>
                  </div>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-precision font-bold shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.id === 'catalog'
                        ? 'bg-[#B03A1A] text-white'
                        : 'bg-[#1C5E3A] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Live Shift Pulse + Offline Toggle */}
        <div className="p-3.5 border-t border-[#E5E0D8] space-y-2.5 bg-[#F4F1EA]">
          <div className="rounded-xl bg-white border border-[#E5E0D8] p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C5750]">
              <span>Utilidad neta hoy</span>
              <button
                onClick={() => setPrivacyMode((v) => !v)}
                aria-label={privacyMode ? 'Mostrar utilidad' : 'Ocultar utilidad'}
                className="text-[#5C5750] hover:text-[#181614] cursor-pointer"
                title={privacyMode ? 'Mostrar cifras privadas' : 'Ocultar utilidad y costos'}
              >
                {privacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="font-display text-xl font-extrabold text-[#1C5E3A] tabular mt-0.5">
              {privacyMode ? '••••••' : fmtShort(netProfitToday)}
            </div>
            <div className="text-[11px] text-[#5C5750] mt-1 flex items-center justify-between">
              <span>Ventas: <strong className="font-precision text-[#181614]">{fmtShort(profile.grossSalesToday)}</strong></span>
              <span className="font-precision">#{profile.folioCounter}</span>
            </div>
          </div>

          <button
            onClick={() => {
              setOffline((o) => !o);
              notify(!offline ? 'Modo Sin Internet activado: tus tickets se guardan localmente.' : 'Conexión restablecida y sincronizada.');
            }}
            className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition ${
              offline
                ? 'bg-[#FDF5E6] border-[#E8C58E] text-[#8A4B08]'
                : 'bg-white border-[#E5E0D8] text-[#1C5E3A]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {offline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {offline ? 'Sin Internet (Local)' : 'En Línea · Sincronizado'}
            </span>
            <span className={`w-2 h-2 rounded-full ${offline ? 'bg-[#D97706]' : 'bg-[#1C5E3A]'}`} />
          </button>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* MAIN COLUMN: GLOBAL TOP COMMAND BAR + ACTIVE WORKSPACE                */}
      {/* ===================================================================== */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* PERSISTENT GLOBAL TOP COMMAND BAR (Compact 1-row swipe strip on mobile, single row on desktop!) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E0D8] px-3 sm:px-6 py-2.5 space-y-2 lg:space-y-0">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            {/* Compact Context Title + Mobile Mode Pill */}
            <div className="min-w-0 flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <div className="lg:hidden w-7 h-7 rounded-lg bg-[#1C5E3A] text-white flex items-center justify-center shrink-0">
                  <Leaf className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex items-center gap-2">
                  <h1 className="font-display text-sm sm:text-lg font-extrabold text-[#181614] leading-tight truncate">
                    {sectionMeta[section].title}
                  </h1>
                  <span className="hidden 2xl:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EFECE5] text-[#5C5750] text-[11px] font-semibold whitespace-nowrap">
                    {profile.branchSubtitle}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setMode((m) => (m === 'bodega' ? 'verduleria' : 'bodega'))}
                className="lg:hidden px-2.5 py-1 rounded-lg bg-[#181614] text-white text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                {mode === 'bodega' ? 'Modo Verdulería' : 'Modo Bodega'}
              </button>
            </div>

            {/* 1-CLICK QUICK ACTION COMMAND PILLS (Horizontal swipe on mobile so sticky header stays slim!) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 lg:overflow-visible lg:flex-wrap">
              <button
                onClick={() => setComandaDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Pegar WhatsApp o dictar para armar una comanda al instante"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>+ Comanda WA</span>
              </button>

              <button
                onClick={() => setCargoDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                title="Recibir nuevo camión o compra de la Central"
              >
                <PackagePlus className="w-3.5 h-3.5 text-[#1C5E3A]" />
                <span>+ Cargamento</span>
              </button>

              <button
                onClick={() => setPriceDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                title="Cambiar precios del día en 1 clic"
              >
                <Tag className="w-3.5 h-3.5 text-[#1C5E3A]" />
                <span>Precios</span>
              </button>

              <button
                onClick={() => setFreshnessDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                title="Semáforo de frescura y maduración"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#B03A1A]" />
                <span>Frescura</span>
                {urgentFreshCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#B03A1A] text-white text-[10px] font-precision font-bold leading-none">
                    {urgentFreshCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setEditingProduct(null);
                  setProductDrawerOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                title="Dar de alta un producto nuevo"
              >
                <Plus className="w-3.5 h-3.5 text-[#1C5E3A]" />
                <span>Producto</span>
              </button>

              <button
                onClick={() => {
                  setEditingClient(null);
                  setClientDrawerOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                title="Registrar un nuevo cliente y su zona"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#1C5E3A]" />
                <span>Cliente</span>
              </button>

              <button
                onClick={() => setZonesDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                title="Administrar cámaras frías y rutas de reparto"
              >
                <MapPin className="w-3.5 h-3.5 text-[#1C5E3A]" />
                <span>Zonas</span>
              </button>

              <button
                onClick={() => setPrivacyMode((v) => !v)}
                aria-label={privacyMode ? 'Desactivar modo privacidad' : 'Activar modo privacidad'}
                title={privacyMode ? 'Mostrar costos y utilidad' : 'Ocultar costos y utilidad en pantalla'}
                className={`p-1.5 rounded-xl border transition cursor-pointer ${
                  privacyMode
                    ? 'bg-[#181614] text-white border-[#181614]'
                    : 'keycap text-[#5C5750] hover:text-[#181614]'
                }`}
              >
                {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Section Strip (< lg) */}
          <div className="lg:hidden pt-1.5 border-t border-[#EFECE5] flex items-center gap-1 overflow-x-auto">
            {navItems.map((it) => (
              <button
                key={it.id}
                onClick={() => setSection(it.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 ${
                  section === it.id ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                }`}
              >
                {it.label}
              </button>
            ))}
          </div>
        </header>

        {/* ACTIVE WORKSPACE */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1620px] w-full mx-auto">
          {section === 'pos' && (
            <PosWorkspace
              mode={mode}
              profile={profile}
              offline={offline}
              scaleStable={scaleStable}
              onToggleStable={() => setScaleStable((s) => !s)}
              onSetGross={handleSetGross}
              onSelectTara={handleSelectTara}
              onSelectClient={handleSelectClient}
              onOpenNewClient={() => {
                setEditingClient(null);
                setClientDrawerOpen(true);
              }}
              onEditProduct={(prod) => {
                setEditingProduct(prod);
                setProductDrawerOpen(true);
              }}
              onCycleFreshness={(productId, nextStatus) => handleUpdateFreshness(productId, nextStatus, false)}
              onAddLine={handleAddLine}
              onUpdateCartItem={handleUpdateCartItem}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onAdjustTaras={handleAdjustTaras}
              onHoldTicket={handleHoldTicket}
              onResumeTicket={handleResumeTicket}
              onSimulateVoiceOrBarcode={handleSimulateVoiceOrBarcode}
              onRequestCreditPin={handleRequestCreditPin}
              onCompleteSale={handleCompleteSale}
            />
          )}

          {section === 'catalog' && (
            <CatalogPricesView
              mode={mode}
              profile={profile}
              onOpenNewProduct={() => {
                setEditingProduct(null);
                setProductDrawerOpen(true);
              }}
              onEditProduct={(prod) => {
                setEditingProduct(prod);
                setProductDrawerOpen(true);
              }}
              onSetPrice={handleSetPrice}
              onBulkPriceAction={handleBulkPriceAction}
              onUpdateFreshness={handleUpdateFreshness}
              onBroadcastPrices={() =>
                notify(`Lista de ${profile.products.length} precios actualizada enviada por WhatsApp a tus clientes.`)
              }
            />
          )}

          {section === 'clients' && (
            <ClientsZonesView
              mode={mode}
              profile={profile}
              onOpenNewClient={() => {
                setEditingClient(null);
                setClientDrawerOpen(true);
              }}
              onEditClient={(cli) => {
                setEditingClient(cli);
                setClientDrawerOpen(true);
              }}
              onOpenZonesDrawer={() => setZonesDrawerOpen(true)}
              onRegisterPayment={handleRegisterPayment}
              onReturnTaras={handleReturnTaras}
              onReconcileCarriers={handleReconcileCarriers}
              onSendCollection={(clientId) => {
                const c = profile.clients.find((x) => x.id === clientId);
                if (c) notify(`Estado de cuenta enviado por WhatsApp a ${c.name} (${c.phone}).`);
              }}
            />
          )}

          {section === 'orders' && (
            <OrdersAndStoreView
              mode={mode}
              profile={profile}
              onAcceptToComanda={handleAcceptToComanda}
              onCreateComanda={handleCreateComanda}
              onOpenComandaTicket={(ord) => setActiveComandaTicketId(ord.id)}
              onNudgeActualWeight={handleNudgeActualWeight}
              onApproveOrder={handleApproveOrder}
              onPlaceCustomerOrder={handlePlaceCustomerOrder}
              onGoToPos={() => setSection('pos')}
              onNotify={notify}
            />
          )}

          {section === 'cargo' && (
            <CargoFinanceView
              mode={mode}
              profile={profile}
              privacyMode={privacyMode}
              onOpenReceiveCargo={() => setCargoDrawerOpen(true)}
              onOpenShrinkModal={(lot) => setShrinkLotId(lot.id)}
              onConfirmFlashSale={handleConfirmFlashSale}
              onTransformToRescue={handleTransformToRescue}
              onAddPettyCash={handleAddPettyCash}
              onRunBlindClose={handleRunBlindClose}
              onNudgeBuyBox={handleNudgeBuyBox}
              onScanCentralNote={handleScanCentralNote}
              onIssueGlobalInvoice={handleIssueGlobalInvoice}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* ===================================================================== */}
      {/* RIGHT SLIDE-OVER DRAWERS (Never lose your POS cart or context!)       */}
      {/* ===================================================================== */}
      <ProductFormDrawer
        open={productDrawerOpen}
        editingProduct={editingProduct}
        profile={profile}
        onClose={() => setProductDrawerOpen(false)}
        onSave={handleSaveProduct}
      />

      <QuickPriceDrawer
        open={priceDrawerOpen}
        profile={profile}
        onClose={() => setPriceDrawerOpen(false)}
        onSetPrice={handleSetPrice}
        onBulkAction={handleBulkPriceAction}
        onBroadcast={() => notify('Lista de precios del día enviada por WhatsApp a clientes activos.')}
      />

      <FreshnessDrawer
        open={freshnessDrawerOpen}
        profile={profile}
        onClose={() => setFreshnessDrawerOpen(false)}
        onUpdateFreshness={handleUpdateFreshness}
      />

      <ClientFormDrawer
        open={clientDrawerOpen}
        editingClient={editingClient}
        profile={profile}
        mode={mode}
        onClose={() => setClientDrawerOpen(false)}
        onSave={handleSaveClient}
      />

      <ReceiveCargoDrawer
        open={cargoDrawerOpen}
        profile={profile}
        mode={mode}
        onClose={() => setCargoDrawerOpen(false)}
        onReceive={handleReceiveCargo}
      />

      <ZonesDrawer
        open={zonesDrawerOpen}
        profile={profile}
        onClose={() => setZonesDrawerOpen(false)}
        onAddStorageZone={handleAddStorageZone}
        onAddDeliveryZone={handleAddDeliveryZone}
      />

      <QuickComandaModal
        open={comandaDrawerOpen}
        mode={mode}
        profile={profile}
        onClose={() => setComandaDrawerOpen(false)}
        onAcceptInboxToComanda={(id) => {
          handleAcceptToComanda(id);
          setSection('orders');
          setActiveComandaTicketId(id);
        }}
        onCreateComanda={handleCreateComanda}
        onOpenTicket={(ord) => setActiveComandaTicketId(ord.id)}
        onNotify={notify}
      />

      <ComandaTicketModal
        order={activeComandaTicketId ? profile.orders.find((o) => o.id === activeComandaTicketId) || null : null}
        profile={profile}
        onClose={() => setActiveComandaTicketId(null)}
        onSendToPos={(orderId) => handleApproveOrder(orderId, true)}
        onNotify={notify}
      />

      <PinAuthModal
        open={pinModal.open}
        reason={pinModal.reason}
        onCancel={() => setPinModal({ open: false, reason: '', callback: null })}
        onAuthorized={() => {
          const cb = pinModal.callback;
          setPinModal({ open: false, reason: '', callback: null });
          cb?.();
        }}
      />

      <ShrinkReasonModal
        lot={activeShrinkLot}
        maxRemaining={activeShrinkLot ? getLotRemaining(activeShrinkLot) : 1}
        onCancel={() => setShrinkLotId(null)}
        onConfirm={handleConfirmShrink}
      />

      {/* TOAST FEEDBACK (Bottom-left of workspace so it never covers right slide-over drawers!) */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-5 lg:left-[280px] z-50 bg-[#181614] text-white px-4 py-3 rounded-2xl shadow-xl border border-white/10 flex items-center gap-2.5 max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span className="text-xs font-semibold leading-snug">{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default App;

export type BusinessMode = 'verduleria' | 'bodega';
export type MainSection = 'pos' | 'catalog' | 'clients' | 'orders' | 'cargo';
export type FreshStatus = 'prime' | 'punto' | 'maduro' | 'rescate';
export type RipenessPref = 'Firme / Verde' | 'Al punto hoy' | 'Maduro para salsa';

export interface StorageZone {
  id: string;
  name: string;
  kind: 'fria' | 'anden' | 'patio' | 'exhibidor' | 'vitrina' | 'rescate';
  tempC: number;
  humidity: number;
  capacityKg: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  colonias: string;
  fee: number;
  freeOver: number;
  cutoffTime: string;
  driver: string;
}

export interface Product {
  id: string;
  sku: string;
  gtin: string;
  name: string;
  subtitle: string;
  category: 'Frutas' | 'Verduras' | 'Chiles y Hierbas' | 'Preparados y Rescate';
  image: string;
  unit: 'kg' | 'caja' | 'manojo' | 'domo' | 'charola' | 'bolsa';
  boxKg: number;
  price: number;
  contractPrice?: number;
  cost: number;
  sniim: number;
  contractLocked?: boolean;
  status: FreshStatus;
  lotId: string;
  storageZoneId: string;
  iva: number;
  isPrepared?: boolean;
  stockCount?: number;
  trend: number[];
  keywords: string[];
}

export interface Client {
  id: string;
  name: string;
  segment: string;
  priceFactor: number;
  hasContractPricing?: boolean;
  creditLimit: number;
  crateLimit: number;
  paymentTermsDays: number;
  balance: number;
  overdueDays: number;
  tarasOut: number;
  score: number;
  phone: string;
  deliveryZoneId: string;
  deliveryAddress: string;
  notes?: string;
}

export interface CartItem {
  uid: string;
  productId: string;
  name: string;
  image: string;
  unit: string;
  qty: number;
  unitPrice: number;
  iva: number;
  tarasAdded: number;
  storageZoneId: string;
  note: string;
}

export interface OrderLine {
  productId: string;
  estQty: number;
  actualQty: number;
  ripeness?: RipenessPref;
  note: string;
  lockedPrice?: number;
}

export interface IncomingOrder {
  id: string;
  clientId: string;
  clientName: string;
  deliveryZoneId: string;
  time: string;
  source: 'Tienda Verti' | 'Audio WhatsApp' | 'Foto Libreta IA' | 'WhatsApp';
  deliveryWindow: string;
  rawNote: string;
  status: 'inbox' | 'picking' | 'in_pos' | 'approved';
  deliveryFee?: number;
  items: OrderLine[];
}

export interface SaleBlock {
  label: string;
  kg: number;
  revenue: number;
  isLive?: boolean;
}

export interface ShrinkEntry {
  qty: number;
  reason: string;
  time: string;
}

export interface Lot {
  id: string;
  productId: string;
  productName: string;
  image: string;
  origin: string;
  regime: string;
  isConsignment: boolean;
  status: FreshStatus | 'closed';
  storageZoneId: string;
  hoursLeft: number;
  initialQty: number;
  soldQty: number;
  shrinkQty: number;
  shrinkPhotos: number;
  shrinkLog?: ShrinkEntry[];
  unitLabel?: string;
  freightCost: number;
  handlingCost: number;
  coolingCost: number;
  commissionPct?: number;
  rescuedBags?: number;
  qc: {
    brix: number;
    tempC: number;
    humidity: number;
    defectsPct: number;
    gradeLabel: string;
  };
  salesBreakdown?: SaleBlock[];
}

export interface PettyCashEntry {
  id: string;
  label: string;
  amount: number;
  time: string;
}

export interface BuyListItem {
  productId: string;
  name: string;
  image: string;
  stockNow: string;
  suggestedBoxes: number;
  boxKg: number;
  sniimKg: number;
}

export interface ScaleConfig {
  model: string;
  min: number;
  max: number;
  step: number;
  presets: number[];
  taras: { kg: number; label: string; short: string; crates: number }[];
}

export interface ProfileData {
  businessName: string;
  branchSubtitle: string;
  folioCounter: number;
  grossWeight: number;
  taraWeight: number;
  taraLabel: string;
  taraCratesPerWeigh: number;
  selectedClientId: string;
  cart: CartItem[];
  heldCart: CartItem[] | null;
  cartTaras: number;
  activeOrderId: string | null;
  grossSalesToday: number;
  cogsToday: number;
  shrinkToday: number;
  rescuedCashToday: number;
  cashExpected: number;
  digitalSalesToday: number;
  pettyCashTotal: number;
  pettyCashLog: PettyCashEntry[];
  blindCloseMessage: { diff: number; text: string; expected: number; counted: number } | null;
  globalInvoiceIssued: boolean;
  tarasWarehouse: number;
  tarasGrowers: number;
  tarasCarriers: number;
  tarasRecoveredToday: number;
  scaleConfig: ScaleConfig;
  storageZones: StorageZone[];
  deliveryZones: DeliveryZone[];
  products: Product[];
  clients: Client[];
  orders: IncomingOrder[];
  lots: Lot[];
  buyList: BuyListItem[];
}

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  Box,
  Check,
  DollarSign,
  Leaf,
  Lock,
  MapPin,
  Minus,
  PackagePlus,
  Plus,
  Sparkles,
  Thermometer,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BusinessMode,
  Client,
  DeliveryZone,
  FreshStatus,
  Lot,
  Product,
  ProfileData,
  StorageZone,
} from '../types';
import { FRESH_META, OWNER_DEMO_PIN, STUDIO_PHOTO_GALLERY } from '../data/initialData';
import { fmtMoney, fmtShort } from '../utils/format';

// =============================================================================
// REUSABLE SLIDE-OVER DRAWER SHELL (Shopify POS / Ramp Pattern)
// =============================================================================
const DrawerShell: React.FC<{
  open: boolean;
  title: string;
  subtitle: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, title, subtitle, onClose, footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 bg-[#181614]/40 backdrop-blur-[2px] flex justify-end"
    >
      <div className="bg-white w-full max-w-[520px] h-full flex flex-col shadow-2xl border-l border-[#E5E0D8]">
        <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-start justify-between gap-3 bg-[#F7F5F0]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#181614] leading-tight">{title}</h2>
            <p className="text-xs text-[#5C5750] mt-0.5">{subtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar panel"
            className="w-9 h-9 rounded-xl keycap flex items-center justify-center text-[#181614] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-[#E5E0D8] bg-[#F7F5F0] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 1. PRODUCT CREATE / EDIT DRAWER (+ Producto)
// =============================================================================
export const ProductFormDrawer: React.FC<{
  open: boolean;
  editingProduct: Product | null;
  profile: ProfileData;
  onClose: () => void;
  onSave: (product: Omit<Product, 'id' | 'lotId' | 'gtin' | 'trend'>, existingId?: string) => void;
}> = ({ open, editingProduct, profile, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<Product['category']>('Frutas');
  const [unit, setUnit] = useState<Product['unit']>('kg');
  const [boxKg, setBoxKg] = useState(18);
  const [cost, setCost] = useState(20);
  const [price, setPrice] = useState(30);
  const [sniim, setSniim] = useState(28);
  const [iva, setIva] = useState(0);
  const [contractLocked, setContractLocked] = useState(false);
  const [status, setStatus] = useState<FreshStatus>('prime');
  const [storageZoneId, setStorageZoneId] = useState(profile.storageZones[0]?.id || '');
  const [image, setImage] = useState(STUDIO_PHOTO_GALLERY[0].url);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSubtitle(editingProduct.subtitle);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setBoxKg(editingProduct.boxKg);
      setCost(editingProduct.cost);
      setPrice(editingProduct.price);
      setSniim(editingProduct.sniim);
      setIva(editingProduct.iva);
      setContractLocked(Boolean(editingProduct.contractLocked));
      setStatus(editingProduct.status);
      setStorageZoneId(editingProduct.storageZoneId);
      setImage(editingProduct.image);
    } else {
      setName('');
      setSubtitle('Primera calidad · Cosecha del día');
      setSku(`SKU-${Math.floor(200 + Math.random() * 799)}`);
      setCategory('Frutas');
      setUnit('kg');
      setBoxKg(18);
      setCost(22);
      setPrice(34);
      setSniim(32);
      setIva(0);
      setContractLocked(false);
      setStatus('prime');
      setStorageZoneId(profile.storageZones[0]?.id || '');
      setImage(STUDIO_PHOTO_GALLERY[0].url);
    }
  }, [open, editingProduct, profile.storageZones]);

  const marginPct = price > 0 ? (((price - cost) / price) * 100).toFixed(1) : '0.0';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        name: name.trim(),
        subtitle: subtitle.trim() || 'Producto fresco del día',
        sku: sku.trim() || 'SKU-NEW',
        category,
        unit,
        boxKg: Math.max(1, Number(boxKg) || 1),
        cost: Math.max(0.5, Number(cost) || 1),
        price: Math.max(1, Number(price) || 1),
        contractPrice: contractLocked ? Math.max(1, Number(price) || 1) : undefined,
        sniim: Math.max(0, Number(sniim) || 0),
        contractLocked,
        status,
        storageZoneId,
        iva,
        isPrepared: category === 'Preparados y Rescate',
        image,
        keywords: name.toLowerCase().split(/\s+/).filter(Boolean),
      },
      editingProduct?.id
    );
    onClose();
  };

  return (
    <DrawerShell
      open={open}
      title={editingProduct ? `Editar: ${editingProduct.name}` : 'Nuevo Producto en Catálogo'}
      subtitle="Se publica al instante en Caja, Pizarra de Precios y Tienda de Pedidos."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            form="product-drawer-form"
            className="px-5 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> {editingProduct ? 'Guardar cambios' : 'Crear producto'}
          </button>
        </>
      }
    >
      <form id="product-drawer-form" onSubmit={handleSubmit} className="space-y-5 text-xs">
        {/* Studio Photo Picker */}
        <div className="space-y-2">
          <label className="font-bold text-[#181614] block">Fotografía del producto</label>
          <div className="grid grid-cols-5 gap-2">
            {STUDIO_PHOTO_GALLERY.map((ph) => (
              <button
                key={ph.url}
                type="button"
                onClick={() => setImage(ph.url)}
                className={`rounded-xl overflow-hidden border-2 transition cursor-pointer aspect-square ${
                  image === ph.url ? 'border-[#1C5E3A] ring-2 ring-[#1C5E3A]/25' : 'border-[#E5E0D8]'
                }`}
                title={ph.label}
              >
                <img src={ph.url} alt={ph.label} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label className="font-bold text-[#5C5750] block">Nombre del producto *</label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Mango Ataulfo Primera"
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm font-semibold text-[#181614]"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Clave / PLU</label>
            <input
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-precision font-semibold text-[#181614]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="font-bold text-[#5C5750] block">Descripción (calibre, origen o empaque)</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm text-[#181614]"
          />
        </div>

        {/* Prices & Margin */}
        <div className="rounded-2xl bg-[#F7F5F0] border border-[#E5E0D8] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#181614]">Precios y Margen Real</span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-precision font-bold ${
                parseFloat(marginPct) <= 0
                  ? 'bg-[#FEF2F2] text-[#991B1B]'
                  : parseFloat(marginPct) < 18
                  ? 'bg-[#FDF5E6] text-[#8A4B08]'
                  : 'bg-[#E7F3EC] text-[#1C5E3A]'
              }`}
            >
              Margen: {marginPct}%
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-[#5C5750] block">Costo ($)</label>
              <input
                type="number"
                step="0.5"
                value={cost}
                onChange={(e) => setCost(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl bg-white border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-[#1C5E3A] block">Precio Venta ($)</label>
              <input
                type="number"
                step="0.5"
                value={price}
                onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl bg-white border-2 border-[#1C5E3A] px-3 py-2 text-sm font-precision font-bold text-[#1C5E3A]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-[#5C5750] block">Ref. SNIIM ($)</label>
              <input
                type="number"
                step="0.5"
                value={sniim}
                onChange={(e) => setSniim(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl bg-white border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
              />
            </div>
          </div>
        </div>

        {/* Category, Unit, Box weight & Storage Zone */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Categoría</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Product['category'])}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-semibold"
            >
              <option>Frutas</option>
              <option>Verduras</option>
              <option>Chiles y Hierbas</option>
              <option>Preparados y Rescate</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Zona de Almacén / Ubicación</label>
            <select
              value={storageZoneId}
              onChange={(e) => setStorageZoneId(e.target.value)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-semibold"
            >
              {profile.storageZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} ({z.tempC}°C)
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Unidad de cobro</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as Product['unit'])}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-semibold"
            >
              <option value="kg">Kilogramo (kg)</option>
              <option value="caja">Caja cerrada</option>
              <option value="manojo">Manojo</option>
              <option value="domo">Domo / Clamshell</option>
              <option value="charola">Charola preparada</option>
              <option value="bolsa">Bolsa / Paquete</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Peso por Caja/Bulto (kg)</label>
            <input
              type="number"
              min={1}
              value={boxKg}
              onChange={(e) => setBoxKg(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-precision font-semibold"
            />
          </div>
        </div>

        {/* 4-Stage Tactile Freshness Selector */}
        <div className="space-y-2">
          <label className="font-bold text-[#181614] block">Estado de Frescura</label>
          <div className="grid grid-cols-2 gap-2">
            {(['prime', 'punto', 'maduro', 'rescate'] as FreshStatus[]).map((st) => {
              const meta = FRESH_META[st];
              const active = status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                    active ? `${meta.pillCls} ring-2 ring-[#181614]/15 font-bold` : 'bg-white border-[#E5E0D8] text-[#5C5750]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: meta.dotColor }} />
                  <div>
                    <div className="text-xs font-bold leading-tight">{meta.short}</div>
                    <div className="text-[11px] opacity-80">{meta.hoursHint}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* IVA & Contract Lock */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#5C5750]">IVA SAT:</span>
            <button
              type="button"
              onClick={() => setIva(0)}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${iva === 0 ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'}`}
            >
              0% Fresco
            </button>
            <button
              type="button"
              onClick={() => setIva(0.16)}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${iva > 0 ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'}`}
            >
              16% Preparado
            </button>
          </div>

          <label className="inline-flex items-center gap-2 font-semibold text-[#181614] cursor-pointer">
            <input
              type="checkbox"
              checked={contractLocked}
              onChange={(e) => setContractLocked(e.target.checked)}
              className="accent-[#1C5E3A] w-4 h-4"
            />
            <Lock className="w-3.5 h-3.5 text-[#5C5750]" /> Proteger precio contrato VIP
          </label>
        </div>
      </form>
    </DrawerShell>
  );
};

// =============================================================================
// 2. QUICK DAILY PRICE BOARD DRAWER (Cambiar Precios en 1 Clic)
// =============================================================================
export const QuickPriceDrawer: React.FC<{
  open: boolean;
  profile: ProfileData;
  onClose: () => void;
  onSetPrice: (productId: string, newPrice: number) => void;
  onBulkAction: (action: 'discount_maduro' | 'match_sniim' | 'up_5_frutas') => void;
  onBroadcast: () => void;
}> = ({ open, profile, onClose, onSetPrice, onBulkAction, onBroadcast }) => {
  const [filter, setFilter] = useState('');

  const items = profile.products.filter(
    (p) => !filter.trim() || p.name.toLowerCase().includes(filter.toLowerCase()) || p.sku.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <DrawerShell
      open={open}
      title="Cambiar Precios del Día"
      subtitle="Edita directo cualquier precio o aplica ajustes masivos. Actualiza Caja y Tienda al instante."
      onClose={onClose}
      footer={
        <>
          <button onClick={onBroadcast} className="px-4 py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
            Enviar lista WhatsApp
          </button>
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer">
            Listo
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Buscar aguacate, jitomate, charola..."
          className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm"
        />

        {/* Bulk Dawn Price Rules */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => onBulkAction('discount_maduro')}
            className="px-3 py-1.5 rounded-lg bg-[#FDEEE9] text-[#B03A1A] border border-[#F4C7B8] text-xs font-bold cursor-pointer flex items-center gap-1"
          >
            <ArrowDownRight className="w-3.5 h-3.5" /> -20% a Maduro/Rescate
          </button>
          <button
            onClick={() => onBulkAction('match_sniim')}
            className="px-3 py-1.5 rounded-lg bg-[#E7F3EC] text-[#1C5E3A] border border-[#C4DFCE] text-xs font-bold cursor-pointer"
          >
            Igualar Referencia SNIIM
          </button>
          <button
            onClick={() => onBulkAction('up_5_frutas')}
            className="px-3 py-1.5 rounded-lg bg-[#EFECE5] text-[#181614] border border-[#D8D2C8] text-xs font-bold cursor-pointer"
          >
            +5% Frutas
          </button>
        </div>

        {/* All Products Including Prepared */}
        <div className="space-y-2.5">
          {items.map((p) => {
            const margin = p.price > 0 ? (((p.price - p.cost) / p.price) * 100).toFixed(0) : '0';
            const meta = FRESH_META[p.status];
            return (
              <div key={p.id} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E5E0D8]" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#181614] truncate">{p.name}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#5C5750] font-precision mt-0.5">
                      <span>Costo {fmtShort(p.cost)}</span>
                      {p.sniim > 0 && <span>· SNIIM {fmtShort(p.sniim)}</span>}
                      <span className={`font-bold ${Number(margin) <= 0 ? 'text-[#B42318]' : 'text-[#1C5E3A]'}`}>
                        ({margin}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onSetPrice(p.id, Math.max(1, p.price - 1))}
                    className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs font-precision text-[#5C5750]">$</span>
                    <input
                      type="number"
                      step="0.5"
                      value={p.price}
                      onChange={(e) => onSetPrice(p.id, Math.max(1, parseFloat(e.target.value) || 1))}
                      className="w-20 pl-5 pr-1.5 py-1.5 rounded-lg bg-white border border-[#D8D2C8] font-precision text-sm font-bold text-right text-[#181614]"
                    />
                  </div>
                  <button
                    onClick={() => onSetPrice(p.id, p.price + 1)}
                    className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DrawerShell>
  );
};

// =============================================================================
// 3. FRESHNESS CONTROL DRAWER (Semáforo de Frescura 4 Etapas)
// =============================================================================
export const FreshnessDrawer: React.FC<{
  open: boolean;
  profile: ProfileData;
  onClose: () => void;
  onUpdateFreshness: (productId: string, status: FreshStatus, applySuggestedDiscount?: boolean) => void;
}> = ({ open, profile, onClose, onUpdateFreshness }) => {
  const ordered = [...profile.products].sort((a, b) => {
    const rank: Record<FreshStatus, number> = { rescate: 0, maduro: 1, punto: 2, prime: 3 };
    return rank[a.status] - rank[b.status];
  });

  return (
    <DrawerShell
      open={open}
      title="Semáforo de Frescura en Vivo"
      subtitle="Cambia la maduración en 1 toque. Al bajar a Maduro o Rescate puedes aplicar descuento automático."
      onClose={onClose}
      footer={
        <button onClick={onClose} className="px-5 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer">
          Cerrar
        </button>
      }
    >
      <div className="space-y-3">
        {ordered.map((p) => {
          const zone = profile.storageZones.find((z) => z.id === p.storageZoneId);
          return (
            <div key={p.id} className="rounded-2xl bg-[#F7F5F0] border border-[#E5E0D8] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={p.image} alt={p.name} className="w-11 h-11 rounded-xl object-cover border border-[#E5E0D8]" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#181614] truncate">{p.name}</div>
                    <div className="text-xs text-[#5C5750]">
                      {zone?.name || 'Bodega'} · <strong className="font-precision text-[#1C5E3A]">{fmtMoney(p.price)}/{p.unit}</strong>
                    </div>
                  </div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0 ${FRESH_META[p.status].pillCls}`}>
                  {FRESH_META[p.status].short}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(['prime', 'punto', 'maduro', 'rescate'] as FreshStatus[]).map((st) => {
                  const m = FRESH_META[st];
                  const active = p.status === st;
                  return (
                    <button
                      key={st}
                      onClick={() => onUpdateFreshness(p.id, st, false)}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer text-center ${
                        active ? `${m.pillCls} ring-1 ring-[#181614]/20` : 'bg-white border-[#E5E0D8] text-[#5C5750] hover:text-[#181614]'
                      }`}
                    >
                      {m.short}
                    </button>
                  );
                })}
              </div>

              {(p.status === 'maduro' || p.status === 'rescate') && (
                <button
                  onClick={() => onUpdateFreshness(p.id, p.status, true)}
                  className="w-full py-2 rounded-xl bg-[#B03A1A] hover:bg-[#922F14] text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Bajar precio -20% ({fmtMoney(Math.max(p.cost, Math.round(p.price * 0.8)))}) para desplazar hoy
                </button>
              )}
            </div>
          );
        })}
      </div>
    </DrawerShell>
  );
};

// =============================================================================
// 4. CLIENT CREATE / EDIT DRAWER (+ Nuevo Cliente)
// =============================================================================
export const ClientFormDrawer: React.FC<{
  open: boolean;
  editingClient: Client | null;
  profile: ProfileData;
  mode: BusinessMode;
  onClose: () => void;
  onSave: (client: Omit<Client, 'id' | 'balance' | 'overdueDays' | 'tarasOut' | 'score'>, existingId?: string) => void;
}> = ({ open, editingClient, profile, mode, onClose, onSave }) => {
  const isRetail = mode === 'verduleria';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [segment, setSegment] = useState(isRetail ? 'Fonda / Cuenta Semanal' : 'Restaurante VIP');
  const [priceFactor, setPriceFactor] = useState(1.0);
  const [creditLimit, setCreditLimit] = useState(isRetail ? 4000 : 25000);
  const [crateLimit, setCrateLimit] = useState(isRetail ? 0 : 25);
  const [paymentTermsDays, setPaymentTermsDays] = useState(isRetail ? 7 : 15);
  const [deliveryZoneId, setDeliveryZoneId] = useState(profile.deliveryZones[0]?.id || '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingClient) {
      setName(editingClient.name);
      setPhone(editingClient.phone);
      setSegment(editingClient.segment);
      setPriceFactor(editingClient.priceFactor);
      setCreditLimit(editingClient.creditLimit);
      setCrateLimit(editingClient.crateLimit);
      setPaymentTermsDays(editingClient.paymentTermsDays);
      setDeliveryZoneId(editingClient.deliveryZoneId);
      setDeliveryAddress(editingClient.deliveryAddress);
      setNotes(editingClient.notes || '');
    } else {
      setName('');
      setPhone('33-');
      setSegment(isRetail ? 'Vecina Frecuente / Domicilio' : 'Restaurante / Taquería');
      setPriceFactor(1.0);
      setCreditLimit(isRetail ? 3000 : 20000);
      setCrateLimit(isRetail ? 0 : 20);
      setPaymentTermsDays(isRetail ? 7 : 15);
      setDeliveryZoneId(profile.deliveryZones[0]?.id || '');
      setDeliveryAddress('');
      setNotes('');
    }
  }, [open, editingClient, isRetail, profile.deliveryZones]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        name: name.trim(),
        phone: phone.trim(),
        segment: segment.trim(),
        priceFactor,
        hasContractPricing: priceFactor <= 0.96,
        creditLimit: Math.max(0, Number(creditLimit) || 0),
        crateLimit: Math.max(0, Number(crateLimit) || 0),
        paymentTermsDays: Math.max(0, Number(paymentTermsDays) || 0),
        deliveryZoneId,
        deliveryAddress: deliveryAddress.trim() || 'Entrega en zona asignada',
        notes: notes.trim(),
      },
      editingClient?.id
    );
    onClose();
  };

  return (
    <DrawerShell
      open={open}
      title={editingClient ? `Editar Cliente: ${editingClient.name}` : 'Dar de Alta Nuevo Cliente'}
      subtitle="Queda disponible al instante en Caja, Pedidos WhatsApp y Tienda Online."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            form="client-drawer-form"
            className="px-5 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" /> {editingClient ? 'Guardar cliente' : 'Registrar cliente'}
          </button>
        </>
      }
    >
      <form id="client-drawer-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="space-y-1">
          <label className="font-bold text-[#5C5750] block">Nombre del negocio o persona *</label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Taquería Los Altos / Sra. Elena Ruiz"
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm font-semibold"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">WhatsApp / Teléfono</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-precision"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Tipo / Tarifa</label>
            <select
              value={String(priceFactor)}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setPriceFactor(v);
                setSegment(v < 1 ? 'Mayorista / VIP (-5%)' : v > 1 ? 'Público (+5%)' : 'Lista Estándar');
              }}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-semibold"
            >
              <option value="0.95">Mayorista / VIP (-5%)</option>
              <option value="1">Tarifa Lista (0%)</option>
              <option value="1.05">Mostrador / Menudeo (+5%)</option>
            </select>
          </div>
        </div>

        {/* ZONE / ROUTE ASSIGNMENT */}
        <div className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 space-y-3">
          <div className="font-bold text-[#1C5E3A] flex items-center gap-1.5">
            <MapPin className="w-4 h-4" /> Zona y Ruta de Entrega
          </div>
          <select
            value={deliveryZoneId}
            onChange={(e) => setDeliveryZoneId(e.target.value)}
            className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2.5 text-sm font-semibold text-[#181614]"
          >
            {profile.deliveryZones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name} · Envío {z.fee === 0 ? 'Gratis' : fmtShort(z.fee)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Dirección exacta o punto de entrega (ej. Calle Hidalgo 420)"
            className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm text-[#181614]"
          />
        </div>

        {/* CREDIT & CRATE LIMITS */}
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Límite Crédito ($)</label>
            <input
              type="number"
              step="500"
              value={creditLimit}
              onChange={(e) => setCreditLimit(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Plazo (días)</label>
            <input
              type="number"
              value={paymentTermsDays}
              onChange={(e) => setPaymentTermsDays(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Tope Taras</label>
            <input
              type="number"
              value={crateLimit}
              onChange={(e) => setCrateLimit(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="font-bold text-[#5C5750] block">Notas de surtido (opcional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Prefiere aguacate firme, entregar por puerta lateral..."
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm"
          />
        </div>
      </form>
    </DrawerShell>
  );
};

// =============================================================================
// 5. RECEIVE CARGO / TRUCKLOAD DRAWER (+ Recibir Cargamento)
// =============================================================================
export const ReceiveCargoDrawer: React.FC<{
  open: boolean;
  profile: ProfileData;
  mode: BusinessMode;
  onClose: () => void;
  onReceive: (payload: {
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
  }) => void;
}> = ({ open, profile, mode, onClose, onReceive }) => {
  const isRetail = mode === 'verduleria';
  const [productId, setProductId] = useState(profile.products[0]?.id || '');
  const [origin, setOrigin] = useState(isRetail ? 'Central de Abastos 04:30 AM' : 'Uruapan, Michoacán · Productor Directo');
  const [isConsignment, setIsConsignment] = useState(!isRetail);
  const [commissionPct, setCommissionPct] = useState(10);
  const [boxes, setBoxes] = useState(isRetail ? 4 : 80);
  const [kgPerBox, setKgPerBox] = useState(20);
  const [buyCostPerKg, setBuyCostPerKg] = useState(19);
  const [freightCost, setFreightCost] = useState(isRetail ? 150 : 4500);
  const [handlingCost, setHandlingCost] = useState(isRetail ? 0 : 900);
  const [storageZoneId, setStorageZoneId] = useState(profile.storageZones[0]?.id || '');
  const [status, setStatus] = useState<FreshStatus>('prime');
  const [growerTaras, setGrowerTaras] = useState(isRetail ? 0 : 40);

  useEffect(() => {
    if (!open) return;
    const p = profile.products.find((pr) => pr.id === productId) || profile.products[0];
    if (p) {
      setProductId(p.id);
      setKgPerBox(p.boxKg);
      setBuyCostPerKg(p.cost);
      setStorageZoneId(p.storageZoneId);
    }
  }, [open, profile.products]);

  const totalKg = Math.max(1, boxes * kgPerBox);
  const landedCostKg = buyCostPerKg + (freightCost + handlingCost) / totalKg;
  const selectedProd = profile.products.find((p) => p.id === productId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onReceive({
      productId,
      origin,
      isConsignment: !isRetail && isConsignment,
      commissionPct,
      boxes,
      kgPerBox,
      buyCostPerKg,
      freightCost,
      handlingCost,
      storageZoneId,
      status,
      growerTaras: isRetail ? 0 : growerTaras,
    });
    onClose();
  };

  return (
    <DrawerShell
      open={open}
      title={isRetail ? 'Registrar Compra de la Central' : 'Recibir Nuevo Cargamento / Camión'}
      subtitle="Suma inventario al instante, prorratea flete y maniobras y asigna zona y frescura."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            form="cargo-drawer-form"
            className="px-5 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer flex items-center gap-1.5"
          >
            <PackagePlus className="w-4 h-4" /> Ingresar {totalKg.toLocaleString('es-MX')} kg
          </button>
        </>
      }
    >
      <form id="cargo-drawer-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="space-y-1">
          <label className="font-bold text-[#5C5750] block">Producto que llega</label>
          <select
            value={productId}
            onChange={(e) => {
              const id = e.target.value;
              setProductId(id);
              const p = profile.products.find((pr) => pr.id === id);
              if (p) {
                setKgPerBox(p.boxKg);
                setBuyCostPerKg(p.cost);
                setStorageZoneId(p.storageZoneId);
              }
            }}
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-bold"
          >
            {profile.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Venta actual: {fmtMoney(p.price)}/{p.unit})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="font-bold text-[#5C5750] block">Proveedor / Origen del camión</label>
          <input
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm"
          />
        </div>

        {!isRetail && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsConsignment(false)}
              className={`py-2.5 px-3 rounded-xl border font-bold cursor-pointer ${
                !isConsignment ? 'bg-[#1C5E3A] text-white border-[#1C5E3A]' : 'bg-white border-[#E5E0D8] text-[#5C5750]'
              }`}
            >
              Compra Firme
            </button>
            <button
              type="button"
              onClick={() => setIsConsignment(true)}
              className={`py-2.5 px-3 rounded-xl border font-bold cursor-pointer ${
                isConsignment ? 'bg-[#1C5E3A] text-white border-[#1C5E3A]' : 'bg-white border-[#E5E0D8] text-[#5C5750]'
              }`}
            >
              A Consignación ({commissionPct}%)
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Cajas / Bultos</label>
            <input
              type="number"
              min={1}
              value={boxes}
              onChange={(e) => setBoxes(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Kg por caja</label>
            <input
              type="number"
              min={1}
              value={kgPerBox}
              onChange={(e) => setKgPerBox(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Costo base /kg</label>
            <input
              type="number"
              step="0.5"
              value={buyCostPerKg}
              onChange={(e) => setBuyCostPerKg(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Flete ($)</label>
            <input
              type="number"
              value={freightCost}
              onChange={(e) => setFreightCost(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Maniobras / Descarga ($)</label>
            <input
              type="number"
              value={handlingCost}
              onChange={(e) => setHandlingCost(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
        </div>

        {/* Landed Cost Preview */}
        <div className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-[#1C5E3A]">Costo real puesto en bodega</div>
            <div className="text-[11px] text-[#28593E]">
              Total a ingresar: <strong>{totalKg.toLocaleString('es-MX')} kg</strong> ({boxes} cajas)
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-precision font-bold text-[#1C5E3A]">{fmtMoney(landedCostKg)}/kg</div>
            {selectedProd && (
              <div className="text-[11px] font-precision text-[#28593E]">
                Venta actual: {fmtMoney(selectedProd.price)}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Zona destino</label>
            <select
              value={storageZoneId}
              onChange={(e) => setStorageZoneId(e.target.value)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-semibold"
            >
              {profile.storageZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} ({z.tempC}°C)
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Frescura de llegada</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as FreshStatus)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2.5 text-sm font-semibold"
            >
              <option value="prime">Recién llegado (Prime)</option>
              <option value="punto">En su punto</option>
              <option value="maduro">Maduro hoy</option>
            </select>
          </div>
        </div>

        {!isRetail && (
          <div className="space-y-1">
            <label className="font-bold text-[#5C5750] block">Taras del productor recibidas (opcional)</label>
            <input
              type="number"
              min={0}
              value={growerTaras}
              onChange={(e) => setGrowerTaras(Number(e.target.value))}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-sm font-precision font-bold"
            />
          </div>
        )}
      </form>
    </DrawerShell>
  );
};

// =============================================================================
// 6. ZONES MANAGER DRAWER (Zonas de Almacén + Rutas de Reparto)
// =============================================================================
export const ZonesDrawer: React.FC<{
  open: boolean;
  profile: ProfileData;
  onClose: () => void;
  onAddStorageZone: (z: Omit<StorageZone, 'id'>) => void;
  onAddDeliveryZone: (z: Omit<DeliveryZone, 'id'>) => void;
}> = ({ open, profile, onClose, onAddStorageZone, onAddDeliveryZone }) => {
  const [tab, setTab] = useState<'storage' | 'delivery'>('storage');
  const [sName, setSName] = useState('');
  const [sTemp, setSTemp] = useState(4);
  const [sCap, setSCap] = useState(2500);

  const [dName, setDName] = useState('');
  const [dColonias, setDColonias] = useState('');
  const [dFee, setDFee] = useState(35);
  const [dDriver, setDDriver] = useState('Repartidor Turno #2');

  return (
    <DrawerShell
      open={open}
      title="Zonas de Bodega y Rutas de Reparto"
      subtitle="Organiza dónde se guarda lo fresco y qué tarifa/chofer corresponde a cada colonia."
      onClose={onClose}
      footer={
        <button onClick={onClose} className="px-5 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer">
          Listo
        </button>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EFECE5]">
          <button
            onClick={() => setTab('storage')}
            className={`py-2 rounded-lg font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'storage' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
            }`}
          >
            <Thermometer className="w-3.5 h-3.5" /> Zonas de Almacén ({profile.storageZones.length})
          </button>
          <button
            onClick={() => setTab('delivery')}
            className={`py-2 rounded-lg font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'delivery' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
            }`}
          >
            <Truck className="w-3.5 h-3.5" /> Rutas de Reparto ({profile.deliveryZones.length})
          </button>
        </div>

        {tab === 'storage' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              {profile.storageZones.map((z) => {
                const prodCount = profile.products.filter((p) => p.storageZoneId === z.id).length;
                return (
                  <div key={z.id} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-[#181614]">{z.name}</div>
                      <div className="text-xs text-[#5C5750] font-precision mt-0.5">
                        {z.tempC}°C · {z.humidity}% HR · Cap. {z.capacityKg.toLocaleString('es-MX')} kg
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#E5E0D8] font-bold text-[#1C5E3A]">
                      {prodCount} productos
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 space-y-3">
              <div className="font-bold text-[#1C5E3A]">+ Agregar Zona de Almacén / Cámara</div>
              <input
                type="text"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="Ej. Cámara Fría #2 (Berries y Hojas)"
                className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-[#28593E] block mb-1">Temp. meta (°C)</label>
                  <input
                    type="number"
                    value={sTemp}
                    onChange={(e) => setSTemp(Number(e.target.value))}
                    className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm font-precision font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#28593E] block mb-1">Capacidad (kg)</label>
                  <input
                    type="number"
                    value={sCap}
                    onChange={(e) => setSCap(Number(e.target.value))}
                    className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm font-precision font-bold"
                  />
                </div>
              </div>
              <button
                onClick={() => {
                  if (!sName.trim()) return;
                  onAddStorageZone({ name: sName.trim(), kind: sTemp <= 8 ? 'fria' : 'anden', tempC: sTemp, humidity: 88, capacityKg: sCap });
                  setSName('');
                }}
                className="w-full py-2.5 rounded-xl keycap-primary font-bold cursor-pointer"
              >
                Guardar Zona de Almacén
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              {profile.deliveryZones.map((z) => (
                <div key={z.id} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#181614]">{z.name}</span>
                    <span className="font-precision font-bold text-[#1C5E3A]">
                      {z.fee === 0 ? 'Envío gratis' : `Envío ${fmtShort(z.fee)}`}
                    </span>
                  </div>
                  <div className="text-xs text-[#5C5750]">{z.colonias}</div>
                  <div className="text-[11px] text-[#5C5750] font-precision">
                    Chofer: {z.driver} · Corte {z.cutoffTime}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 space-y-3">
              <div className="font-bold text-[#1C5E3A]">+ Agregar Nueva Ruta / Zona de Reparto</div>
              <input
                type="text"
                value={dName}
                onChange={(e) => setDName(e.target.value)}
                placeholder="Ej. Ruta Zapopan Sur · 6:00 AM"
                className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={dColonias}
                onChange={(e) => setDColonias(e.target.value)}
                placeholder="Colonias cubiertas (ej. Chapalita, Ciudad del Sol)"
                className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-[#28593E] block mb-1">Costo envío ($)</label>
                  <input
                    type="number"
                    value={dFee}
                    onChange={(e) => setDFee(Number(e.target.value))}
                    className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm font-precision font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#28593E] block mb-1">Chofer / Unidad</label>
                  <input
                    type="text"
                    value={dDriver}
                    onChange={(e) => setDDriver(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                onClick={() => {
                  if (!dName.trim()) return;
                  onAddDeliveryZone({
                    name: dName.trim(),
                    colonias: dColonias.trim() || 'Zona personalizada',
                    fee: dFee,
                    freeOver: 1200,
                    cutoffTime: '10:00 PM',
                    driver: dDriver.trim(),
                  });
                  setDName('');
                  setDColonias('');
                }}
                className="w-full py-2.5 rounded-xl keycap-primary font-bold cursor-pointer"
              >
                Guardar Ruta de Reparto
              </button>
            </div>
          </div>
        )}
      </div>
    </DrawerShell>
  );
};

// =============================================================================
// 7. OWNER PIN AUTHORIZATION MODAL (PIN real: 1234)
// =============================================================================
export const PinAuthModal: React.FC<{
  open: boolean;
  reason: string;
  onCancel: () => void;
  onAuthorized: () => void;
}> = ({ open, reason, onCancel, onAuthorized }) => {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setErr(false);
    }
  }, [open]);

  if (!open) return null;

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === OWNER_DEMO_PIN) {
      onAuthorized();
    } else {
      setErr(true);
    }
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <form onSubmit={verify} className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#991B1B] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#181614]">Autorización del Dueño</h3>
            <p className="text-xs text-[#5C5750] mt-0.5">{reason}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#5C5750] block">Ingresa PIN de supervisor (demo: 1234)</label>
          <input
            type="password"
            maxLength={4}
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setErr(false);
            }}
            placeholder="••••"
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-4 py-3 text-center text-2xl font-precision tracking-[0.4em] font-bold"
          />
          {err && <div className="text-xs font-bold text-[#B42318]">PIN incorrecto. Usa 1234 para autorizar en demo.</div>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onCancel} className="py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
            Cancelar
          </button>
          <button type="submit" className="py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer">
            Autorizar operación
          </button>
        </div>
      </form>
    </div>
  );
};

// =============================================================================
// 8. SHRINKAGE MODAL WITH EXACT QTY & REASON (Merma Real)
// =============================================================================
export const ShrinkReasonModal: React.FC<{
  lot: Lot | null;
  maxRemaining: number;
  onCancel: () => void;
  onConfirm: (lotId: string, qty: number, reason: string) => void;
}> = ({ lot, maxRemaining, onCancel, onConfirm }) => {
  const [qty, setQty] = useState(5);
  const [reason, setReason] = useState('Sobremaduración');

  useEffect(() => {
    if (lot) {
      setQty(Math.min(maxRemaining, lot.unitLabel ? 2 : 5));
      setReason('Sobremaduración');
    }
  }, [lot, maxRemaining]);

  if (!lot) return null;

  const reasons = ['Sobremaduración', 'Golpe de flete / descarga', 'Deshidratación / peso', 'Pelado / limpieza'];

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FDF5E6] text-[#8A4B08] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#181614]">Registrar Merma · {lot.id}</h3>
              <p className="text-xs text-[#5C5750]">{lot.productName} (Quedan {maxRemaining} {lot.unitLabel || 'kg'})</p>
            </div>
          </div>
          <button onClick={onCancel} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <label className="font-bold text-[#5C5750] block">Cantidad exacta ({lot.unitLabel || 'kg'})</label>
          <input
            type="number"
            min={0.5}
            max={maxRemaining}
            step={0.5}
            value={qty}
            onChange={(e) => setQty(Math.min(maxRemaining, Math.max(0.5, parseFloat(e.target.value) || 0.5)))}
            className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-lg font-precision font-bold"
          />
        </div>

        <div className="space-y-2 text-xs">
          <label className="font-bold text-[#5C5750] block">Motivo de la merma</label>
          <div className="grid grid-cols-2 gap-2">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`p-2.5 rounded-xl border font-bold text-left cursor-pointer ${
                  reason === r ? 'bg-[#1C5E3A] text-white border-[#1C5E3A]' : 'bg-[#F7F5F0] border-[#E5E0D8] text-[#181614]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button onClick={onCancel} className="py-2.5 rounded-xl keycap text-xs font-bold cursor-pointer">
            Cancelar
          </button>
          <button
            onClick={() => onConfirm(lot.id, qty, reason)}
            className="py-2.5 rounded-xl bg-[#B03A1A] hover:bg-[#922F14] text-white text-xs font-bold cursor-pointer"
          >
            Guardar merma con foto
          </button>
        </div>
      </div>
    </div>
  );
};

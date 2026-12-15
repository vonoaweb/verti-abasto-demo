import React, { useState } from 'react';
import {
  Box,
  CreditCard,
  Edit3,
  MapPin,
  Plus,
  Send,
  Thermometer,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import { BusinessMode, Client, ProfileData } from '../types';
import { TARA_DEPOSIT_MXN } from '../data/initialData';
import { fmtMoney, fmtShort } from '../utils/format';

interface ClientsZonesViewProps {
  mode: BusinessMode;
  profile: ProfileData;
  onOpenNewClient: () => void;
  onEditClient: (c: Client) => void;
  onOpenZonesDrawer: () => void;
  onRegisterPayment: (clientId: string, amount: number, method: string) => void;
  onReturnTaras: (clientId: string, qty: number) => void;
  onReconcileCarriers: () => void;
  onSendCollection: (clientId: string) => void;
}

export const ClientsZonesView: React.FC<ClientsZonesViewProps> = ({
  mode,
  profile,
  onOpenNewClient,
  onEditClient,
  onOpenZonesDrawer,
  onRegisterPayment,
  onReturnTaras,
  onReconcileCarriers,
  onSendCollection,
}) => {
  const isRetail = mode === 'verduleria';
  const [tab, setTab] = useState<'clients' | 'storage' | 'delivery'>('clients');
  const [routeFilter, setRouteFilter] = useState<string>('ALL');
  const [payingClient, setPayingClient] = useState<Client | null>(null);
  const [payAmount, setPayAmount] = useState<number>(1000);
  const [payMethod, setPayMethod] = useState<'Efectivo' | 'SPEI'>('SPEI');

  // Show ALL named clients (including contado/domicilio like Sra. Patricia!)
  const realClients = profile.clients.filter((c) => c.id !== 'c0' && c.id !== 'vc0');
  const visibleClients = realClients.filter((c) => routeFilter === 'ALL' || c.deliveryZoneId === routeFilter);

  const openPaymentModal = (c: Client) => {
    setPayingClient(c);
    setPayAmount(Math.min(c.balance, isRetail ? 500 : 2000));
    setPayMethod('SPEI');
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="card-elevated rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#181614]">Clientes, Rutas y Zonas</h2>
          <p className="text-xs sm:text-sm text-[#5C5750] mt-0.5">
            Da de alta clientes, asigna su zona/ruta de entrega, controla abonos, taras prestadas y cámaras frías.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={onOpenZonesDrawer} className="px-4 py-2.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <MapPin className="w-3.5 h-3.5" /> + Nueva Zona / Ruta
          </button>
          <button onClick={onOpenNewClient} className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <UserPlus className="w-4 h-4" /> Nuevo Cliente
          </button>
        </div>
      </div>

      {/* 4-PARTY TARAS STRIP IN BODEGA MODE */}
      {!isRetail && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="card-elevated rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#5C5750]">Taras en Bodega</div>
            <div className="font-display text-2xl font-extrabold text-[#181614] tabular mt-1">{profile.tarasWarehouse} cajas</div>
          </div>
          <div className="card-elevated rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#5C5750]">Con Clientes</div>
            <div className="font-display text-2xl font-extrabold text-[#8A4B08] tabular mt-1">
              {realClients.reduce((s, c) => s + c.tarasOut, 0)} cajas
            </div>
            <div className="text-xs font-precision text-[#8A4B08]">
              {fmtShort(realClients.reduce((s, c) => s + c.tarasOut, 0) * TARA_DEPOSIT_MXN)} en plástico
            </div>
          </div>
          <div className="card-elevated rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#5C5750]">Con Productores</div>
            <div className="font-display text-2xl font-extrabold text-[#181614] tabular mt-1">{profile.tarasGrowers} cajas</div>
          </div>
          <div className="card-elevated rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-[#5C5750]">Con Fleteros</div>
              <div className="font-display text-2xl font-extrabold text-[#1C5E3A] tabular mt-1">{profile.tarasCarriers} cajas</div>
            </div>
            <button onClick={onReconcileCarriers} className="text-xs font-bold text-[#1C5E3A] hover:underline text-left mt-1 cursor-pointer">
              + Recibir 8 cajas de fletero
            </button>
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1 text-xs">
          {[
            { id: 'clients', label: `Todos los Clientes (${realClients.length})` },
            { id: 'storage', label: `Zonas de Almacén (${profile.storageZones.length})` },
            { id: 'delivery', label: `Rutas de Reparto (${profile.deliveryZones.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg font-bold cursor-pointer ${
                tab === t.id ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'clients' && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#5C5750] font-semibold">Ruta:</span>
            <button
              onClick={() => setRouteFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${routeFilter === 'ALL' ? 'bg-[#181614] text-white' : 'bg-white border border-[#E5E0D8]'}`}
            >
              Todas
            </button>
            {profile.deliveryZones.map((z) => (
              <button
                key={z.id}
                onClick={() => setRouteFilter(z.id)}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${routeFilter === z.id ? 'bg-[#1C5E3A] text-white' : 'bg-white border border-[#E5E0D8]'}`}
              >
                {z.name.split('·')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* CLIENTS DIRECTORY */}
      {tab === 'clients' && (
        <div className="space-y-3">
          {visibleClients.map((c) => {
            const zone = profile.deliveryZones.find((z) => z.id === c.deliveryZoneId);
            const flagged = c.creditLimit > 0 && (c.overdueDays >= 15 || c.balance >= c.creditLimit);
            const retQty = Math.min(5, c.tarasOut);

            return (
              <div
                key={c.id}
                className={`rounded-2xl p-4 border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  flagged ? 'bg-[#FEF2F2] border-[#FECACA]' : 'card-elevated'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold text-[#181614]">{c.name}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFECE5] text-[#181614] text-[11px] font-bold">
                      {c.segment}
                    </span>
                    {zone && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E7F3EC] text-[#1C5E3A] text-[11px] font-bold flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {zone.name}
                      </span>
                    )}
                    {flagged && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[11px] font-bold">
                        {c.overdueDays >= 15 ? `${c.overdueDays}d atraso` : 'Límite agotado'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#5C5750] flex flex-wrap gap-3">
                    <span>WhatsApp: {c.phone || 'Sin teléfono'}</span>
                    <span>· {c.deliveryAddress}</span>
                    {c.score > 0 && <span>· Puntualidad: <strong>{c.score}/100</strong></span>}
                  </div>
                  {c.notes && <div className="text-xs text-[#1C5E3A] italic">Nota: {c.notes}</div>}
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  {c.creditLimit > 0 && (
                    <div>
                      <div className="text-[11px] text-[#5C5750]">Saldo pesos</div>
                      <div className="font-precision text-base font-bold text-[#181614]">
                        {fmtShort(c.balance)} <span className="text-[11px] font-normal text-[#5C5750]">/ {fmtShort(c.creditLimit)}</span>
                      </div>
                    </div>
                  )}
                  {!isRetail && (
                    <div>
                      <div className="text-[11px] text-[#5C5750]">Taras prestadas</div>
                      <div className="font-precision text-base font-bold text-[#8A4B08]">
                        {c.tarasOut} <span className="text-[11px] font-normal">/ tope {c.crateLimit}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => onEditClient(c)} className="px-2.5 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1 cursor-pointer">
                      <Edit3 className="w-3.5 h-3.5" /> Editar
                    </button>
                    {c.balance > 0 && (
                      <button
                        onClick={() => openPaymentModal(c)}
                        className="px-3 py-2 rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] text-[#1C5E3A] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Abonar
                      </button>
                    )}
                    {!isRetail && c.tarasOut > 0 && (
                      <button
                        onClick={() => onReturnTaras(c.id, retQty)}
                        className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Box className="w-3.5 h-3.5" /> +Devolver {retQty}
                      </button>
                    )}
                    <button
                      onClick={() => onSendCollection(c.id)}
                      className="px-3 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STORAGE ZONES */}
      {tab === 'storage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profile.storageZones.map((z) => {
            const prods = profile.products.filter((p) => p.storageZoneId === z.id);
            return (
              <div key={z.id} className="card-elevated rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#E7F3EC] text-[#1C5E3A] flex items-center justify-center">
                      <Thermometer className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#181614]">{z.name}</h3>
                      <div className="text-xs font-precision text-[#5C5750]">
                        {z.tempC}°C · {z.humidity}% HR · Cap. {z.capacityKg.toLocaleString('es-MX')} kg
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#EFECE5] text-xs font-bold">{prods.length} SKUs</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {prods.map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7F5F0] border border-[#E5E0D8] text-xs font-semibold">
                      <img src={p.image} alt={p.name} className="w-4 h-4 rounded-xs object-cover" /> {p.name}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DELIVERY ZONES */}
      {tab === 'delivery' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {profile.deliveryZones.map((z) => {
            const clientsCount = realClients.filter((c) => c.deliveryZoneId === z.id).length;
            return (
              <div key={z.id} className="card-elevated rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#FDEEE9] text-[#D94E28] flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#181614]">{z.name}</h3>
                    <div className="text-xs font-precision font-bold text-[#1C5E3A]">
                      {z.fee === 0 ? 'Sin costo envío' : `Envío ${fmtShort(z.fee)} (Gratis > ${fmtShort(z.freeOver)})`}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-[#5C5750]">{z.colonias}</div>
                <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-3 text-xs space-y-1 font-precision">
                  <div>Chofer: <strong>{z.driver}</strong></div>
                  <div>Corte pedidos: <strong>{z.cutoffTime}</strong> · {clientsCount} cliente(s)</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CUSTOM AMOUNT PAYMENT MODAL (ABONAR) */}
      {payingClient && (
        <div
          onClick={(e) => e.target === e.currentTarget && setPayingClient(null)}
          className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-[#E5E0D8]">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#181614]">Registrar Abono</h3>
                <p className="text-xs text-[#5C5750]">
                  {payingClient.name} · Saldo actual {fmtMoney(payingClient.balance)}
                </p>
              </div>
              <button onClick={() => setPayingClient(null)} className="w-8 h-8 rounded-lg keycap flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <label className="font-bold text-[#5C5750] block">Monto del abono ($ MXN)</label>
              <input
                type="number"
                value={payAmount}
                max={payingClient.balance}
                min={1}
                onChange={(e) => setPayAmount(Math.min(payingClient.balance, Math.max(0, parseFloat(e.target.value) || 0)))}
                className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-xl font-precision font-bold"
              />
              <div className="flex gap-1.5">
                {[500, 1000, 5000, payingClient.balance].map((amt, idx) => (
                  <button
                    key={idx}
                    onClick={() => setPayAmount(Math.min(payingClient.balance, amt))}
                    className="px-2.5 py-1 rounded-lg keycap font-precision font-bold cursor-pointer"
                  >
                    {idx === 3 ? 'Liquidar' : fmtShort(amt)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {(['SPEI', 'Efectivo'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setPayMethod(m)}
                  className={`py-2 rounded-xl font-bold cursor-pointer ${payMethod === m ? 'bg-[#1C5E3A] text-white' : 'keycap'}`}
                >
                  {m}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                if (payAmount > 0) onRegisterPayment(payingClient.id, payAmount, payMethod);
                setPayingClient(null);
              }}
              className="w-full py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer"
            >
              Confirmar abono de {fmtMoney(payAmount)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

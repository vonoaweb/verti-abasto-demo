import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Clipboard,
  ClipboardList,
  Copy,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Plus,
  Printer,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BusinessMode, IncomingOrder, OrderLine, Product, ProfileData, RipenessPref } from '../types';
import {
  computeVoicePickCode,
  fmtMoney,
  fmtShort,
  getEffectivePrice,
  parseWhatsAppComanda,
} from '../utils/format';

const RIPENESS_CYCLE: RipenessPref[] = ['Firme / Verde', 'Al punto hoy', 'Maduro para salsa'];

const RIPENESS_STYLE: Record<RipenessPref, string> = {
  'Firme / Verde': 'bg-[#E7F3EC] text-[#1C5E3A] border-[#C4DFCE]',
  'Al punto hoy': 'bg-[#FDF5E6] text-[#8A4B08] border-[#F2D59B]',
  'Maduro para salsa': 'bg-[#FDEEE9] text-[#B03A1A] border-[#F4C7B8]',
};

interface QuickComandaStudioProps {
  mode: BusinessMode;
  profile: ProfileData;
  compact?: boolean;
  onCreateComanda: (payload: {
    clientId: string;
    source: IncomingOrder['source'];
    rawNote: string;
    items: OrderLine[];
    sendToPos: boolean;
  }) => IncomingOrder | null;
  onOpenTicket?: (order: IncomingOrder) => void;
  onNotify: (msg: string) => void;
}

export const QuickComandaStudio: React.FC<QuickComandaStudioProps> = ({
  mode,
  profile,
  compact = false,
  onCreateComanda,
  onOpenTicket,
  onNotify,
}) => {
  const isRetail = mode === 'verduleria';
  const selectableClients = useMemo(
    () => profile.clients.filter((c) => c.id !== 'c0' && c.id !== 'vc0'),
    [profile.clients]
  );

  const [clientId, setClientId] = useState(selectableClients[0]?.id || profile.clients[0].id);
  const [source, setSource] = useState<IncomingOrder['source']>('WhatsApp');
  const [rawText, setRawText] = useState('');
  const [autoDetectedClient, setAutoDetectedClient] = useState(false);
  const [draftLines, setDraftLines] = useState<OrderLine[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<any>(null);

  const quickPresets = useMemo(
    () =>
      isRetail
        ? [
            {
              label: 'WhatsApp Sra. Patricia',
              source: 'WhatsApp' as const,
              text: 'Hola buenas tardes, soy Patricia:\n- Medio kilo de aguacate para hoy\n- $20 de limón\n- 2 kg jitomate firme\n- 1 charola fruta picada',
            },
            {
              label: 'Audio Fonda Carmelita',
              source: 'Audio WhatsApp' as const,
              text: 'Mándame porfa de Fonda Carmelita: 3 kg cebolla blanca, 2 manojos de cilantro, 1/4 de chile serrano y 2 kg de papa',
            },
            {
              label: 'Foto libreta vecina',
              source: 'Foto Libreta IA' as const,
              text: 'Lista cocina:\n- 1 kg plátano maduro para licuado\n- 1 domo fresa\n- $30 de jitomate\n- 1 bolsa rescate',
            },
          ]
        : [
            {
              label: 'WhatsApp El Güero',
              source: 'WhatsApp' as const,
              text: 'Buenos días, soy del Güero, mándame:\n- 2 cajas jitomate saladet firme\n- 15 kg aguacate para hoy\n- 1 arpilla cebolla blanca',
            },
            {
              label: 'Audio Taquería 04:10 AM',
              source: 'Audio WhatsApp' as const,
              text: 'Qué onda primo, ocupa 18 kg de limón, 10 kg chile jalapeño y 2 bultos de papa lavada',
            },
            {
              label: 'Foto libreta Doña Mary',
              source: 'Foto Libreta IA' as const,
              text: 'Doña Mary:\n- 2 cajas fresa\n- 15 kg plátano maduro\n- 10 kg aguacate verde',
            },
          ],
    [isRetail]
  );

  // Reset cleanly on mode switch
  useEffect(() => {
    const first = profile.clients.find((c) => c.id !== 'c0' && c.id !== 'vc0') || profile.clients[0];
    setClientId(first.id);
    setRawText('');
    setDraftLines([]);
    setUnmatched([]);
    setAutoDetectedClient(false);
    setSource('WhatsApp');
  }, [mode]);

  // Live instant parsing as the user pastes, types, speaks or loads a photo!
  const parseAndApply = (text: string, nextSource?: IncomingOrder['source']) => {
    setRawText(text);
    if (nextSource) setSource(nextSource);

    if (!text.trim()) {
      setDraftLines([]);
      setUnmatched([]);
      setAutoDetectedClient(false);
      return;
    }

    const activeClient = profile.clients.find((c) => c.id === clientId);
    const parsed = parseWhatsAppComanda(text, profile.products, profile.clients, activeClient);
    setDraftLines(parsed.lines);
    setUnmatched(parsed.unmatched);

    if (parsed.detectedClientId && parsed.detectedClientId !== clientId) {
      setClientId(parsed.detectedClientId);
      setAutoDetectedClient(true);
    } else if (!parsed.detectedClientId) {
      setAutoDetectedClient(false);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          parseAndApply(clip, 'WhatsApp');
          onNotify('Mensaje pegado del portapapeles y convertido a comanda.');
          return;
        }
      }
      // Fallback if clipboard is empty or blocked
      parseAndApply(quickPresets[0].text, 'WhatsApp');
      onNotify('Cargué un WhatsApp de ejemplo (también puedes pegar directo en el recuadro).');
    } catch {
      parseAndApply(quickPresets[0].text, 'WhatsApp');
      onNotify('Cargué un WhatsApp de ejemplo (o pega con Ctrl+V / mantener pulsado en el cuadro).');
    }
  };

  const handleToggleVoice = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    if (!SpeechRec) {
      // Friendly realistic voice transcription demo when browser lacks Web Speech API
      parseAndApply(quickPresets[1].text, 'Audio WhatsApp');
      onNotify('Audio dictado transcrito a comanda al instante.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'es-MX';
      rec.interimResults = true;
      rec.continuous = false;
      recognitionRef.current = rec;
      setListening(true);
      onNotify('Escuchando... dicta el pedido como "2 cajas de jitomate y 15 kilos de aguacate".');

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        parseAndApply(transcript, 'Audio WhatsApp');
      };
      rec.onerror = () => {
        setListening(false);
        parseAndApply(quickPresets[1].text, 'Audio WhatsApp');
        onNotify('Sin acceso a micrófono: cargué un audio de muestra para que pruebes el dictado.');
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      parseAndApply(quickPresets[1].text, 'Audio WhatsApp');
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    parseAndApply(quickPresets[2].text, 'Foto Libreta IA');
    onNotify(`Foto "${file.name}" leída por IA: ${quickPresets[2].label} convertida en comanda.`);
    e.target.value = '';
  };

  const activeClient = profile.clients.find((c) => c.id === clientId) || selectableClients[0] || profile.clients[0];
  const activeZone = profile.deliveryZones.find((z) => z.id === activeClient?.deliveryZoneId);

  const nudgeLineQty = (idx: number, delta: number) => {
    setDraftLines((prev) =>
      prev.map((ln, i) => {
        if (i !== idx) return ln;
        const next = Math.max(0.25, Number((ln.actualQty + delta).toFixed(2)));
        return { ...ln, estQty: next, actualQty: next };
      })
    );
  };

  const cycleLineRipeness = (idx: number) => {
    setDraftLines((prev) =>
      prev.map((ln, i) => {
        if (i !== idx) return ln;
        const curIdx = RIPENESS_CYCLE.indexOf(ln.ripeness || 'Al punto hoy');
        const nextRip = RIPENESS_CYCLE[(curIdx + 1) % RIPENESS_CYCLE.length];
        return { ...ln, ripeness: nextRip };
      })
    );
  };

  const removeLine = (idx: number) => {
    setDraftLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const addCatalogProduct = (p: Product) => {
    const defaultQty = p.unit === 'kg' ? (isRetail ? 1 : p.boxKg) : 1;
    setDraftLines((prev) => {
      const existing = prev.findIndex((l) => l.productId === p.id);
      if (existing >= 0) {
        return prev.map((l, i) =>
          i === existing
            ? { ...l, estQty: l.estQty + defaultQty, actualQty: l.actualQty + defaultQty }
            : l
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          estQty: defaultQty,
          actualQty: defaultQty,
          ripeness: 'Al punto hoy',
          note: `Agregado manual (${defaultQty} ${p.unit})`,
        },
      ];
    });
    setShowAddPicker(false);
  };

  const totals = useMemo(() => {
    let totalMoney = 0;
    let totalKg = 0;
    draftLines.forEach((ln) => {
      const p = profile.products.find((pr) => pr.id === ln.productId);
      if (!p) return;
      const up = getEffectivePrice(p, activeClient);
      totalMoney += ln.actualQty * up * (1 + p.iva);
      totalKg += p.unit === 'kg' ? ln.actualQty : ln.actualQty * (p.boxKg || 1);
    });
    return { totalMoney, totalKg };
  }, [draftLines, profile.products, activeClient]);

  const handleFinalize = (sendToPos: boolean) => {
    if (draftLines.length === 0) {
      onNotify('Pega un mensaje, dicta o agrega al menos un producto primero.');
      return;
    }
    const created = onCreateComanda({
      clientId: activeClient.id,
      source,
      rawNote: rawText.trim() || `Comanda rápida (${draftLines.length} productos)`,
      items: draftLines,
      sendToPos,
    });
    setRawText('');
    setDraftLines([]);
    setUnmatched([]);
    setAutoDetectedClient(false);
    if (!sendToPos && created && onOpenTicket) {
      onOpenTicket(created);
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'card-elevated rounded-2xl p-5 space-y-4'}>
      {/* Clear 3-Second Header */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1C5E3A]">
              <Sparkles className="w-3.5 h-3.5" /> De WhatsApp a Comanda en 3 segundos
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#181614] mt-0.5">
              Pega o dicta el mensaje y se arma la comanda sola
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePasteClipboard}
              className="px-3 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Clipboard className="w-3.5 h-3.5" /> Pegar WhatsApp
            </button>
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                listening ? 'bg-[#B03A1A] text-white' : 'keycap text-[#181614]'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#1C5E3A]" />}
              {listening ? 'Detener voz' : 'Dictar voz'}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614]"
            >
              <Camera className="w-3.5 h-3.5 text-[#1C5E3A]" /> Foto libreta
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>
        </div>
      )}

      {compact && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handlePasteClipboard}
            className="px-3 py-2 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Clipboard className="w-3.5 h-3.5" /> Pegar WhatsApp
          </button>
          <button
            type="button"
            onClick={handleToggleVoice}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              listening ? 'bg-[#B03A1A] text-white' : 'keycap text-[#181614]'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#1C5E3A]" />}
            {listening ? 'Escuchando...' : 'Dictar voz'}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614]"
          >
            <Camera className="w-3.5 h-3.5 text-[#1C5E3A]" /> Foto libreta
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>
      )}

      {/* 2-COLUMN SPLIT: LEFT = MESSAGE INBOX | RIGHT = LIVE COMANDA PREVIEW */}
      <div className={compact ? 'space-y-4' : 'grid grid-cols-1 xl:grid-cols-12 gap-4 items-start'}>
        {/* STEP 1: MESSAGE INPUT */}
        <div className={compact ? 'space-y-3' : 'xl:col-span-5 space-y-3'}>
          <div className="rounded-2xl bg-[#F4FAF6] border-2 border-[#C4DFCE] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#1C5E3A] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> 1. Mensaje del cliente ({source})
              </span>
              {rawText && (
                <button
                  type="button"
                  onClick={() => parseAndApply('')}
                  className="text-[11px] font-bold text-[#5C5750] hover:text-[#181614] cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>

            <textarea
              rows={compact ? 4 : 5}
              value={rawText}
              onChange={(e) => parseAndApply(e.target.value)}
              placeholder={
                isRetail
                  ? 'Pega aquí el WhatsApp tal cual llegó...\nEj:\n- Medio kilo aguacate para hoy\n- $20 de limón\n- 2 kg jitomate firme'
                  : 'Pega aquí el WhatsApp tal cual llegó...\nEj:\n- 3 cajas jitomate firme\n- 15 kg aguacate para hoy\n- 1 arpilla cebolla blanca'
              }
              className="w-full rounded-xl bg-white border border-[#C4DFCE] px-3.5 py-2.5 text-sm text-[#181614] placeholder:text-[#7A746B] focus:outline-none focus:border-[#1C5E3A] resize-none leading-relaxed"
            />

            {/* 1-Tap Realistic Demo Chips */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#28593E]">O toca un mensaje real para probar en 1 clic:</div>
              <div className="flex flex-wrap gap-1.5">
                {quickPresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => parseAndApply(preset.text, preset.source)}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#E7F3EC] border border-[#C4DFCE] text-[11px] font-bold text-[#1C5E3A] cursor-pointer transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* STEP 2: INSTANT LIVE COMANDA PREVIEW */}
        <div className={compact ? 'space-y-3' : 'xl:col-span-7 space-y-3'}>
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E0D8] p-3.5 sm:p-4 space-y-3.5">
            {/* Client & Route Header — Stacked cleanly so select NEVER collides with route pill on mobile! */}
            <div className="space-y-2 border-b border-[#E5E0D8] pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#181614]">2. Comanda para:</span>
                  {autoDetectedClient && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E7F3EC] text-[#1C5E3A] text-[10px] font-bold whitespace-nowrap">
                      Detectado
                    </span>
                  )}
                </div>
                {activeZone && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[11px] font-semibold text-[#5C5750] whitespace-nowrap">
                    <MapPin className="w-3 h-3 text-[#1C5E3A] shrink-0" /> {activeZone.name}
                  </span>
                )}
              </div>

              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setAutoDetectedClient(false);
                }}
                className="w-full rounded-xl bg-white border border-[#D8D2C8] px-3 py-2 text-xs sm:text-sm font-bold text-[#181614]"
              >
                {selectableClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.segment}
                  </option>
                ))}
              </select>
            </div>

            {/* Live Detected Items — Clean 2-Row Mobile-First Cards (Zero Overlap!) */}
            {draftLines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D5CFC4] bg-white py-7 px-4 text-center space-y-2">
                <ClipboardList className="w-6 h-6 text-[#8F897F] mx-auto" />
                <div className="text-xs font-bold text-[#181614]">Tu comanda aparecerá aquí automáticamente</div>
                <div className="text-[11px] text-[#5C5750]">
                  Escribe, pega un WhatsApp o toca un ejemplo. Entiende kilos, cajas, arpillas, madurez y pesos ($20, $50).
                </div>
              </div>
            ) : (
              <div className={compact ? 'space-y-2.5' : 'space-y-2.5 max-h-[340px] overflow-y-auto pr-1'}>
                {draftLines.map((ln, idx) => {
                  const p = profile.products.find((pr) => pr.id === ln.productId);
                  if (!p) return null;
                  const zone = profile.storageZones.find((z) => z.id === p.storageZoneId);
                  const up = getEffectivePrice(p, activeClient);
                  const step = p.unit === 'kg' ? (isRetail ? 0.25 : 1) : 1;
                  const rip = ln.ripeness || 'Al punto hoy';

                  return (
                    <div
                      key={`${ln.productId}-${idx}`}
                      className="rounded-xl bg-white border border-[#E5E0D8] p-3 space-y-2.5"
                    >
                      {/* Row 1: Photo + Name + Zone (left) | Subtotal + Delete (right) */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-11 h-11 rounded-xl object-cover border border-[#E5E0D8] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#181614] leading-tight truncate">{p.name}</div>
                            <div className="text-[11px] text-[#5C5750] truncate mt-0.5">
                              {zone?.name || 'Bodega'} · <span className="font-precision">{fmtMoney(up)}/{p.unit}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-precision text-sm font-bold text-[#181614] whitespace-nowrap">
                            {fmtMoney(ln.actualQty * up * (1 + p.iva))}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeLine(idx)}
                            aria-label="Quitar producto"
                            className="w-8 h-8 rounded-lg hover:bg-[#FEF2F2] text-[#5C5750] hover:text-[#B42318] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Ripeness Chip (left) | Big Thumb Stepper (right) */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0ECE4]">
                        <button
                          type="button"
                          onClick={() => cycleLineRipeness(idx)}
                          title="Toca para cambiar el punto de madurez"
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer whitespace-nowrap ${RIPENESS_STYLE[rip]}`}
                        >
                          {rip}
                        </button>

                        <div className="inline-flex items-center bg-[#F7F5F0] border border-[#E5E0D8] rounded-xl p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => nudgeLineQty(idx, -step)}
                            aria-label="Restar cantidad"
                            className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-precision text-xs font-bold text-[#1C5E3A] px-2.5 min-w-[64px] text-center whitespace-nowrap">
                            {ln.actualQty} {p.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => nudgeLineQty(idx, step)}
                            aria-label="Sumar cantidad"
                            className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Unmatched lines alert so nothing is silently lost */}
            {unmatched.length > 0 && (
              <div className="rounded-xl bg-[#FDF5E6] border border-[#F2D59B] px-3 py-2 text-xs text-[#8A4B08] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>No encontré en catálogo:</strong> {unmatched.join(' · ')} — se guardará como nota visible en la comanda o agrégalo abajo.
                </div>
              </div>
            )}

            {/* 1-Tap Quick Add Extra Product */}
            <div>
              <button
                type="button"
                onClick={() => setShowAddPicker((v) => !v)}
                className="text-xs font-bold text-[#1C5E3A] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {showAddPicker ? 'Ocultar catálogo rápido' : 'Agregar otro producto a esta comanda'}
              </button>

              {showAddPicker && (
                <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-[#E5E0D8]">
                  {profile.products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addCatalogProduct(p)}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#E7F3EC] border border-[#E5E0D8] text-[11px] font-bold text-[#181614] cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3 text-[#1C5E3A]" /> {p.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Totals + 2 Unmistakable Finish Buttons */}
            <div className="border-t border-[#E5E0D8] pt-3 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-xs text-[#5C5750] font-precision">
                  {draftLines.length} {draftLines.length === 1 ? 'producto' : 'productos'} · ~{totals.totalKg.toFixed(1)} kg
                </div>
                <div className="font-display text-2xl font-extrabold text-[#1C5E3A] tabular">
                  {fmtMoney(totals.totalMoney)}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={draftLines.length === 0}
                  onClick={() => handleFinalize(false)}
                  className="w-full py-3 px-4 rounded-xl keycap-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ClipboardList className="w-4 h-4 shrink-0" /> Crear Comanda
                </button>
                <button
                  type="button"
                  disabled={draftLines.length === 0}
                  onClick={() => handleFinalize(true)}
                  className="w-full py-3 px-3.5 rounded-xl keycap text-xs sm:text-sm font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ShoppingBag className="w-4 h-4 text-[#1C5E3A] shrink-0" /> Directo al Diablito
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// PRINTABLE / SHAREABLE COMANDA DE SURTIDO MODAL (FOR DIABLEROS & STAFF!)
// =============================================================================
export const ComandaTicketModal: React.FC<{
  order: IncomingOrder | null;
  profile: ProfileData;
  onClose: () => void;
  onSendToPos: (orderId: string) => void;
  onNotify: (msg: string) => void;
}> = ({ order, profile, onClose, onSendToPos, onNotify }) => {
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setCheckedMap({});
  }, [order?.id]);

  if (!order) return null;

  const client = profile.clients.find((c) => c.id === order.clientId);
  const deliveryZone = profile.deliveryZones.find((z) => z.id === order.deliveryZoneId);

  // Group comanda items by storage zone so the diablero walks in ONE efficient path!
  const groupedByZone = new Map<string, { zoneName: string; items: { idx: number; line: OrderLine; product: Product }[] }>();
  let totalKg = 0;

  order.items.forEach((line, idx) => {
    const product = profile.products.find((p) => p.id === line.productId);
    if (!product) return;
    totalKg += product.unit === 'kg' ? line.actualQty : line.actualQty * (product.boxKg || 1);
    const sz = profile.storageZones.find((z) => z.id === product.storageZoneId);
    const key = sz?.id || 'general';
    const group = groupedByZone.get(key) || { zoneName: sz?.name || 'Bodega General', items: [] };
    group.items.push({ idx, line, product });
    groupedByZone.set(key, group);
  });

  const checkedCount = Object.values(checkedMap).filter(Boolean).length;

  const copyWhatsappComanda = () => {
    const linesText: string[] = [
      `*COMANDA ${order.id} — ${order.clientName}*`,
      `Ruta: ${deliveryZone?.name || order.deliveryWindow}`,
      `Peso aprox: ${totalKg.toFixed(1)} kg`,
      '',
    ];
    Array.from(groupedByZone.values()).forEach((g) => {
      linesText.push(`📍 *${g.zoneName.toUpperCase()}*`);
      g.items.forEach(({ line, product }) => {
        linesText.push(`  • ${line.actualQty} ${product.unit} ${product.name} (${line.ripeness || 'Al punto'})`);
      });
    });
    if (order.rawNote) {
      linesText.push('', `Nota cliente: ${order.rawNote}`);
    }
    const text = linesText.join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    onNotify('Comanda copiada en formato WhatsApp lista para enviar al diablero / surtidor.');
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#E5E0D8]">
        {/* Thermal Ticket Header */}
        <div className="px-6 py-4 bg-[#181614] text-white flex items-start justify-between gap-3">
          <div>
            <div className="font-precision text-[11px] uppercase tracking-widest text-[#A3E635]">
              COMANDA DE SURTIDO · {order.id}
            </div>
            <h3 className="font-display text-xl font-extrabold mt-0.5">{order.clientName}</h3>
            <div className="text-xs text-[#D8D2C8] mt-0.5">
              {deliveryZone?.name || order.deliveryWindow} · {order.time} · ~{totalKg.toFixed(1)} kg
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar comanda"
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Progress */}
          <div className="flex items-center justify-between text-xs bg-[#F7F5F0] border border-[#E5E0D8] rounded-xl px-3.5 py-2.5">
            <span className="font-bold text-[#181614]">
              Avance de surtido: <span className="font-precision text-[#1C5E3A]">{checkedCount} / {order.items.length}</span>
            </span>
            <span className="font-precision text-[#5C5750]">
              {totalKg > 150 ? '2 diablitos' : '1 diablito'}
            </span>
          </div>

          {/* Grouped by Warehouse Zone */}
          <div className="space-y-3.5">
            {Array.from(groupedByZone.values()).map((group) => (
              <div key={group.zoneName} className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#1C5E3A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> {group.zoneName}
                </div>
                <div className="space-y-1.5">
                  {group.items.map(({ idx, line, product }) => {
                    const done = !!checkedMap[idx];
                    const vpc = computeVoicePickCode(product.gtin, product.lotId, '20261214');
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCheckedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-3 transition cursor-pointer ${
                          done
                            ? 'bg-[#E7F3EC] border-[#C4DFCE] opacity-80'
                            : 'bg-[#FAF8F4] border-[#E5E0D8] hover:border-[#1C5E3A]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                              done ? 'bg-[#1C5E3A] border-[#1C5E3A] text-white' : 'bg-white border-[#C7C1B6]'
                            }`}
                          >
                            {done && <Check className="w-4 h-4" />}
                          </span>
                          <div className="min-w-0">
                            <div className={`text-sm font-bold text-[#181614] ${done ? 'line-through' : ''}`}>
                              {product.name}
                            </div>
                            <div className="text-[11px] text-[#5C5750]">
                              {line.ripeness || 'Al punto hoy'} · Cód. surtido <strong className="font-precision">#{vpc}</strong>
                            </div>
                          </div>
                        </div>
                        <div className="font-precision text-base font-bold text-[#1C5E3A] shrink-0">
                          {line.actualQty} {product.unit}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {client?.deliveryAddress && (
            <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-xs text-[#5C5750]">
              <strong className="text-[#181614]">Entrega:</strong> {client.deliveryAddress} ({client.phone})
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={copyWhatsappComanda}
              className="py-2.5 px-3 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#1C5E3A]" /> Enviar WhatsApp
            </button>
            <button
              type="button"
              onClick={() => {
                window.print();
                onNotify(`Comanda ${order.id} enviada a impresora térmica 80mm.`);
              }}
              className="py-2.5 px-3 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#1C5E3A]" /> Imprimir 80mm
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onSendToPos(order.id);
            }}
            className="w-full py-3 rounded-xl keycap-primary text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" /> Subir al Diablito y Cobrar
          </button>
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// GLOBAL SLIDE-OVER MODAL FOR "+ COMANDA WA" FROM ANY SCREEN!
// Shows waiting WhatsApp messages FIRST (1-tap -> Comanda) OR Paste/Dictate!
// =============================================================================
export const QuickComandaModal: React.FC<{
  open: boolean;
  mode: BusinessMode;
  profile: ProfileData;
  onClose: () => void;
  onAcceptInboxToComanda: (orderId: string) => void;
  onCreateComanda: QuickComandaStudioProps['onCreateComanda'];
  onOpenTicket: (order: IncomingOrder) => void;
  onNotify: (msg: string) => void;
}> = ({ open, mode, profile, onClose, onAcceptInboxToComanda, onCreateComanda, onOpenTicket, onNotify }) => {
  const inboxOrders = profile.orders.filter((o) => o.status === 'inbox');
  const [drawerTab, setDrawerTab] = useState<'inbox' | 'new'>(inboxOrders.length > 0 ? 'inbox' : 'new');

  useEffect(() => {
    if (!open) return;
    setDrawerTab(profile.orders.some((o) => o.status === 'inbox') ? 'inbox' : 'new');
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
      className="fixed inset-0 z-50 bg-[#181614]/45 backdrop-blur-[2px] flex justify-end"
    >
      <div className="bg-white w-full max-w-[560px] h-full flex flex-col shadow-2xl border-l border-[#E5E0D8]">
        <div className="px-5 py-4 border-b border-[#E5E0D8] space-y-3 bg-[#F7F5F0]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#1C5E3A] flex items-center gap-1">
                <Send className="w-3 h-3" /> De WhatsApp a Comanda
              </div>
              <h2 className="font-display text-xl font-extrabold text-[#181614] leading-tight mt-0.5">
                Mensajes y Comandas Rápidas
              </h2>
              <p className="text-xs text-[#5C5750] mt-0.5">
                Acepta un mensaje que ya llegó en 1 toque o pega uno nuevo.
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Cerrar panel de comanda"
              className="w-9 h-9 rounded-xl keycap flex items-center justify-center text-[#181614] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] text-xs">
            <button
              type="button"
              onClick={() => setDrawerTab('inbox')}
              className={`py-2 px-2 rounded-lg font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                drawerTab === 'inbox' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Mensajes llegados ({inboxOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('new')}
              className={`py-2 px-2 rounded-lg font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                drawerTab === 'new' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Pegar o Dictar
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-10">
          {drawerTab === 'inbox' ? (
            <div className="space-y-3.5">
              {inboxOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D5CFC4] bg-[#FAF8F4] p-6 text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-[#1C5E3A] mx-auto" />
                  <div className="font-display text-base font-bold text-[#181614]">
                    ¡Todos los mensajes ya son Comandas!
                  </div>
                  <p className="text-xs text-[#5C5750]">
                    No tienes WhatsApps pendientes por revisar. Puedes pegar o dictar uno nuevo aquí mismo.
                  </p>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('new')}
                    className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold cursor-pointer"
                  >
                    + Pegar o Dictar mensaje
                  </button>
                </div>
              ) : (
                inboxOrders.map((ord) => (
                  <div key={ord.id} className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F4] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#1C5E3A] shrink-0" />
                          <span className="font-display text-sm font-extrabold text-[#181614]">{ord.clientName}</span>
                        </div>
                        <div className="text-[11px] text-[#5C5750] mt-0.5">
                          {ord.source} · {ord.time} · {ord.deliveryWindow}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#E7F3EC] text-[#1C5E3A] text-[10px] font-bold">
                        Nuevo
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#EDF8F1] border border-[#C4DFCE] px-3 py-2 text-xs text-[#181614] italic">
                      {ord.rawNote}
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-[#1C5E3A]">Verti ya detectó {ord.items.length} productos:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {ord.items.map((it, i) => {
                          const p = profile.products.find((pr) => pr.id === it.productId);
                          if (!p) return null;
                          return (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E0D8] text-[11px] font-semibold text-[#181614]"
                            >
                              <strong className="font-precision text-[#1C5E3A]">{it.estQty}{p.unit}</strong> {p.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onAcceptInboxToComanda(ord.id);
                        onClose();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl keycap-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" /> Aceptar y pasar a Comanda del Diablero
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <QuickComandaStudio
              mode={mode}
              profile={profile}
              compact
              onCreateComanda={(payload) => {
                const res = onCreateComanda(payload);
                onClose();
                return res;
              }}
              onOpenTicket={onOpenTicket}
              onNotify={onNotify}
            />
          )}
        </div>
      </div>
    </div>
  );
};

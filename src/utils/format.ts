import { Client, DeliveryZone, Lot, OrderLine, Product, RipenessPref } from '../types';

export function fmtMoney(n: number): string {
  const val = Number(n) || 0;
  return (val < 0 ? '-$' : '$') + Math.abs(val).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtShort(n: number): string {
  const val = Math.round(Number(n) || 0);
  return (val < 0 ? '-$' : '$') + Math.abs(val).toLocaleString('es-MX');
}

// Honors contractLocked & contractPrice for contracted VIP clients!
export function getEffectivePrice(product: Product, client?: Client): number {
  if (product.contractLocked && product.contractPrice && client?.hasContractPricing) {
    return product.contractPrice;
  }
  return Math.round(product.price * (client ? client.priceFactor : 1) * 100) / 100;
}

export function getDeliveryFeeForZone(zone: DeliveryZone | undefined, subtotal: number): number {
  if (!zone || zone.fee <= 0) return 0;
  if (zone.freeOver > 0 && subtotal >= zone.freeOver) return 0;
  return zone.fee;
}

export function getLotRemaining(lot: Lot): number {
  return Math.max(0, Number((lot.initialQty - lot.soldQty - lot.shrinkQty).toFixed(2)));
}

export function normalizeText(str: string): string {
  return str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function computeVoicePickCode(gtin14: string, lotCode: string, packDate: string): string {
  const input = `${gtin14}${lotCode}${packDate}`;
  let crc = 0x0000;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i);
    for (let b = 0; b < 8; b++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
    }
  }
  return String(crc % 10000).padStart(4, '0');
}

export interface ParsedWhatsAppComanda {
  lines: OrderLine[];
  unmatched: string[];
  detectedClientId?: string;
}

function detectRipeness(text: string): RipenessPref {
  if (/\b(verde|verdes|firme|firmes|duro|duros|pinton|pintones|guardar|recio)\b/.test(text)) {
    return 'Firme / Verde';
  }
  if (/\b(maduro|maduros|madura|maduras|salsa|guacamole|suave|suaves|blandito|cocido|licuado)\b/.test(text)) {
    return 'Maduro para salsa';
  }
  return 'Al punto hoy';
}

function isGreetingOrFiller(clause: string): boolean {
  const stripped = clause
    .replace(/\b(hola|buenos dias|buenas tardes|buenas noches|buen dia|que onda|primo|patron|don|dona|senor|senora|por favor|porfa|porfis|gracias|muchas gracias|saludos|manda|mandame|mande|me manda|me mandas|me puedes mandar|quiero|necesito|ocupa|ocupo|pedido|para hoy|para manana|urgente|temprano|por la manana|en la puerta|de cocina|entregar|soy|de parte de)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '')
    .trim();
  return stripped.length < 3;
}

export function parseWhatsAppComanda(
  raw: string,
  products: Product[],
  clients: Client[],
  activeClient?: Client
): ParsedWhatsAppComanda {
  const normFull = normalizeText(raw);

  // Auto-detect client if message mentions a known client name
  let detectedClientId: string | undefined;
  const namedClients = clients.filter((c) => c.id !== 'c0' && c.id !== 'vc0');
  for (const cl of namedClients) {
    const tokens = normalizeText(cl.name)
      .split(/\s+/)
      .filter((t) => t.length >= 4 && !['grupo', 'restaurante', 'verduleria', 'taqueria', 'fonda', 'senora'].includes(t));
    if (tokens.some((tok) => normFull.includes(tok))) {
      detectedClientId = cl.id;
      break;
    }
  }

  const effectiveClient =
    (detectedClientId ? clients.find((c) => c.id === detectedClientId) : undefined) || activeClient;

  // Normalize Mexican WhatsApp text: fractions, spoken numbers, bullet chars, emojis
  const clean = normFull
    .replace(/[•▪◦–—*_]/g, '\n')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\b\d{1,2}\s*(?:am|pm|hrs|horas)\b/g, ' ')
    .replace(/½|1\/2/g, '0.5')
    .replace(/¼|1\/4/g, '0.25')
    .replace(/¾|3\/4/g, '0.75')
    .replace(/\bkilo\s+y\s+medio\b/g, '1.5 kg')
    .replace(/\bmedio\s+kilo\b/g, '0.5 kg')
    .replace(/\bmedia\s+caja\b/g, '0.5 caja')
    .replace(/\bun\s+cuarto\b/g, '0.25 kg')
    .replace(/\btres\s+cuartos\b/g, '0.75 kg')
    .replace(/\b(un|una)\s+(kilo|kg|caja|reja|arpilla|malla|bulto|costal|tara|manojo|charola|bolsa|domo|paquete|kit)\b/g, '1 $2')
    .replace(/\bdos\s+/g, '2 ')
    .replace(/\btres\s+/g, '3 ')
    .replace(/\bcuatro\s+/g, '4 ')
    .replace(/\bcinco\s+/g, '5 ')
    .replace(/\bseis\s+/g, '6 ')
    .replace(/\bsiete\s+/g, '7 ')
    .replace(/\bocho\s+/g, '8 ')
    .replace(/\bnueve\s+/g, '9 ')
    .replace(/\bdiez\s+/g, '10 ');

  const rawClauses = clean
    .split(/[\n,;|]+|\s+y\s+(?=\d|\$|un|una|medio|cuarto)/)
    .map((s) => s.replace(/^[\s\-+:.)]+/, '').trim())
    .filter(Boolean);

  const bigUnits = new Set([
    'caja', 'cajas', 'reja', 'rejas', 'arpilla', 'arpillas',
    'malla', 'mallas', 'bulto', 'bultos', 'costal', 'costales', 'tara', 'taras',
  ]);
  const byProd = new Map<string, OrderLine>();
  const unmatched: string[] = [];

  for (const c of rawClauses) {
    // Match product by keywords or product name tokens
    const prod = products.find((p) => {
      const pName = normalizeText(p.name);
      if (p.keywords.some((k) => c.includes(normalizeText(k)))) return true;
      const firstWord = pName.split(/\s+/)[0];
      return firstWord.length >= 4 && c.includes(firstWord);
    });

    if (!prod) {
      const mentionsClient = namedClients.some((cl) => {
        const toks = normalizeText(cl.name)
          .split(/\s+/)
          .filter((t) => t.length >= 4 && !['grupo', 'restaurante', 'verduleria', 'taqueria', 'fonda', 'senora'].includes(t));
        return toks.some((t) => c.includes(t));
      });
      if (!isGreetingOrFiller(c) && !mentionsClient) {
        unmatched.push(c);
      }
      continue;
    }

    const ripeness = detectRipeness(c);
    const effPrice = getEffectivePrice(prod, effectiveClient);

    const moneyMatch = c.match(/(?:\$\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*pesos|(?:de\s+a\s*\$?\s*|Dame\s+)(\d+(?:\.\d+)?))/i);
    const qtyMatch = c.match(
      /(\d+(?:\.\d+)?)\s*(cajas?|rejas?|arpillas?|mallas?|bultos?|costales?|taras?|kilos?|kgs?|kg|kl|k\b|gramos?|gr|g\b|manojos?|charolas?|bolsas?|domos?|paquetes?|kits?|piezas?|pzas?)?/
    );

    let qty = 0;
    let note = '';

    if (moneyMatch && prod.unit === 'kg') {
      const pesos = parseFloat(moneyMatch[1] || moneyMatch[2] || moneyMatch[3]);
      if (pesos > 0) {
        qty = Number((pesos / effPrice).toFixed(2));
        note = `${fmtShort(pesos)} exactos (~${Math.round(qty * 1000)}g)`;
      }
    } else if (qtyMatch) {
      const num = parseFloat(qtyMatch[1]);
      const unitWord = (qtyMatch[2] || '').toLowerCase();
      if (num <= 0) continue;

      if (prod.unit === 'kg' && bigUnits.has(unitWord)) {
        qty = Number((num * prod.boxKg).toFixed(2));
        note = `${num} ${unitWord} (${qty} kg est.)`;
      } else if (prod.unit === 'kg' && (unitWord === 'g' || unitWord === 'gr' || unitWord.startsWith('gramo'))) {
        qty = Number((num / 1000).toFixed(3));
        note = `${num}g`;
      } else if (prod.unit === 'caja' && (unitWord === 'kg' || unitWord === 'kgs' || unitWord === 'k' || unitWord.startsWith('kilo'))) {
        qty = Math.max(1, Number((num / prod.boxKg).toFixed(1)));
        note = `${num} kg (${qty} caja)`;
      } else {
        qty = Number(num.toFixed(2));
        note = `${qty} ${unitWord || prod.unit}`;
      }
    } else {
      // Customer named the product without a number (e.g. "cilantro" or "aguacate firme") -> default 1 unit/box!
      qty = prod.unit === 'kg' ? (prod.boxKg >= 10 ? prod.boxKg : 1) : 1;
      note = `Cantidad sugerida (${qty} ${prod.unit})`;
    }

    if (qty > 0) {
      const existing = byProd.get(prod.id);
      if (existing) {
        existing.estQty = Number((existing.estQty + qty).toFixed(2));
        existing.actualQty = existing.estQty;
        existing.note = `${existing.note} + ${note}`;
      } else {
        byProd.set(prod.id, {
          productId: prod.id,
          estQty: qty,
          actualQty: qty,
          ripeness,
          note,
        });
      }
    }
  }

  return {
    lines: Array.from(byProd.values()),
    unmatched,
    detectedClientId,
  };
}

export function parseNaturalOrder(raw: string, products: Product[], client?: Client): OrderLine[] {
  return parseWhatsAppComanda(raw, products, client ? [client] : [], client).lines;
}

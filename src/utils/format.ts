import { Client, DeliveryZone, Lot, OrderLine, Product } from '../types';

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

export function parseNaturalOrder(raw: string, products: Product[], client?: Client): OrderLine[] {
  const clean = normalizeText(raw)
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\b\d{1,2}\s*(?:am|pm|hrs|horas)\b/g, ' ')
    .replace(/\bmedio\s+kilo\b/g, '0.5 kg')
    .replace(/\bun\s+cuarto\b/g, '0.25 kg')
    .replace(/\buna?\s+(caja|reja|arpilla|malla|bulto|costal|tara|manojo|charola|bolsa|domo|paquete|kit)\b/g, '1 $1');

  const clauses = clean.split(/[,;|\n]+|\s+y\s+/);
  const bigUnits = new Set(['caja', 'cajas', 'reja', 'rejas', 'arpilla', 'arpillas', 'malla', 'mallas', 'bulto', 'bultos', 'costal', 'costales', 'tara', 'taras']);
  const byProd = new Map<string, OrderLine>();

  for (const clause of clauses) {
    const c = clause.trim();
    if (!c) continue;
    const prod = products.find((p) => p.keywords.some((k) => c.includes(normalizeText(k))));
    if (!prod) continue;

    const moneyMatch = c.match(/(?:\$\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*pesos)/);
    const qtyMatch = c.match(/(\d+(?:\.\d+)?)\s*(cajas?|rejas?|arpillas?|mallas?|bultos?|costales?|taras?|kilos?|kgs?|kg|gramos?|gr|g|manojos?|charolas?|bolsas?|domos?|paquetes?|kits?|piezas?)?/);

    let qty = 0;
    let note = '';
    const effPrice = getEffectivePrice(prod, client);

    if (moneyMatch && prod.unit === 'kg') {
      const pesos = parseFloat(moneyMatch[1] || moneyMatch[2]);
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
      } else if (prod.unit === 'caja' && (unitWord === 'kg' || unitWord === 'kgs' || unitWord.startsWith('kilo'))) {
        qty = Math.max(1, Number((num / prod.boxKg).toFixed(1)));
        note = `${num} kg (${qty} caja)`;
      } else {
        qty = Number(num.toFixed(2));
        note = `${qty} ${unitWord || prod.unit}`;
      }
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
          ripeness: 'Al punto hoy',
          note,
        });
      }
    }
  }

  return Array.from(byProd.values());
}

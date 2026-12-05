// Berbaloi: the landed cost in MYR. Plain arithmetic on stated, official, estimated and unknown
// fees. A total with any unknown fee is a "subtotal", never a total.
import type { Listing, SourceStatus } from '../data/types';
import type { Route, VerdictState } from '../solver/types';

export const BNM_CNY = { rate: 0.6287, date: '4 Dec 2026', source: 'Bank Negara Malaysia middle rate, 12:00 session, 4 Dec 2026 (api.bnm.gov.my)' };

const IKEA_DELIVERY_SRC = 'IKEA Malaysia delivery page, read 5 Dec 2026';
export const IKEA = {
  truckZones: { A: 69, B: 99, C: 149 } as Record<'A' | 'B' | 'C', number>,
  parcel: { small: 9, regular: 19, maxKg: 25, maxLitres: 84, maxLengthCm: 180 },
  noLiftFee: 98,
  noLiftFloors: [3, 5],
  sst: 0.06,
};

export interface CostLine {
  id: string;
  label: string;
  value: number | null;
  status: SourceStatus;
  source: string;
  note?: string;
}

export interface CostResult {
  lines: CostLine[];
  known: number;
  isSubtotal: boolean;
  unknownLabels: string[];
  warnings: string[];
  sellerQuestions: { original: string; en: string }[];
}

export interface CostOptions {
  includeAssembly: boolean;
  ikeaZone: 'A' | 'B' | 'C' | null;
  lepas: VerdictState | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function ikeaParcelOk(l: Listing): boolean | null {
  let kg = 0, litres = 0, maxLen = 0;
  for (const b of l.boxes) {
    if (b.kg.value === null || b.l.value === null || b.w.value === null || b.h.value === null) return null;
    kg += b.kg.value * b.count;
    litres += (b.l.value * b.w.value * b.h.value * b.count) / 1000;
    maxLen = Math.max(maxLen, b.l.value, b.w.value, b.h.value);
  }
  return kg <= IKEA.parcel.maxKg && litres <= IKEA.parcel.maxLitres && maxLen <= IKEA.parcel.maxLengthCm;
}

export function computeCost(l: Listing, route: Route, opt: CostOptions): CostResult {
  const lines: CostLine[] = [];
  const warnings: string[] = [];
  const sellerQuestions: { original: string; en: string }[] = [];

  // 1. Item price, converted from CNY at a stated official rate.
  if (l.currency === 'CNY' && l.price.value !== null) {
    const fx = l.fxRate ?? BNM_CNY;
    lines.push({ id: 'price', label: `Item price (¥${l.price.value} × ${fx.rate})`, value: round2(l.price.value * fx.rate), status: l.price.status, source: `${l.price.source ?? 'Listing'}; rate: ${fx.source}` });
  } else {
    lines.push({ id: 'price', label: 'Item price', value: l.price.value, status: l.price.status, source: l.price.source ?? 'Listing' });
  }

  // 2. Shipping.
  if (l.platform === 'ikea') {
    const parcel = ikeaParcelOk(l);
    if (parcel) {
      const kg = l.boxes.reduce((s, b) => s + (b.kg.value ?? 0) * b.count, 0);
      const fee = kg <= 3 ? IKEA.parcel.small : IKEA.parcel.regular;
      lines.push({ id: 'ship', label: 'Parcel delivery', value: fee, status: 'official', source: IKEA_DELIVERY_SRC });
    } else if (opt.ikeaZone) {
      lines.push({ id: 'ship', label: `Truck delivery, zone ${opt.ikeaZone}`, value: IKEA.truckZones[opt.ikeaZone], status: 'official', source: IKEA_DELIVERY_SRC });
    } else {
      lines.push({ id: 'ship', label: 'Truck delivery', value: null, status: 'unknown', source: IKEA_DELIVERY_SRC, note: 'RM69, RM99 or RM149 by postcode zone. Check your postcode at checkout.' });
    }
    const ship = lines[lines.length - 1].value;
    if (ship !== null) lines.push({ id: 'sst', label: 'SST 6% on delivery', value: round2(ship * IKEA.sst), status: 'official', source: IKEA_DELIVERY_SRC });
  } else {
    lines.push({ id: 'ship', label: 'Shipping', value: l.shipping.value, status: l.shipping.status, source: l.shipping.source ?? 'Listing', note: l.shippingNote });
  }

  // 3. Carrying it upstairs.
  const noLift = !route.hasLift || opt.lepas === 'no';
  if (l.platform === 'ikea') {
    if (route.floor >= IKEA.noLiftFloors[0] && route.floor <= IKEA.noLiftFloors[1] && noLift) {
      lines.push({ id: 'up', label: `No-lift fee (floor ${route.floor})`, value: IKEA.noLiftFee, status: 'official', source: IKEA_DELIVERY_SRC, note: 'Flat rate for floors 3 to 5 with no lift, paid to the delivery provider.' });
    } else if (route.floor > IKEA.noLiftFloors[1] && noLift) {
      lines.push({ id: 'up', label: `Stair carry (floor ${route.floor})`, value: null, status: 'unknown', source: IKEA_DELIVERY_SRC, note: 'IKEA offers stair carry only up to the 5th storey.' });
      warnings.push(`IKEA will not carry it up the stairs above the 5th storey. You would need to arrange this yourself.`);
    } else {
      lines.push({ id: 'up', label: 'Carrying upstairs', value: 0, status: 'official', source: IKEA_DELIVERY_SRC, note: route.hasLift ? 'There is a lift.' : 'The no-lift fee starts at the 3rd floor.' });
    }
  } else {
    lines.push({ id: 'up', label: `Carrying it to floor ${route.floor}`, value: l.upstairsFee.value, status: l.upstairsFee.status, source: l.upstairsFee.source ?? 'Listing' });
    if (l.upstairsFee.value === null) {
      sellerQuestions.push(l.platform === 'taobao'
        ? { original: `请问送货到${route.floor}楼（没有电梯）需要另外收费吗？大概多少钱？`, en: `Is there an extra charge to deliver to floor ${route.floor} (no lift)? Roughly how much?` }
        : { original: `Boleh hantar sampai tingkat ${route.floor} (tiada lif)? Ada caj tambahan, berapa?`, en: `Can you deliver to floor ${route.floor} (no lift)? Is there an extra charge, and how much?` });
    }
  }

  // 4. Assembly, if wanted.
  if (opt.includeAssembly) {
    if (l.platform === 'ikea' && l.price.value !== null) lines.push({ id: 'asm', label: 'Assembly service (10%)', value: round2(l.price.value * 0.1), status: 'official', source: IKEA_DELIVERY_SRC });
    else lines.push({ id: 'asm', label: 'Assembly', value: l.assemblyFee.value, status: l.assemblyFee.status, source: l.assemblyFee.source ?? 'Listing' });
  }

  if (opt.lepas === 'no') warnings.push('Lepas found no way up for a box. Ask the seller what happens, and who pays, if it cannot be delivered to your door.');

  for (const m of l.missing) sellerQuestions.push(m.askSeller);

  const known = round2(lines.reduce((s, x) => s + (x.value ?? 0), 0));
  const unknownLabels = lines.filter((x) => x.value === null).map((x) => x.label);
  return { lines, known, isSubtotal: unknownLabels.length > 0, unknownLabels, warnings, sellerQuestions };
}

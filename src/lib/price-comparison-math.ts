/** Maximum packaging steps per comparison, keeping mobile entry manageable. */
export const MAX_MULTIPLIERS = 4;

export type PriceComparison = {
  id: string;
  household_id: string;
  name: string;
  unit_label: string;
  multiplier_labels: string[];
  currency_symbol: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PriceComparisonEntry = {
  id: string;
  comparison_id: string;
  household_id: string;
  brand_name: string;
  multipliers: number[];
  price: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** Every multiplier starts at one, so a simple entry needs no extra typing. */
export function defaultMultipliers(count: number): number[] {
  return Array.from({ length: count }, () => 1);
}

export function multiplierLabelError(labels: string[]): string | null {
  if (labels.length < 1 || labels.length > MAX_MULTIPLIERS) {
    return `Use between 1 and ${MAX_MULTIPLIERS} multiplier labels.`;
  }
  if (labels.some((label) => !label.trim())) return "Give every multiplier a label.";
  return null;
}

export function totalUnits(multipliers: number[]): number {
  if (multipliers.length < 1 || multipliers.length > MAX_MULTIPLIERS) {
    throw new Error(`Use between 1 and ${MAX_MULTIPLIERS} multipliers.`);
  }
  if (multipliers.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new Error("Every multiplier must be greater than zero.");
  }
  return multipliers.reduce((total, value) => total * value, 1);
}

export function unitPrice(multipliers: number[], price: number): number {
  if (!Number.isFinite(price) || price < 0) throw new Error("Price cannot be negative.");
  return price / totalUnits(multipliers);
}

export type RankedEntry<T extends Pick<PriceComparisonEntry, "id" | "brand_name" | "multipliers" | "price">> = {
  entry: T;
  totalUnits: number;
  unitPrice: number;
  best: boolean;
  percentMore: number;
};

/** Sort cheapest first; equal unit prices share the Best value badge. */
export function rankComparisonEntries<
  T extends Pick<PriceComparisonEntry, "id" | "brand_name" | "multipliers" | "price">,
>(entries: T[]): RankedEntry<T>[] {
  const ranked = entries.map((entry) => ({
    entry,
    totalUnits: totalUnits(entry.multipliers.map(Number)),
    unitPrice: unitPrice(entry.multipliers.map(Number), Number(entry.price)),
    best: false,
    percentMore: 0,
  }));
  if (ranked.length === 0) return ranked;
  const cheapest = Math.min(...ranked.map((entry) => entry.unitPrice));
  return ranked
    .map((entry) => ({
      ...entry,
      best: entry.unitPrice === cheapest,
      percentMore: cheapest === 0 ? 0 : ((entry.unitPrice - cheapest) / cheapest) * 100,
    }))
    .sort(
      (a, b) => a.unitPrice - b.unitPrice || a.entry.brand_name.localeCompare(b.entry.brand_name),
    );
}

export function formatQuantity(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function formatMoney(value: number, currencySymbol: string): string {
  return `${currencySymbol}${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatUnitPrice(value: number, currencySymbol: string, unitLabel: string): string {
  return `${currencySymbol}${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 0.1 ? 4 : 2,
  })} / ${unitLabel}`;
}

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildProductInsights,
  deadStock,
  expiringSoon,
  runningOutSoon,
  topStaples,
  wastedUnits,
  weeklyFlow,
  type InsightEvent,
  type InsightItem,
  type InsightSnapshot,
  type ProductInsight,
  type WeekFlow,
} from "@/lib/insights";

export type HouseholdInsightsView = {
  usedLast30: number;
  restockedLast30: number;
  wasted: number;
  dead: ProductInsight[];
  soon: ProductInsight[];
  staples: ProductInsight[];
  expiring: ProductInsight[];
  flow: WeekFlow[];
  cycles: ProductInsight[];
};

export type HouseholdInsightsResult =
  | { pro: false }
  | { pro: true; view: HouseholdInsightsView };

const inputSchema = z.object({
  householdId: z.string().uuid(),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const trim = (n: number) => Math.round(n * 10) / 10;
const sum = (xs: number[]) => trim(xs.reduce((a, b) => a + b, 0));

/**
 * Server-enforced Pro Household Insights. Verifies membership and Pro
 * entitlement on the server before querying activity history or computing metrics.
 */
export const getHouseholdInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }): Promise<HouseholdInsightsResult> => {
    const { data: isPro, error: proError } = await context.supabase.rpc("household_is_pro", {
      _household_id: data.householdId,
    });
    if (proError) throw proError;
    if (!isPro) return { pro: false };

    const eventsSince = new Date(Date.now() - 180 * 86400000).toISOString();
    const snapshotsSince = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);

    const [itemsRes, eventsRes, snapshotsRes] = await Promise.all([
      context.supabase
        .from("items")
        .select("id, name, barcode, quantity, min_quantity, expires_on, created_at, unit")
        .eq("household_id", data.householdId)
        .limit(5000),
      context.supabase
        .from("inventory_events")
        .select("item_id, kind, delta, created_at")
        .eq("household_id", data.householdId)
        .gte("created_at", eventsSince)
        .order("created_at", { ascending: false })
        .limit(5000),
      context.supabase
        .from("stock_snapshots")
        .select("item_id, snapshot_date, quantity, expires_on")
        .eq("household_id", data.householdId)
        .gte("snapshot_date", snapshotsSince)
        .limit(10000),
    ]);

    if (itemsRes.error) throw itemsRes.error;
    if (eventsRes.error) throw eventsRes.error;
    if (snapshotsRes.error) throw snapshotsRes.error;

    const items = (itemsRes.data ?? []) as InsightItem[];
    const events = (eventsRes.data ?? []) as InsightEvent[];
    const snapshots = (snapshotsRes.data ?? []) as InsightSnapshot[];

    const products = buildProductInsights(items, events);
    return {
      pro: true,
      view: {
        usedLast30: sum(products.map((p) => p.usedLast30)),
        restockedLast30: sum(products.map((p) => p.restockedLast30)),
        wasted: wastedUnits(snapshots),
        dead: deadStock(products),
        soon: runningOutSoon(products, 7),
        staples: topStaples(products, 5),
        expiring: expiringSoon(products, data.today),
        flow: weeklyFlow(events, 8),
        cycles: products
          .filter((p) => p.restockEveryDays !== null)
          .sort((a, b) => a.restockEveryDays! - b.restockEveryDays!)
          .slice(0, 6),
      },
    };
  });
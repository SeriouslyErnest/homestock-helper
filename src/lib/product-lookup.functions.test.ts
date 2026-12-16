import { beforeEach, describe, expect, it, vi } from "vitest";

// Execute the real handler without the transport; no accounts or live data.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
const writes = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ upsert: writes.upsert }) },
}));
import { reportProductName } from "./product-lookup.functions";

type Product = { barcode: string; name: string; source: string; hidden_at: string | null };
const run = reportProductName as unknown as (input: {
  data: { barcode: string };
  context: { userId: string; supabase: unknown };
}) => Promise<{ ok: boolean }>;

function callerQuery(product: Product | null, error: unknown = null) {
  let visibleOnly = false;
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    is: vi.fn((column: string, value: unknown) => {
      visibleOnly = column === "hidden_at" && value === null;
      return query;
    }),
    maybeSingle: vi.fn(async () => ({
      data: visibleOnly && product?.hidden_at ? null : product,
      error,
    })),
  };
  return { from: vi.fn(() => query), query };
}

describe("catalogue report visibility", () => {
  beforeEach(() => { writes.upsert.mockReset(); writes.upsert.mockResolvedValue({ error: null }); });
  const manual: Product = { barcode: "12345678", name: "Tissues", source: "manual", hidden_at: null };

  it("hidden and nonexistent barcodes give the same answer without writing reports", async () => {
    for (const product of [{ ...manual, hidden_at: "2026-12-16" }, null]) {
      const db = callerQuery(product);
      expect(await run({ data: { barcode: manual.barcode }, context: { userId: "reporter", supabase: db } })).toEqual({ ok: false });
      expect(db.query.is).toHaveBeenCalledWith("hidden_at", null);
    }
    expect(writes.upsert).not.toHaveBeenCalled();
  });

  it("visible manual products queue a report for admin review", async () => {
    const db = callerQuery(manual);
    expect(await run({ data: { barcode: manual.barcode }, context: { userId: "reporter", supabase: db } })).toEqual({ ok: true });
    expect(writes.upsert).toHaveBeenCalledWith(
      { barcode: manual.barcode, reporter_id: "reporter", reported_name: "Tissues" },
      { onConflict: "barcode,reporter_id", ignoreDuplicates: true },
    );
  });

  it("a failed caller read cannot cause a privileged report write", async () => {
    const db = callerQuery(manual, { message: "denied" });
    expect(await run({ data: { barcode: manual.barcode }, context: { userId: "reporter", supabase: db } })).toEqual({ ok: false });
    expect(writes.upsert).not.toHaveBeenCalled();
  });

  it("reports failure when the report cannot be saved", async () => {
    writes.upsert.mockResolvedValue({ error: { message: "unavailable" } });
    expect(await run({ data: { barcode: manual.barcode }, context: { userId: "reporter", supabase: callerQuery(manual) } })).toEqual({ ok: false });
  });
});
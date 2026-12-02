import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useHousehold } from "@/lib/homestock";
import {
  defaultMultipliers,
  formatMoney,
  formatQuantity,
  formatUnitPrice,
  rankComparisonEntries,
} from "@/lib/price-comparison-math";
import { usePriceComparison, usePriceComparisonEntries } from "@/lib/price-comparisons";

export const Route = createFileRoute("/_authenticated/comparisons_/$comparisonId")({
  head: () => ({
    meta: [
      { title: "Compare brand prices — HomeStock" },
      { name: "description", content: "Rank saved grocery offers by their calculated unit price." },
      { property: "og:title", content: "Compare brand prices — HomeStock" },
      { property: "og:description", content: "Rank saved grocery offers by their calculated unit price." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ComparisonDetailPage,
});

const field =
  "w-full rounded-xl border border-border bg-surface-2 px-3 py-3 text-sm font-normal outline-none focus:border-brand";

function ComparisonDetailPage() {
  const { comparisonId } = Route.useParams();
  const { data: household } = useHousehold();
  const { data: comparison, isPending } = usePriceComparison(comparisonId, household?.id);
  const { data: entries } = usePriceComparisonEntries(comparisonId);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [brandName, setBrandName] = useState("");
  const [multipliers, setMultipliers] = useState<string[]>(["1"]);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const multiplierCount = comparison?.multiplier_labels.length ?? 0;
  // Initialize only when the selected setup changes, not on background query refreshes.
  useEffect(() => {
    if (multiplierCount === 0) return;
    setMultipliers(defaultMultipliers(multiplierCount).map(String));
    setBrandName("");
    setPrice("");
    setNote("");
    setEditingId(null);
    setConfirmDelete(false);
  }, [comparisonId, multiplierCount]);

  const ranked = rankComparisonEntries(entries ?? []);
  const numericPrice = Number(price);
  const numericMultipliers = multipliers.map(Number);
  const validEntry =
    !!brandName.trim() &&
    price !== "" &&
    Number.isFinite(numericPrice) &&
    numericPrice >= 0 &&
    multipliers.length === (comparison?.multiplier_labels.length ?? 0) &&
    numericMultipliers.every((value) => Number.isFinite(value) && value > 0);

  function resetForm() {
    setBrandName("");
    setPrice("");
    setNote("");
    setEditingId(null);
    setMultipliers(defaultMultipliers(comparison?.multiplier_labels.length ?? 1).map(String));
  }

  function editEntry(entryId: string) {
    const entry = (entries ?? []).find((candidate) => candidate.id === entryId);
    if (!entry) return;
    setEditingId(entry.id);
    setBrandName(entry.brand_name);
    setMultipliers(entry.multipliers.map(String));
    setPrice(String(entry.price));
    setNote(entry.note ?? "");
  }

  async function saveEntry(event: React.FormEvent) {
    event.preventDefault();
    if (!comparison || !household || !validEntry) return;
    setBusy(true);
    const payload = {
      brand_name: brandName.trim(),
      multipliers: numericMultipliers,
      price: numericPrice,
      note: note.trim() || null,
    };
    const response = editingId
      ? await supabase.from("price_comparison_entries").update(payload).eq("id", editingId).eq("comparison_id", comparison.id)
      : await supabase.from("price_comparison_entries").insert({
          ...payload,
          comparison_id: comparison.id,
          household_id: household.id,
        });
    setBusy(false);
    if (response.error) {
      toast.error("Couldn't save that entry. Check the figures and try again.");
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["price-comparison-entries", comparison.id] }),
      queryClient.invalidateQueries({ queryKey: ["household-comparison-entries", household.id] }),
    ]);
    toast.success(editingId ? "Entry updated" : "Entry added and ranked");
    resetForm();
  }

  async function removeEntry(entryId: string) {
    const { error } = await supabase.from("price_comparison_entries").delete().eq("id", entryId);
    if (error) {
      toast.error("Couldn't remove that entry. Try again.");
      return;
    }
    if (editingId === entryId) resetForm();
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["price-comparison-entries", comparisonId] }),
      queryClient.invalidateQueries({ queryKey: ["household-comparison-entries", household?.id] }),
    ]);
  }

  async function removeComparison() {
    if (!household) return;
    const { error } = await supabase
      .from("price_comparisons")
      .delete()
      .eq("id", comparisonId)
      .eq("household_id", household.id);
    if (error) {
      toast.error("Couldn't delete this comparison. Try again.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["price-comparisons", household.id] });
    navigate({ to: "/comparisons" });
  }

  if (isPending) {
    return <AppShell title="Unit price comparison"><p className="text-sm text-muted-foreground">Loading…</p></AppShell>;
  }

  if (!comparison) {
    return (
      <AppShell title="Unit price comparison">
        <p className="text-sm text-muted-foreground">This comparison isn't available in the selected home.</p>
        <Link to="/comparisons" className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-brand">Back to comparisons</Link>
      </AppShell>
    );
  }

  return (
    <AppShell title={comparison.name} subtitle={`Compare the cost per ${comparison.unit_label}`}>
      <Link to="/comparisons" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-muted-foreground">
        <ArrowLeft size={17} /> All comparisons
      </Link>

      <form onSubmit={saveEntry} className="mb-6 grid gap-4 rounded-2xl border border-border bg-card p-4">
        <div>
          <h2 className="text-sm font-bold">{editingId ? "Edit brand entry" : "2. Add a brand or offer"}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Every amount defaults to 1. Enter the price for the whole bundle.</p>
        </div>
        <label className="grid gap-1.5 text-sm font-bold">
          Brand or offer name
          <input
            required
            maxLength={120}
            value={brandName}
            onChange={(event) => setBrandName(event.target.value)}
            placeholder="Brand X"
            className={field}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {comparison.multiplier_labels.map((label, index) => (
            <label key={index} className="grid gap-1.5 text-sm font-bold">
              {label}
              <input
                required
                type="number"
                min={0.000001}
                step="any"
                inputMode="decimal"
                value={multipliers[index] ?? "1"}
                onChange={(event) =>
                  setMultipliers((current) =>
                    current.map((value, position) => position === index ? event.target.value : value),
                  )
                }
                className={field}
              />
            </label>
          ))}
        </div>
        <label className="grid gap-1.5 text-sm font-bold">
          Total bundle price ({comparison.currency_symbol})
          <input
            required
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="10.00"
            className={field}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">
          Store or note <span className="font-normal text-muted-foreground">(optional)</span>
          <input
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Weekend promotion at the local shop"
            className={field}
          />
        </label>
        <div className="flex gap-2">
          {editingId && (
            <button type="button" onClick={resetForm} className="min-h-12 flex-1 rounded-2xl border border-border px-4 text-sm font-semibold">
              Cancel
            </button>
          )}
          <button type="submit" disabled={!validEntry || busy} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            <Plus size={17} /> {busy ? "Saving…" : editingId ? "Save changes" : "Add & calculate"}
          </button>
        </div>
      </form>

      <section>
        <h2 className="mb-2 text-sm font-bold">Cheapest first · {ranked.length}</h2>
        {ranked.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Add two or more offers to see which gives you the lowest unit price.
          </div>
        )}
        <div className="grid gap-3">
          {ranked.map(({ entry, totalUnits: total, unitPrice: each, best, percentMore }) => (
            <article key={entry.id} className={`rounded-2xl border bg-card p-4 ${best ? "border-success" : "border-border"}`}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-sm font-bold">{entry.brand_name}</h3>
                  {best ? (
                    <span className="mt-1 inline-block rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-bold text-success">Best value</span>
                  ) : (
                    <span className="mt-1 inline-block text-xs font-semibold text-muted-foreground">+{percentMore.toFixed(1)}% vs best</span>
                  )}
                </div>
                <button onClick={() => editEntry(entry.id)} aria-label={`Edit ${entry.brand_name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground">
                  <Pencil size={16} />
                </button>
                <button onClick={() => removeEntry(entry.id)} aria-label={`Remove ${entry.brand_name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground">
                  <Trash2 size={16} />
                </button>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {entry.multipliers.map((value, index) => `${formatQuantity(Number(value))} ${comparison.multiplier_labels[index]}`).join(" × ")}
                {" = "}<strong className="text-foreground">{formatQuantity(total)} {comparison.unit_label}</strong>
              </p>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                <span className="text-sm text-muted-foreground">Bundle {formatMoney(Number(entry.price), comparison.currency_symbol)}</span>
                <strong className="text-lg text-brand">{formatUnitPrice(each, comparison.currency_symbol, comparison.unit_label)}</strong>
              </div>
              {entry.note && <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted-foreground">{entry.note}</p>}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-6 border-t border-border pt-4">
        {confirmDelete ? (
          <div className="rounded-2xl bg-danger-soft p-4" role="alertdialog">
            <p className="text-sm font-semibold">Delete {comparison.name} and all its brand entries?</p>
            <div className="mt-3 flex gap-2">
              <button onClick={removeComparison} className="min-h-11 flex-1 rounded-xl bg-destructive px-3 text-sm font-semibold text-destructive-foreground">Delete comparison</button>
              <button onClick={() => setConfirmDelete(false)} className="min-h-11 flex-1 rounded-xl border border-border px-3 text-sm font-semibold">Cancel</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-muted-foreground">Delete this comparison</button>
        )}
      </section>
    </AppShell>
  );
}

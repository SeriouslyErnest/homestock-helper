import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Calculator, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useHousehold } from "@/lib/homestock";
import {
  MAX_MULTIPLIERS,
  multiplierLabelError,
} from "@/lib/price-comparison-math";
import {
  useHouseholdComparisonEntries,
  usePriceComparisons,
} from "@/lib/price-comparisons";

export const Route = createFileRoute("/_authenticated/comparisons")({
  head: () => ({
    meta: [
      { title: "Unit price comparisons — HomeStock" },
      { name: "description", content: "Compare grocery deals by their true cost per unit." },
      { property: "og:title", content: "Unit price comparisons — HomeStock" },
      { property: "og:description", content: "Compare grocery deals by their true cost per unit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ComparisonsPage,
});

const field =
  "w-full rounded-xl border border-border bg-surface-2 px-3 py-3 text-sm font-normal outline-none focus:border-brand";

function ComparisonsPage() {
  const { data: household } = useHousehold();
  const { data: comparisons, isPending } = usePriceComparisons(household?.id);
  const { data: entries } = useHouseholdComparisonEntries(household?.id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [unitLabel, setUnitLabel] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState("$");
  const [labels, setLabels] = useState([""]);
  const [busy, setBusy] = useState(false);

  const labelError = multiplierLabelError(labels);
  const canSave =
    !!name.trim() && !!unitLabel.trim() && !!currencySymbol.trim() && !labelError && !busy;

  async function createComparison(event: React.FormEvent) {
    event.preventDefault();
    if (!household || !canSave) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("price_comparisons")
      .insert({
        household_id: household.id,
        name: name.trim(),
        unit_label: unitLabel.trim(),
        currency_symbol: currencySymbol.trim(),
        multiplier_labels: labels.map((label) => label.trim()),
      })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) {
      toast.error("Couldn't create that comparison. Check the details and try again.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["price-comparisons", household.id] });
    toast.success("Comparison created — now add the brands");
    navigate({ to: "/comparisons/$comparisonId", params: { comparisonId: data.id } });
  }

  return (
    <AppShell
      title="Unit price comparisons"
      subtitle="Work out which pack or promotion is genuinely cheapest."
    >
      <section className="mb-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
            <Calculator size={20} />
          </span>
          <div>
            <h2 className="text-sm font-bold">Set the rules once, then compare brands</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Example: 200 pulls × 4 packs × 5 bundles, with the total bundle price. HomeStock
              calculates the cost per pull.
            </p>
          </div>
        </div>
        {!creating && (
          <button
            onClick={() => setCreating(true)}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            <Plus size={17} /> New comparison
          </button>
        )}
      </section>

      {creating && (
        <form onSubmit={createComparison} className="mb-6 grid gap-4 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">1. Set up the product</h2>
            <button
              type="button"
              onClick={() => setCreating(false)}
              aria-label="Cancel new comparison"
              className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground"
            >
              <X size={18} />
            </button>
          </div>
          <label className="grid gap-1.5 text-sm font-bold">
            Product or category
            <input
              autoFocus
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Tissue paper"
              className={field}
            />
          </label>
          <div className="grid grid-cols-[1fr_5rem] gap-3">
            <label className="grid gap-1.5 text-sm font-bold">
              Final unit label
              <input
                required
                maxLength={60}
                value={unitLabel}
                onChange={(event) => setUnitLabel(event.target.value)}
                placeholder="pull"
                className={field}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold">
              Currency
              <input
                required
                maxLength={8}
                value={currencySymbol}
                onChange={(event) => setCurrencySymbol(event.target.value)}
                aria-label="Currency symbol"
                className={field}
              />
            </label>
          </div>
          <fieldset>
            <legend className="text-sm font-bold">Multiplier labels · up to {MAX_MULTIPLIERS}</legend>
            <p className="mb-2 mt-1 text-xs text-muted-foreground">
              Use labels such as “pulls per pack”, “packs per unit” and “units per bundle”.
            </p>
            <div className="grid gap-2">
              {labels.map((label, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    required
                    maxLength={60}
                    value={label}
                    onChange={(event) =>
                      setLabels((current) =>
                        current.map((value, position) =>
                          position === index ? event.target.value : value,
                        ),
                      )
                    }
                    aria-label={`Multiplier ${index + 1} label`}
                    placeholder={index === 0 ? "pulls per pack" : index === 1 ? "packs per unit" : "units per bundle"}
                    className={field}
                  />
                  <button
                    type="button"
                    disabled={labels.length === 1}
                    onClick={() => setLabels((current) => current.filter((_, position) => position !== index))}
                    aria-label={`Remove multiplier ${index + 1}`}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground disabled:opacity-30"
                  >
                    <X size={17} />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={labels.length >= MAX_MULTIPLIERS}
              onClick={() => setLabels((current) => [...current, ""])}
              className="mt-2 min-h-11 rounded-xl px-3 text-xs font-bold text-brand disabled:opacity-40"
            >
              + Add multiplier ({labels.length}/{MAX_MULTIPLIERS})
            </button>
          </fieldset>
          <button
            type="submit"
            disabled={!canSave}
            className="min-h-12 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save setup & add brands"}
          </button>
        </form>
      )}

      <section>
        <h2 className="mb-2 text-sm font-bold">Saved comparisons · {comparisons?.length ?? 0}</h2>
        {isPending && <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>}
        {!isPending && (comparisons?.length ?? 0) === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No comparisons yet. Create one for something your household buys regularly.
          </div>
        )}
        <div className="grid gap-2">
          {(comparisons ?? []).map((comparison) => {
            const count = (entries ?? []).filter((entry) => entry.comparison_id === comparison.id).length;
            return (
              <Link
                key={comparison.id}
                to="/comparisons/$comparisonId"
                params={{ comparisonId: comparison.id }}
                className="block rounded-2xl border border-border bg-card p-4 active:bg-surface-2"
              >
                <div className="flex items-center gap-3">
                  <strong className="min-w-0 flex-1 break-words text-sm">{comparison.name}</strong>
                  <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand">
                    {count} {count === 1 ? "entry" : "entries"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {comparison.multiplier_labels.join(" × ")} · per {comparison.unit_label}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { REQUEST_TAGS, type ShoppingItem } from "@/lib/homestock";

/** Edit a buy request without deleting and recreating it. */
export function ShoppingItemEditor({
  entry,
  householdId,
  onClose,
  onSaved,
}: {
  entry: ShoppingItem | null;
  householdId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(entry?.name ?? "");
    setQuantity(Number(entry?.quantity ?? 1));
    setNote(entry?.note ?? "");
    setTags(entry?.tags ?? []);
  }, [entry]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!entry || !householdId || !name.trim() || !Number.isFinite(quantity) || quantity <= 0) return;
    setBusy(true);
    const { error } = await supabase
      .from("shopping_items")
      .update({
        name: name.trim(),
        quantity,
        note: note.trim() || null,
        tags,
      })
      .eq("id", entry.id)
      .eq("household_id", householdId);
    setBusy(false);
    if (error) {
      toast.error("Couldn't save those changes. Try again.");
      return;
    }
    toast.success("Shopping item updated");
    onSaved();
    onClose();
  }

  return (
    <Dialog open={!!entry} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>Edit shopping item</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-bold">
            Item
            <input
              autoFocus
              required
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="rounded-xl border border-border bg-surface-2 px-3 py-3 text-sm font-normal outline-none focus:border-brand"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-bold">
            How many
            <input
              required
              type="number"
              min={0.01}
              step="any"
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              className="rounded-xl border border-border bg-surface-2 px-3 py-3 text-sm font-normal outline-none focus:border-brand"
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Hints for whoever shops</legend>
            <div className="flex flex-wrap gap-2">
              {REQUEST_TAGS.map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setTags((current) =>
                        selected ? current.filter((value) => value !== tag) : [...current, tag],
                      )
                    }
                    className={`min-h-11 rounded-full px-3 text-xs font-bold ${
                      selected
                        ? "bg-brand text-primary-foreground"
                        : "border border-border bg-surface-2 text-muted-foreground"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="grid gap-1.5 text-sm font-bold">
            Notes
            <textarea
              maxLength={1000}
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. the blue pack, not the green one"
              className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm font-normal outline-none focus:border-brand"
            />
          </label>
          <button
            type="submit"
            disabled={busy || !name.trim() || !Number.isFinite(quantity) || quantity <= 0}
            className="min-h-12 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save changes"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

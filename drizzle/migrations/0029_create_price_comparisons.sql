CREATE TABLE public.price_comparisons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name text NOT NULL,
  unit_label text NOT NULL,
  multiplier_labels text[] NOT NULL,
  currency_symbol text NOT NULL DEFAULT '$',
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT price_comparisons_name_length CHECK (char_length(name) BETWEEN 1 AND 120),
  CONSTRAINT price_comparisons_unit_length CHECK (char_length(unit_label) BETWEEN 1 AND 60),
  CONSTRAINT price_comparisons_currency_length CHECK (char_length(currency_symbol) BETWEEN 1 AND 8),
  CONSTRAINT price_comparisons_multiplier_count CHECK (cardinality(multiplier_labels) BETWEEN 1 AND 4)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_comparisons TO authenticated;
GRANT ALL ON public.price_comparisons TO service_role;
ALTER TABLE public.price_comparisons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view price comparisons" ON public.price_comparisons FOR SELECT TO authenticated
  USING (private.is_household_member(household_id));
CREATE POLICY "Members can add price comparisons" ON public.price_comparisons FOR INSERT TO authenticated
  WITH CHECK (private.is_household_member(household_id));
CREATE POLICY "Members can update price comparisons" ON public.price_comparisons FOR UPDATE TO authenticated
  USING (private.is_household_member(household_id)) WITH CHECK (private.is_household_member(household_id));
CREATE POLICY "Members can delete price comparisons" ON public.price_comparisons FOR DELETE TO authenticated
  USING (private.is_household_member(household_id));
CREATE INDEX price_comparisons_household_idx ON public.price_comparisons (household_id, created_at DESC);

CREATE TABLE public.price_comparison_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comparison_id uuid NOT NULL REFERENCES public.price_comparisons(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  brand_name text NOT NULL,
  multipliers numeric[] NOT NULL,
  price numeric NOT NULL,
  note text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT price_comparison_entries_brand_length CHECK (char_length(brand_name) BETWEEN 1 AND 120),
  CONSTRAINT price_comparison_entries_note_length CHECK (note IS NULL OR char_length(note) <= 500),
  CONSTRAINT price_comparison_entries_price_valid CHECK (price >= 0),
  CONSTRAINT price_comparison_entries_multiplier_count CHECK (cardinality(multipliers) BETWEEN 1 AND 4)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_comparison_entries TO authenticated;
GRANT ALL ON public.price_comparison_entries TO service_role;
ALTER TABLE public.price_comparison_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view comparison entries" ON public.price_comparison_entries FOR SELECT TO authenticated
  USING (private.is_household_member(household_id));
CREATE POLICY "Members can add comparison entries" ON public.price_comparison_entries FOR INSERT TO authenticated
  WITH CHECK (private.is_household_member(household_id));
CREATE POLICY "Members can update comparison entries" ON public.price_comparison_entries FOR UPDATE TO authenticated
  USING (private.is_household_member(household_id)) WITH CHECK (private.is_household_member(household_id));
CREATE POLICY "Members can delete comparison entries" ON public.price_comparison_entries FOR DELETE TO authenticated
  USING (private.is_household_member(household_id));
CREATE INDEX price_comparison_entries_household_idx ON public.price_comparison_entries (household_id, comparison_id, created_at DESC);
CREATE INDEX price_comparison_entries_comparison_idx ON public.price_comparison_entries (comparison_id);

CREATE OR REPLACE FUNCTION private.guard_price_comparison()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  label text;
BEGIN
  NEW.name := btrim(NEW.name);
  NEW.unit_label := btrim(NEW.unit_label);
  NEW.currency_symbol := btrim(NEW.currency_symbol);
  IF TG_OP = 'UPDATE' AND NEW.household_id IS DISTINCT FROM OLD.household_id THEN
    RAISE EXCEPTION 'comparison_household_immutable';
  END IF;
  IF cardinality(NEW.multiplier_labels) NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'comparison_requires_one_to_four_multipliers';
  END IF;
  FOREACH label IN ARRAY NEW.multiplier_labels LOOP
    label := btrim(label);
    IF char_length(label) NOT BETWEEN 1 AND 60 THEN
      RAISE EXCEPTION 'comparison_multiplier_label_invalid';
    END IF;
  END LOOP;
  IF TG_OP = 'UPDATE' AND cardinality(NEW.multiplier_labels) IS DISTINCT FROM cardinality(OLD.multiplier_labels)
     AND EXISTS (SELECT 1 FROM public.price_comparison_entries WHERE comparison_id = OLD.id) THEN
    RAISE EXCEPTION 'comparison_multiplier_count_locked_with_entries';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_price_comparison() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER price_comparison_guard BEFORE INSERT OR UPDATE ON public.price_comparisons
  FOR EACH ROW EXECUTE FUNCTION private.guard_price_comparison();
CREATE TRIGGER price_comparison_updated_at BEFORE UPDATE ON public.price_comparisons
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION private.guard_price_comparison_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  parent_record public.price_comparisons%ROWTYPE;
  value numeric;
BEGIN
  SELECT * INTO parent_record FROM public.price_comparisons WHERE id = NEW.comparison_id;
  IF NOT FOUND OR parent_record.household_id IS DISTINCT FROM NEW.household_id THEN
    RAISE EXCEPTION 'comparison_entry_household_mismatch';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.household_id IS DISTINCT FROM OLD.household_id OR NEW.comparison_id IS DISTINCT FROM OLD.comparison_id) THEN
    RAISE EXCEPTION 'comparison_entry_parent_immutable';
  END IF;
  NEW.brand_name := btrim(NEW.brand_name);
  NEW.note := NULLIF(btrim(NEW.note), '');
  IF cardinality(NEW.multipliers) IS DISTINCT FROM cardinality(parent_record.multiplier_labels) THEN
    RAISE EXCEPTION 'comparison_entry_multiplier_count_mismatch';
  END IF;
  FOREACH value IN ARRAY NEW.multipliers LOOP
    IF value IS NULL OR value <= 0 THEN
      RAISE EXCEPTION 'comparison_entry_multiplier_invalid';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_price_comparison_entry() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER price_comparison_entry_guard BEFORE INSERT OR UPDATE ON public.price_comparison_entries
  FOR EACH ROW EXECUTE FUNCTION private.guard_price_comparison_entry();
CREATE TRIGGER price_comparison_entry_updated_at BEFORE UPDATE ON public.price_comparison_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
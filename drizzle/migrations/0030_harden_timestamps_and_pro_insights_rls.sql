-- 1. Freeze server-assigned created_at (and household_id on update) on public.items
--    so callers cannot backdate items to manipulate private.item_within_plan().
CREATE OR REPLACE FUNCTION private.check_item_text() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
    NEW.household_id := OLD.household_id;
  END IF;
  IF length(NEW.name) > 200 THEN RAISE EXCEPTION 'Name is too long (max 200)'; END IF;
  IF length(coalesce(NEW.location,'')) > 100 THEN RAISE EXCEPTION 'Place is too long (max 100)'; END IF;
  IF length(coalesce(NEW.notes,'')) > 1000 THEN RAISE EXCEPTION 'Notes are too long (max 1000)'; END IF;
  IF length(NEW.category) > 60 OR length(NEW.unit) > 30 THEN RAISE EXCEPTION 'Value is too long'; END IF;
  IF length(coalesce(NEW.barcode,'')) > 32 THEN RAISE EXCEPTION 'Barcode is too long'; END IF;
  IF NEW.image_url IS NOT NULL AND (NEW.image_url !~ '^https://' OR length(NEW.image_url) > 1000) THEN
    NEW.image_url := NULL;
  END IF;
  IF NEW.quantity > 1000000 OR NEW.min_quantity > 1000000 OR NEW.min_quantity < 0 THEN
    RAISE EXCEPTION 'Quantity out of range';
  END IF;
  RETURN NEW;
END $$;

-- 2. Freeze created_at on public.household_members so members cannot backdate their
--    join timestamp to jump ahead in ownership succession.
CREATE OR REPLACE FUNCTION public.guard_membership_role_change()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT private.is_household_owner(OLD.household_id)
       AND coalesce(current_setting('homestock.succession', true), '') <> 'on' THEN
      RAISE EXCEPTION 'Only an owner can change a member role';
    END IF;
  END IF;
  IF NEW.household_id IS DISTINCT FROM OLD.household_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Membership identity cannot be changed';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Membership join time cannot be changed';
  END IF;
  RETURN NEW;
END;
$function$;

-- 3. Restrict direct reads of raw inventory_events to Pro households only,
--    matching stock_snapshots.
DROP POLICY IF EXISTS "Members can view household activity" ON public.inventory_events;
CREATE POLICY "Members of Pro homes can view household activity"
  ON public.inventory_events FOR SELECT TO authenticated
  USING (private.is_household_member(household_id) AND public.household_is_pro(household_id));

-- 4. Aggregate-only RPC for free-tier "use up" item sorting (count + last use
--    date over the last 60 days; never exposes raw events, deltas, or restocks).
CREATE OR REPLACE FUNCTION public.household_item_usage(_household_id uuid)
RETURNS TABLE (item_id uuid, consume_count integer, last_consumed_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.item_id,
         count(*)::integer AS consume_count,
         max(e.created_at) AS last_consumed_at
  FROM public.inventory_events e
  WHERE e.household_id = _household_id
    AND e.kind = 'consume'
    AND e.item_id IS NOT NULL
    AND e.created_at >= now() - interval '60 days'
    AND private.is_household_member(_household_id)
  GROUP BY e.item_id
$$;

REVOKE ALL ON FUNCTION public.household_item_usage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.household_item_usage(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION private.is_household_member(_household_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT private.account_approved(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = _household_id AND user_id = auth.uid()
  )
$$;
CREATE OR REPLACE FUNCTION private.is_household_owner(_household_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT private.account_approved(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = _household_id AND user_id = auth.uid() AND role = 'owner'
  )
$$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['items','shopping_items','households','household_members','inventory_events','stock_snapshots','price_comparisons','price_comparison_entries'] LOOP
    EXECUTE format('CREATE POLICY "Account approval required" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.account_approved(auth.uid())) WITH CHECK (private.account_approved(auth.uid()))', t);
  END LOOP;
END $$;
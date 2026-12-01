import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PriceComparison, PriceComparisonEntry } from "./price-comparison-math";

export function usePriceComparisons(householdId: string | undefined) {
  return useQuery({
    queryKey: ["price-comparisons", householdId],
    enabled: !!householdId,
    queryFn: async (): Promise<PriceComparison[]> => {
      const { data, error } = await supabase
        .from("price_comparisons")
        .select("*")
        .eq("household_id", householdId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PriceComparison[];
    },
  });
}

export function usePriceComparison(comparisonId: string, householdId: string | undefined) {
  return useQuery({
    queryKey: ["price-comparison", comparisonId, householdId],
    enabled: !!householdId && !!comparisonId,
    queryFn: async (): Promise<PriceComparison | null> => {
      const { data, error } = await supabase
        .from("price_comparisons")
        .select("*")
        .eq("id", comparisonId)
        .eq("household_id", householdId!)
        .maybeSingle();
      if (error) throw error;
      return (data as PriceComparison | null) ?? null;
    },
  });
}

export function usePriceComparisonEntries(comparisonId: string | undefined) {
  return useQuery({
    queryKey: ["price-comparison-entries", comparisonId],
    enabled: !!comparisonId,
    queryFn: async (): Promise<PriceComparisonEntry[]> => {
      const { data, error } = await supabase
        .from("price_comparison_entries")
        .select("*")
        .eq("comparison_id", comparisonId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PriceComparisonEntry[];
    },
  });
}

export function useHouseholdComparisonEntries(householdId: string | undefined) {
  return useQuery({
    queryKey: ["household-comparison-entries", householdId],
    enabled: !!householdId,
    queryFn: async (): Promise<Pick<PriceComparisonEntry, "id" | "comparison_id">[]> => {
      const { data, error } = await supabase
        .from("price_comparison_entries")
        .select("id, comparison_id")
        .eq("household_id", householdId!);
      if (error) throw error;
      return (data ?? []) as Pick<PriceComparisonEntry, "id" | "comparison_id">[];
    },
  });
}

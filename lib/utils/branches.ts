import { createClient } from "@/lib/supabase/client";
import { logger } from "@/lib/utils/logger";
import type { Branch } from "@/lib/types";

/**
 * Gets the main/default branch ID
 * Main branch is identified by is_main = true column
 * Falls back to first branch if no main is explicitly set
 */
export async function getMainBranchId(): Promise<string | null> {
  const supabase = createClient();

  try {
    // ✅ FIX: Query by is_main column instead of heuristic name matching
    const { data: mainBranch, error: mainError } = await supabase
      .from("branches")
      .select("id")
      .eq("is_main", true)
      .limit(1)
      .maybeSingle();

    if (!mainError && mainBranch) {
      return (mainBranch as any).id;
    }

    // Fallback: Get the first branch (if no main is set)
    const { data: branches, error: firstError } = await supabase
      .from("branches")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1);

    if (!firstError && branches && branches.length > 0) {
      return (branches[0] as any).id;
    }

    return null;
  } catch (error: unknown) {
    logger.error("Error getting main branch ID", error, { context: "getMainBranchId" });
    return null;
  }
}

/**
 * Gets the main branch with full details
 */
export async function getMainBranch(): Promise<Branch | null> {
  const supabase = createClient();

  try {
    // ✅ FIX: Query by is_main column instead of heuristic name matching
    const { data: mainBranch, error: mainError } = await supabase
      .from("branches")
      .select("*")
      .eq("is_main", true)
      .limit(1)
      .maybeSingle();

    if (!mainError && mainBranch) {
      return mainBranch as Branch;
    }

    // Fallback: Get the first branch
    const { data: branches, error: firstError } = await supabase
      .from("branches")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1);

    if (!firstError && branches && branches.length > 0) {
      return branches[0] as Branch;
    }

    return null;
  } catch (error: unknown) {
    logger.error("Error getting main branch", error, { context: "getMainBranch" });
    return null;
  }
}


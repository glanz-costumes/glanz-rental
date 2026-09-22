import type { SupabaseClient } from "@supabase/supabase-js";
import { useUserStore } from "@/lib/stores/useUserStore";
import { logger } from "@/lib/utils/logger";

/**
 * Company-wide settings source.
 *
 * GST, UPI and invoice branding are COMPANY-level settings controlled by the
 * super admin from Profile → GST Settings. They are stored on the super
 * admin's profile row and must apply to every order/bill regardless of which
 * staff member creates it.
 *
 * RLS allows all authenticated users to SELECT all profiles, so non-admin
 * users can read these settings directly.
 */

export interface CompanySettings {
  gst_enabled: boolean;
  gst_rate: number;
  gst_included: boolean;
  gst_number?: string;
  upi_id?: string;
  company_name?: string;
  company_address?: string;
  company_logo_url?: string;
  invoice_terms?: string;
  show_qr_code?: boolean;
  show_terms?: boolean;
}

const COMPANY_SETTINGS_FIELDS =
  "gst_enabled, gst_rate, gst_included, gst_number, upi_id, company_name, company_address, company_logo_url, invoice_terms, show_qr_code, show_terms";

/** Shape of the company settings columns on the profiles table. */
interface CompanyProfileRow {
  gst_enabled: boolean | null;
  gst_rate: string | number | null;
  gst_included: boolean | null;
  gst_number: string | null;
  upi_id: string | null;
  company_name: string | null;
  company_address: string | null;
  company_logo_url: string | null;
  invoice_terms: string | null;
  show_qr_code: boolean | null;
  show_terms: boolean | null;
}

/**
 * Fetch the company-wide settings from the super admin's profile.
 * Returns null if the fetch fails (callers keep their current values).
 */
export async function fetchCompanySettings(
  supabase: SupabaseClient
): Promise<CompanySettings | null> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select(COMPANY_SETTINGS_FIELDS)
      .eq("role", "super_admin")
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const row = data as unknown as CompanyProfileRow;

    return {
      gst_enabled: row.gst_enabled ?? false,
      gst_rate:
        row.gst_rate != null ? parseFloat(String(row.gst_rate)) : 5.0,
      gst_included: row.gst_included ?? false,
      gst_number: row.gst_number ?? undefined,
      upi_id: row.upi_id ?? undefined,
      company_name: row.company_name ?? undefined,
      company_address: row.company_address ?? undefined,
      company_logo_url: row.company_logo_url ?? undefined,
      invoice_terms: row.invoice_terms ?? undefined,
      show_qr_code: row.show_qr_code ?? false,
      show_terms: row.show_terms ?? false,
    };
  } catch (error) {
    logger.warn("Could not fetch company settings", {
      context: "company-settings",
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Merge company-wide settings into the current user store entry so that order
 * calculations, invoices and branding use the admin's settings for every role.
 * The super admin's own profile IS the company settings, so nothing is merged
 * for them.
 *
 * Returns true if the store was updated.
 */
export async function syncCompanySettingsIntoUserStore(
  supabase: SupabaseClient
): Promise<boolean> {
  const user = useUserStore.getState().user;
  if (!user || user.role === "super_admin") return false;

  const settings = await fetchCompanySettings(supabase);
  if (!settings) return false;

  // Read the latest user state again (may have changed while fetching)
  const latest = useUserStore.getState().user;
  if (!latest || latest.role === "super_admin") return false;

  if (
    latest.gst_enabled === settings.gst_enabled &&
    latest.gst_rate === settings.gst_rate &&
    latest.gst_included === settings.gst_included &&
    latest.gst_number === settings.gst_number
  ) {
    return false;
  }

  useUserStore.getState().setUser({
    ...latest,
    gst_enabled: settings.gst_enabled,
    gst_rate: settings.gst_rate,
    gst_included: settings.gst_included,
    gst_number: settings.gst_number,
  });
  return true;
}

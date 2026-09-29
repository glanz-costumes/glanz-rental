"use client";

import { MobileNav } from "@/components/layout/mobile-nav";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useUserStore } from "@/lib/stores/useUserStore";
import { createClient } from "@/lib/supabase/client";
import { getMainBranch, getMainBranchId } from "@/lib/utils/branches";
import type { Branch } from "@/lib/types";
import { useQueryClient } from "@tanstack/react-query";
import { prefetchCustomers, prefetchStaff, prefetchBranches } from "@/lib/utils/prefetch";
import { fetchCompanySettings } from "@/lib/utils/company-settings";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname(); // Must be called before any conditional returns
  const { user, setUser } = useUserStore();
  const queryClient = useQueryClient();

  // ✅ FIX: Use useRef to store stable supabase client reference
  // This prevents the dependency array from changing size between renders
  const supabaseRef = useRef(createClient());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { session },
      } = await supabaseRef.current.auth.getSession();

      if (!session) {
        router.push("/login");
        return;
      }

      // ✅ FIX: Always fetch fresh profile data from database on refresh
      // This ensures we get the latest data and can reset branch_id for super_admin
      const { data: profileData } = await supabaseRef.current
        .from("profiles")
        .select("*, branch:branches(*)")
        .eq("id", session.user.id)
        .single();

      if (profileData) {
        // Type assertion for profile data
        const profile = profileData as any;

        // ✅ FIX: Get persisted user state directly from store (includes hydrated localStorage data)
        // This preserves manual branch selection for super_admin across refreshes
        // Use getState() to get the current state, which includes persisted data
        const persistedUser = useUserStore.getState().user;

        // ✅ FIX: For shop admins (branch_admin, staff), always use main branch (ignore persisted selection)
        // For super_admin, preserve persisted branch_id if it exists, otherwise use main branch
        let branchId: string | null = null;
        let branch: Branch | null = null;

        if (profile.role === "super_admin") {
          // ✅ STRICT BRANCH FILTERING: Super admin must always have a branch selected
          // Preserve persisted branch_id if it exists, otherwise default to main branch
          if (persistedUser?.branch_id && persistedUser.id === profile.id) {
            // Only use persisted branch_id if it's for the same user
            branchId = persistedUser.branch_id;
            branch = persistedUser.branch || null;
          } else {
            // ✅ STRICT: No persisted branch - ALWAYS use main branch as default for super_admin
            // This ensures strict branch filtering - super admin always sees data for a specific branch
            const mainBranchId = await getMainBranchId();
            if (mainBranchId) {
              branchId = mainBranchId;
              const mainBranch = await getMainBranch();
              branch = mainBranch || null;
            } else {
              // Fallback: If no main branch found, fetch branches and use first available
              // This should never happen, but ensures branch_id is never null
              const { data: branchesData } = await supabaseRef.current
                .from("branches")
                .select("id, name, address, phone, is_main")
                .order("is_main", { ascending: false })
                .limit(1);
              
              if (branchesData && branchesData.length > 0) {
                const firstBranch = branchesData[0] as any;
                branchId = firstBranch.id;
                branch = firstBranch as Branch;
              }
            }
          }
        } else {
          // For shop admins (branch_admin, staff), always use main branch (they can't switch)
          const mainBranchId = await getMainBranchId();
          branchId = mainBranchId || profile.branch_id; // Use main branch or fallback to profile branch_id

          // Fetch branch details if we have a branch_id
          if (branchId) {
            // If we got main branch ID, fetch its details
            if (mainBranchId) {
              const mainBranch = await getMainBranch();
              branch = mainBranch || null;
            } else {
              // Use the branch from profile if main branch not found
              branch = profile.branch || null;
            }
          }
        }

        // ✅ COMPANY-WIDE SETTINGS: GST, UPI and invoice branding are
        // company-level settings controlled by the super admin (Profile → GST
        // Settings). For non-admin roles they are read from the super admin's
        // profile so every order/bill uses the admin's GST settings
        // regardless of who creates the order.
        const ownInvoiceSettings = {
          upi_id: profile.upi_id ?? undefined,
          company_name: profile.company_name ?? undefined,
          company_address: profile.company_address ?? undefined,
          company_logo_url: profile.company_logo_url ?? undefined,
          invoice_terms: profile.invoice_terms ?? undefined,
          show_qr_code: profile.show_qr_code ?? false,
          show_terms: profile.show_terms ?? false,
        };
        let companySettings = {
          gst_number: profile.gst_number ?? undefined,
          gst_enabled: profile.gst_enabled ?? false,
          gst_rate: profile.gst_rate ? parseFloat(String(profile.gst_rate)) : undefined,
          gst_included: profile.gst_included ?? false,
          ...ownInvoiceSettings,
        };

        if (profile.role !== "super_admin") {
          const fetched = await fetchCompanySettings(supabaseRef.current);
          if (fetched) {
            companySettings = {
              gst_number: fetched.gst_number,
              gst_enabled: fetched.gst_enabled,
              gst_rate: fetched.gst_rate,
              gst_included: fetched.gst_included,
              upi_id: fetched.upi_id,
              company_name: fetched.company_name,
              company_address: fetched.company_address,
              company_logo_url: fetched.company_logo_url,
              invoice_terms: fetched.invoice_terms,
              show_qr_code: fetched.show_qr_code,
              show_terms: fetched.show_terms,
            };
          }
        }

        setUser({
          id: profile.id,
          username: profile.username,
          role: profile.role,
          branch_id: branchId,
          full_name: profile.full_name,
          phone: profile.phone,
          gst_number: companySettings.gst_number,
          gst_enabled: companySettings.gst_enabled,
          gst_rate: companySettings.gst_rate,
          gst_included: companySettings.gst_included,
          upi_id: companySettings.upi_id,
          company_name: companySettings.company_name,
          company_address: companySettings.company_address,
          company_logo_url: companySettings.company_logo_url,
          invoice_terms: companySettings.invoice_terms,
          show_qr_code: companySettings.show_qr_code,
          show_terms: companySettings.show_terms,
          branch: branch || undefined,
        });

        // ✅ FIX: Invalidate and refetch all queries after setting branch_id so they refetch with new branch
        if (branchId) {
          // Use a longer timeout to ensure pages have mounted and queries are initialized
          setTimeout(() => {
            queryClient.invalidateQueries();
            // ✅ FIX: Also explicitly refetch active queries for immediate data loading
            queryClient.refetchQueries({ type: 'active' });
          }, 300);
        }
      }
      setLoading(false);
    };

    checkUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty array is now safe - supabase is stored in ref, router and setUser are stable

  // ⚡ Prefetch common routes on mount for instant navigation
  useEffect(() => {
    // Prefetch common pages
    router.prefetch("/customers");
    router.prefetch("/staff");
    router.prefetch("/branches");
    router.prefetch("/orders");
    router.prefetch("/team");
    
    // Prefetch data for instant loading
    if (user) {
      const branchId = user.role === "super_admin" ? null : user.branch_id;
      prefetchCustomers(queryClient).catch(() => {}); // Silent fail
      prefetchStaff(branchId, queryClient).catch(() => {}); // Silent fail
      prefetchBranches(queryClient).catch(() => {}); // Silent fail
    }
  }, [router, queryClient, user?.id]); // Only re-run if user changes

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f9fb]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#273492]" />
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#f7f9fb] flex flex-col overflow-hidden">
      {/* Desktop Sidebar - Only on desktop */}
      <DesktopSidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col md:ml-[260px] min-w-0 overflow-hidden">
        {/* Page Content - Scrollable with optimized rendering */}
        <main
          data-scroll-container="true"
          className="flex-1 overflow-y-auto pb-28 md:pb-6 overscroll-contain"
          style={{
            WebkitOverflowScrolling: "touch",
            willChange: "scroll-position", // Optimize scrolling performance
          }}
        >
          <div className="min-h-full">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}

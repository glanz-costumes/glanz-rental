"use client";

import { useUserStore } from "@/lib/stores/useUserStore";
import { Building2, MapPin, Phone, Edit, Trash2, Crown } from "lucide-react";
import { 
  PageHeader, 
  EmptyState, 
  ActionButton, 
  LoadingState, 
  ErrorState,
  PageContainer,
  DeleteConfirmationDialog,
  StandardButton
} from "@/components/shared";
import { useBranches, useDeleteBranch, useSetMainBranch } from "@/lib/queries/branches";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RouteGuard } from "@/components/auth/route-guard";
import { useToast } from "@/components/ui/toast";
import { handleApiError } from "@/lib/utils/error-handler";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { getMainBranchId } from "@/lib/utils/branches";
import { cn } from "@/lib/utils/cn";

export default function BranchesPage() {
  const { user } = useUserStore();
  const router = useRouter();
  const { showToast } = useToast();
  const { data: branches, isLoading, error } = useBranches();
  const deleteBranchMutation = useDeleteBranch();
  const setMainBranchMutation = useSetMainBranch();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [mainBranchId, setMainBranchId] = useState<string | null>(null);
  const [isSettingMain, setIsSettingMain] = useState<string | null>(null);

  // ✅ OPTIMIZED: Load main branch ID to check if branch can be deleted
  useEffect(() => {
    const loadMainBranchId = async () => {
      const mainId = await getMainBranchId();
      setMainBranchId(mainId);
    };
    // ✅ Only load when branches data actually changes (not on every branches object change)
    if (branches) {
      loadMainBranchId();
    }
  }, [branches?.length]); // ✅ Use length instead of entire branches array

  // ✅ OPTIMIZED: Memoize delete click handler
  const handleDeleteClick = useCallback((branch: { id: string; name: string }) => {
    setBranchToDelete(branch);
    setShowDeleteDialog(true);
  }, []);

  // ✅ OPTIMIZED: Memoize delete handler
  const handleDelete = useCallback(async () => {
    if (!branchToDelete) return;

    setIsDeleting(true);
    try {
      await deleteBranchMutation.mutateAsync(branchToDelete.id);
      showToast("Branch deleted successfully", "success");
      setShowDeleteDialog(false);
      setBranchToDelete(null);
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "deleteBranch" });
      showToast(errorMessage, "error");
    } finally {
      setIsDeleting(false); // ✅ Always reset loading state
    }
  }, [branchToDelete, deleteBranchMutation, showToast]);

  // ✅ OPTIMIZED: Memoize set as main handler
  const handleSetAsMain = useCallback(async (branchId: string, branchName: string) => {
    setIsSettingMain(branchId);
    try {
      await setMainBranchMutation.mutateAsync(branchId);
      setMainBranchId(branchId);
      showToast(`"${branchName}" is now the main branch`, "success");
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "setMainBranch" });
      showToast(errorMessage, "error");
    } finally {
      setIsSettingMain(null);
    }
  }, [setMainBranchMutation, showToast]);

  // ✅ OPTIMIZED: Memoize delete dialog description
  const deleteDialogDescription = useMemo(() => {
    if (mainBranchId === branchToDelete?.id) {
      return (
        <>
          <strong className="text-red-600">Cannot delete main branch:</strong> "{branchToDelete?.name}" is the main/default branch and cannot be removed.
          <br /><br />
          This branch is required for the system to function properly.
        </>
      );
    }
    return (
      <>
        Are you sure you want to delete "{branchToDelete?.name}"? This action cannot be undone.
        <br /><br />
        <strong className="text-red-600">Warning:</strong> This will also delete all orders associated with this branch.
        Staff members assigned to this branch will have their branch assignment removed.
      </>
    );
  }, [mainBranchId, branchToDelete]);

  return (
    <RouteGuard allowedRoles={["super_admin"]} redirectTo="/orders">
      <PageContainer className="pb-24">
        <PageHeader
          title="Branches"
          description={branches ? `${branches.length} branch${branches.length !== 1 ? "es" : ""}` : undefined}
          actions={
            <Link href="/branches/new">
              <ActionButton label="Add Branch" onClick={() => { }} />
            </Link>
          }
        />

        <div className="mt-6">
          {isLoading ? (
            <LoadingState message="Loading branches..." variant="cards" />
          ) : error ? (
            <ErrorState message="Failed to load branches" />
          ) : !branches || branches.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-16 w-16" />}
              title="No branches yet"
              description="Create your first branch to get started"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {branches.map((branch) => {
                // ⚡ Simple check (no need for useMemo in map)
                const isMainBranch = mainBranchId === branch.id;
                
                return (
                  <Card key={branch.id} className={cn(
                    "p-6 hover:shadow-md transition-shadow group",
                    branch.is_main && "border-2 border-[#273492] bg-[#273492]/5"
                  )}>
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className={cn(
                          "p-2 rounded-lg flex-shrink-0",
                          branch.is_main ? "bg-[#273492]" : "bg-[#273492]/10"
                        )}>
                          {branch.is_main ? (
                            <Crown className="h-5 w-5 text-white" />
                          ) : (
                            <Building2 className="h-5 w-5 text-[#273492]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-semibold text-gray-900 truncate">{branch.name}</h3>
                            {branch.is_main && (
                              <Badge className="bg-[#273492] text-white text-xs px-2 py-0.5 flex-shrink-0">
                                Main
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Link href={`/branches/${branch.id}/edit`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Edit branch"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </Link>
                        {/* ✅ FIX: Disable delete button for main branch */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className={cn(
                            "h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity",
                            mainBranchId === branch.id && "opacity-30 cursor-not-allowed"
                          )}
                          onClick={() => {
                            if (isMainBranch) {
                              showToast("Cannot delete the main branch. This is the default branch and cannot be removed.", "error");
                              return;
                            }
                            handleDeleteClick(branch);
                          }}
                          disabled={isDeleting && branchToDelete?.id === branch.id || isMainBranch} // ⚡ Use memoized value
                          title={isMainBranch ? "Main branch cannot be deleted" : "Delete branch"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        {/* Set as Main button - only show for non-main branches */}
                        {!branch.is_main && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-[#273492] hover:text-[#1f2a7a] hover:bg-[#273492]/10 opacity-0 group-hover:opacity-100 transition-opacity text-xs"
                            onClick={() => handleSetAsMain(branch.id, branch.name)}
                            disabled={isSettingMain === branch.id}
                            title="Set as main branch"
                          >
                            {isSettingMain === branch.id ? (
                              <span className="flex items-center gap-1">
                                <div className="animate-spin rounded-full h-3 w-3 border-2 border-[#273492] border-t-transparent" />
                              </span>
                            ) : (
                              <span className="flex items-center gap-1">
                                <Crown className="h-3 w-3" />
                                Set Main
                              </span>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      {branch.address && (
                        <div className="flex items-start gap-2 text-sm text-gray-600">
                          <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          <span className="line-clamp-2">{branch.address}</span>
                        </div>
                      )}
                      {branch.phone && (
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Phone className="h-4 w-4 flex-shrink-0" />
                          <span>{branch.phone}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* ✅ REUSABLE: Delete Confirmation Dialog */}
        <DeleteConfirmationDialog
          open={showDeleteDialog}
          onOpenChange={setShowDeleteDialog}
          title="Delete Branch"
          description={deleteDialogDescription}
          itemName={branchToDelete?.name}
          onConfirm={handleDelete}
          onCancel={() => setBranchToDelete(null)}
          isDeleting={isDeleting}
          disabled={mainBranchId === branchToDelete?.id}
          confirmLabel={mainBranchId === branchToDelete?.id ? "Cannot Delete Main Branch" : "Delete Branch"}
          variant={mainBranchId === branchToDelete?.id ? "warning" : "default"}
        />
      </PageContainer>
    </RouteGuard>
  );
}


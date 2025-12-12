/**
 * Staff Card Component
 * 
 * Reusable card component for displaying staff member information
 * 
 * @module components/staff/staff-card
 */

import { memo, useMemo, useCallback } from "react";
import Link from "next/link";
import { Phone, Building2, Shield, Edit, Trash2, CheckCircle2, XCircle, Power } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import {
  getRoleBadgeColor,
  getRoleLabel,
  getRoleIcon,
  getRoleAccentColor,
  getRoleAvatarBg,
  getRoleIconColor,
} from "@/lib/utils/staff";
import type { StaffCardProps } from "@/lib/types/staff";

/**
 * Staff Card Component
 * 
 * Displays staff member information in a card format with role-based styling
 * 
 * @param props - StaffCardProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <StaffCard
 *   member={staffMember}
 *   canEdit={true}
 *   canDelete={false}
 *   onEdit={handleEdit}
 *   onDelete={handleDelete}
 * />
 * ```
 */
export const StaffCard = memo(function StaffCard({
  member,
  canEdit,
  canDelete,
  canToggleActive = false,
  onEdit,
  onDelete,
  onToggleActive,
  isDeleting = false,
  isTogglingActive = false,
}: StaffCardProps) {
  const RoleIcon = getRoleIcon(member.role);
  const isActive = member.is_active !== false; // Default to true if undefined

  return (
    <Card 
      className="group relative overflow-hidden transition-all duration-300 bg-white border border-gray-200 hover:border-[#273492]/30 hover:shadow-lg"
    >
      {/* Gradient accent bar */}
      <div 
        className={cn("absolute top-0 left-0 right-0 h-1", getRoleAccentColor(member.role))}
        aria-hidden="true"
      />

      <div className="p-6">
        {/* Header Section */}
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-4 flex-1 min-w-0">
            {/* Avatar with role icon */}
            <div 
              className={cn(
                "relative flex-shrink-0 rounded-xl p-3 shadow-sm",
                getRoleAvatarBg(member.role)
              )}
              aria-hidden="true"
            >
              <RoleIcon className={cn("h-6 w-6", getRoleIconColor(member.role))} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-bold mb-1 truncate text-gray-900">
                {member.full_name}
              </h3>
              <p className="text-sm truncate text-gray-500">
                @{member.username}
              </p>
            </div>
          </div>
        </div>

        {/* Role Badge and Status */}
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <Badge 
            className={cn(
              getRoleBadgeColor(member.role),
              "text-xs font-semibold px-3 py-1 shadow-sm"
            )}
            aria-label={`Role: ${getRoleLabel(member.role)}`}
          >
            {getRoleLabel(member.role)}
          </Badge>
          
          {/* Active/Inactive Status Badge */}
          {member.role !== "super_admin" && (
            <Badge
              className={cn(
                "text-xs font-semibold px-3 py-1 shadow-sm flex items-center gap-1.5",
                isActive
                  ? "bg-green-100 text-green-700 border border-green-300"
                  : "bg-red-100 text-red-700 border border-red-300"
              )}
              aria-label={`Status: ${isActive ? "Active" : "Inactive"}`}
            >
              {isActive ? (
                <>
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Active
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3" aria-hidden="true" />
                  Inactive
                </>
              )}
            </Badge>
          )}
        </div>

        {/* Details Section */}
        <div className="space-y-3 mb-4">
          {member.phone && (
            <div className="flex items-center gap-3 p-2.5 bg-gray-50 rounded-lg border border-gray-100">
              <div className="p-1.5 bg-white rounded-md shadow-sm" aria-hidden="true">
                <Phone className="h-4 w-4 text-gray-600" />
              </div>
              <a
                href={`tel:${member.phone}`}
                className="text-sm font-medium text-gray-700 hover:text-[#273492] transition-colors flex-1 truncate"
                aria-label={`Call ${member.full_name} at ${member.phone}`}
              >
                {member.phone}
              </a>
            </div>
          )}
          {member.branch && (
            <div className="flex items-center gap-3 p-2.5 bg-gray-50 rounded-lg border border-gray-100">
              <div className="p-1.5 bg-white rounded-md shadow-sm" aria-hidden="true">
                <Building2 className="h-4 w-4 text-gray-600" />
              </div>
              <span className="text-sm font-medium text-gray-700 flex-1 truncate">
                {member.branch.name}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="pt-4 border-t border-gray-200">
          <div className="flex items-center justify-between gap-3">
            {/* Super Admin Indicator */}
            {member.role === "super_admin" && (
              <div 
                className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 border border-purple-200 rounded-lg"
                aria-label="Super admin account - protected"
              >
                <Shield className="h-3 w-3 text-purple-600" aria-hidden="true" />
                <span className="text-xs font-medium text-purple-700">Protected</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 ml-auto">
              {/* Toggle Active/Inactive Button */}
              {canToggleActive && onToggleActive && member.role !== "super_admin" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onToggleActive(member)}
                  disabled={isTogglingActive}
                  className={cn(
                    "h-8 px-3 text-xs font-semibold",
                    isActive
                      ? "text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                      : "text-green-600 hover:text-green-700 hover:bg-green-50"
                  )}
                  title={isActive ? "Deactivate staff member" : "Activate staff member"}
                  aria-label={isActive ? `Deactivate ${member.full_name}` : `Activate ${member.full_name}`}
                >
                  {isTogglingActive ? (
                    <div 
                      className="animate-spin rounded-full h-3 w-3 border-2 border-current border-t-transparent"
                      aria-label="Toggling status..."
                    />
                  ) : (
                    <>
                      <Power className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                      {isActive ? "Deactivate" : "Activate"}
                    </>
                  )}
                </Button>
              )}

              {/* Edit Button */}
              {canEdit && (
                <Link href={`/staff/${member.id}/edit`} aria-label={`Edit ${member.full_name}`}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-3 text-xs font-semibold"
                    title="Edit staff member"
                  >
                    <Edit className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                    Edit
                  </Button>
                </Link>
              )}

              {/* Delete Button */}
              {canDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(member)}
                  disabled={isDeleting}
                  className="h-8 px-3 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50"
                  title="Delete staff member"
                  aria-label={`Delete ${member.full_name}`}
                >
                  {isDeleting ? (
                    <div 
                      className="animate-spin rounded-full h-3 w-3 border-2 border-current border-t-transparent"
                      aria-label="Deleting..."
                    />
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                      Delete
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
});


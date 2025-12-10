"use client";

import { ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { StandardButton } from "./standard-button";

interface DeleteConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string | ReactNode;
  itemName?: string;
  onConfirm: () => void;
  onCancel?: () => void;
  isDeleting?: boolean;
  disabled?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "warning"; // default = normal delete, warning = cannot delete
}

/**
 * Reusable Delete Confirmation Dialog Component
 * Used consistently across branches, staff, and other delete operations
 * 
 * @example
 * <DeleteConfirmationDialog
 *   open={showDeleteDialog}
 *   onOpenChange={setShowDeleteDialog}
 *   title="Delete Branch"
 *   description="Are you sure you want to delete this branch?"
 *   itemName={branch.name}
 *   onConfirm={handleDelete}
 *   isDeleting={isDeleting}
 *   disabled={isMainBranch}
 * />
 */
export function DeleteConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  itemName,
  onConfirm,
  onCancel,
  isDeleting = false,
  disabled = false,
  confirmLabel,
  cancelLabel = "Cancel",
  variant = "default",
}: DeleteConfirmationDialogProps) {
  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    }
    onOpenChange(false);
  };

  const handleConfirm = () => {
    if (!disabled && !isDeleting) {
      onConfirm();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={handleCancel}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <StandardButton
            variant="outline"
            onClick={handleCancel}
            disabled={isDeleting}
          >
            {cancelLabel}
          </StandardButton>
          <StandardButton
            variant="destructive"
            onClick={handleConfirm}
            disabled={isDeleting || disabled}
            loading={isDeleting}
          >
            {confirmLabel || (variant === "warning" ? "Cannot Delete" : "Delete")}
          </StandardButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


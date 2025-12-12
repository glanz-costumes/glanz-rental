/**
 * Order Empty State Component
 * 
 * Reusable component for displaying empty state when no orders are found
 * 
 * @module components/orders/order-empty-state
 */

import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { StandardButton } from "@/components/shared/standard-button";
import { Package, Plus } from "lucide-react";

interface OrderEmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Order Empty State Component
 * 
 * Displays empty state when no orders are found
 * 
 * @example
 * ```tsx
 * <OrderEmptyState
 *   title="No orders found"
 *   description="Create your first order to get started"
 *   actionLabel="New Order"
 *   onAction={() => router.push("/orders/new")}
 * />
 * ```
 */
export function OrderEmptyState({
  title = "No orders found",
  description = "Create your first order to get started",
  actionLabel = "New Order",
  onAction,
}: OrderEmptyStateProps) {
  const router = useRouter();

  return (
    <Card className="text-center py-16 bg-white/80 backdrop-blur-sm rounded-xl border-2 border-gray-200/60 shadow-lg animate-fade-in">
      <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
      <p className="text-gray-700 font-bold text-xl mb-2">{title}</p>
      <p className="text-gray-500 text-sm mb-8">{description}</p>
      <StandardButton
        onClick={onAction || (() => router.push("/orders/new"))}
        variant="default"
        icon={Plus}
        className="premium-hover bg-gradient-to-r from-[#273492] to-[#1f2a7a] hover:from-[#1f2a7a] hover:to-[#273492] shadow-lg hover:shadow-xl"
      >
        {actionLabel}
      </StandardButton>
    </Card>
  );
}


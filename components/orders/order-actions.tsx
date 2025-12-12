/**
 * Order Actions Component
 * 
 * Reusable component for order action buttons (Start Rental, Cancel, View, etc.)
 * 
 * @module components/orders/order-actions
 */

import { memo, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { 
  PlayCircle, 
  X, 
  Eye, 
  Package 
} from "lucide-react";
import { getOrderCategory } from "@/domain/orders";
import type { Order } from "@/lib/types";

interface OrderActionsProps {
  order: Order;
  canCancel: boolean;
  onStartRental?: (orderId: string) => void;
  onCancel?: (orderId: string) => void;
  isStartingRental?: boolean;
  className?: string;
}

/**
 * Order Actions Component
 * 
 * Displays action buttons for an order based on its status
 * 
 * @example
 * ```tsx
 * <OrderActions
 *   order={order}
 *   canCancel={canCancelOrder(order)}
 *   onStartRental={handleStartRental}
 *   onCancel={handleCancel}
 * />
 * ```
 */
export const OrderActions = memo(function OrderActions({
  order,
  canCancel,
  onStartRental,
  onCancel,
  isStartingRental = false,
  className = "",
}: OrderActionsProps) {
  const orderCategory = useMemo(() => getOrderCategory(order), [order]);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {orderCategory === "scheduled" && onStartRental && (
        <Tooltip content="Start Rental">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onStartRental(order.id)}
            disabled={isStartingRental}
            className="h-9 w-9 p-0 text-orange-600 hover:text-orange-700 hover:bg-orange-50 premium-hover rounded-lg"
          >
            <PlayCircle className="h-4 w-4" />
          </Button>
        </Tooltip>
      )}

      {canCancel && onCancel && (
        <Tooltip content="Cancel Order">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onCancel(order.id)}
            className="h-9 w-9 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 premium-hover rounded-lg"
          >
            <X className="h-4 w-4" />
          </Button>
        </Tooltip>
      )}

      {(orderCategory === "ongoing" || orderCategory === "late") && (
        <Tooltip content="Check Products">
          <Link href={`/orders/${order.id}`}>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 w-9 p-0 text-[#273492] hover:text-[#1f2a7a] hover:bg-[#273492]/10 premium-hover rounded-lg"
            >
              <Package className="h-4 w-4" />
            </Button>
          </Link>
        </Tooltip>
      )}

      <Tooltip content="View Details">
        <Link href={`/orders/${order.id}`}>
          <Button
            variant="ghost"
            size="sm"
            className="h-9 w-9 p-0 text-gray-600 hover:text-gray-700 hover:bg-gray-50 premium-hover rounded-lg"
          >
            <Eye className="h-4 w-4" />
          </Button>
        </Link>
      </Tooltip>
    </div>
  );
});


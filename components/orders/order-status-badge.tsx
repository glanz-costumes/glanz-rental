/**
 * Order Status Badge Component
 * 
 * Reusable component for displaying order status with appropriate styling
 * 
 * @module components/orders/order-status-badge
 */

import { memo, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { 
  Calendar, 
  PlayCircle, 
  CheckCircle, 
  AlertTriangle, 
  Package, 
  Flag 
} from "lucide-react";
import { getOrderCategory } from "@/domain/orders";
import type { Order } from "@/lib/types";

interface OrderStatusBadgeProps {
  order: Order;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Order Status Badge Component
 * 
 * Displays order status with appropriate icon and color based on order category
 * 
 * @example
 * ```tsx
 * <OrderStatusBadge order={order} />
 * ```
 */
export const OrderStatusBadge = memo(function OrderStatusBadge({ 
  order, 
  className = "",
  size = "md"
}: OrderStatusBadgeProps) {
  const orderCategory = useMemo(() => getOrderCategory(order), [order]);
  const sizeClasses = {
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5"
  };
  const iconSize = sizeClasses[size];
  const paddingClasses = {
    sm: "px-2 py-1",
    md: "px-3 py-1.5",
    lg: "px-4 py-2"
  };
  const padding = paddingClasses[size];

  if (orderCategory === "cancelled") {
    return (
      <Badge className={`bg-gray-500 text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm ${className}`}>
        <AlertTriangle className={iconSize} />
        Cancelled
      </Badge>
    );
  }

  if (orderCategory === "partially_returned") {
    return (
      <Badge className={`bg-orange-500 text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm ${className}`}>
        <Package className={iconSize} />
        Partial
      </Badge>
    );
  }

  if (orderCategory === "flagged") {
    return (
      <Badge className={`bg-yellow-500 text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm ${className}`}>
        <AlertTriangle className={iconSize} />
        Flagged
      </Badge>
    );
  }

  if (orderCategory === "scheduled") {
    return (
      <Badge className={`bg-blue-500 text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm ${className}`}>
        <Calendar className={iconSize} />
        Scheduled
      </Badge>
    );
  }

  if (orderCategory === "late") {
    return (
      <Badge className={`bg-red-500 text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm pulse-glow ${className}`}>
        <AlertTriangle className={iconSize} />
        Late
      </Badge>
    );
  }

  if (orderCategory === "ongoing") {
    return (
      <Badge className={`bg-orange-500 text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm ${className}`}>
        <PlayCircle className={iconSize} />
        Ongoing
      </Badge>
    );
  }

  // Default: returned/completed
  return (
    <Badge className={`bg-[#273492] text-white flex items-center gap-1.5 w-fit ${padding} shadow-sm ${className}`}>
      <CheckCircle className={iconSize} />
      Returned
    </Badge>
  );
});


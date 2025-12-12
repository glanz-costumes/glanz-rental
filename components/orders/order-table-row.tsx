/**
 * Order Table Row Component
 * 
 * Reusable component for rendering order rows in table view
 * 
 * @module components/orders/order-table-row
 */

import { memo, useMemo } from "react";
import Link from "next/link";
import { TableRow, TableCell } from "@/components/ui/table";
import { Phone } from "lucide-react";
import { format } from "date-fns";
import { differenceInHours, differenceInDays } from "date-fns";
import { getOrderCategory } from "@/domain/orders";
import { OrderStatusBadge } from "./order-status-badge";
import { OrderActions } from "./order-actions";
import type { Order } from "@/lib/types";

interface OrderTableRowProps {
  order: Order;
  canCancel: boolean;
  onStartRental?: (orderId: string) => void;
  onCancel?: (orderId: string) => void;
  isStartingRental?: boolean;
  onClick?: () => void;
}

/**
 * Order Table Row Component
 * 
 * Renders a single order row in the orders table
 * 
 * @example
 * ```tsx
 * <OrderTableRow
 *   order={order}
 *   canCancel={canCancelOrder(order)}
 *   onStartRental={handleStartRental}
 *   onCancel={handleCancel}
 * />
 * ```
 */
export const OrderTableRow = memo(function OrderTableRow({
  order,
  canCancel,
  onStartRental,
  onCancel,
  isStartingRental = false,
  onClick,
}: OrderTableRowProps) {
  const startDate = order.start_datetime || order.start_date;
  const endDate = order.end_datetime || order.end_date;
  
  // Memoize calculations
  const duration = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const totalDays = differenceInDays(end, start);
    const totalHours = differenceInHours(end, start);
    const days = Math.max(1, totalDays);
    const hours = totalHours % 24;
    return { days, hours };
  }, [startDate, endDate]);

  return (
    <TableRow
      className="group cursor-pointer hover:bg-gray-50/50 transition-colors duration-200"
      onClick={onClick}
    >
      <TableCell className="py-4">
        <Link
          href={`/orders/${order.id}`}
          className="text-sm font-bold text-gray-900 hover:text-[#273492] transition-colors duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {order.invoice_number}
        </Link>
      </TableCell>
      <TableCell className="py-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-gray-900">
            {order.customer?.name || "Unknown Customer"}
          </span>
          {order.customer?.phone && (
            <span className="text-xs text-gray-500">
              {order.customer.phone}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="py-4">
        <div className="flex flex-col gap-1">
          <div className="text-sm text-gray-900 tabular-nums font-medium">
            {format(new Date(startDate), "dd MMM, HH:mm")} → {format(new Date(endDate), "dd MMM, HH:mm")}
          </div>
          <div className="text-xs text-gray-500">
            {duration.days} day{duration.days !== 1 ? "s" : ""} • {duration.hours} hour{duration.hours !== 1 ? "s" : ""}
          </div>
        </div>
      </TableCell>
      <TableCell className="py-4 align-middle">
        <OrderStatusBadge order={order} />
      </TableCell>
      <TableCell className="py-4 align-middle">
        <Link
          href={`tel:${order.customer?.phone || ""}`}
          className="text-sm text-gray-900 hover:text-[#273492] flex items-center gap-2 transition-all duration-200 group-hover:translate-x-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Phone className="h-4 w-4 text-gray-500" />
          <span className="tabular-nums font-semibold">{order.customer?.phone || "N/A"}</span>
        </Link>
      </TableCell>
      <TableCell className="py-4 align-middle" onClick={(e) => e.stopPropagation()}>
        <OrderActions
          order={order}
          canCancel={canCancel}
          onStartRental={onStartRental}
          onCancel={onCancel}
          isStartingRental={isStartingRental}
        />
      </TableCell>
    </TableRow>
  );
});


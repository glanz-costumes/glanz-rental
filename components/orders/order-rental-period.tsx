/**
 * Order Rental Period Component
 * 
 * Reusable component for displaying rental period information
 * 
 * @module components/orders/order-rental-period
 */

import { memo, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, CalendarDays, CheckCircle, Clock } from "lucide-react";
import { formatDateTime } from "@/lib/utils/date";
import { formatCurrency, isOrderLate } from "@/domain/orders";
import { calculateDays } from "@/lib/utils/date";
import type { Order } from "@/lib/types";

interface OrderRentalPeriodProps {
  order: Order;
  className?: string;
}

/**
 * Order Rental Period Component
 * 
 * Displays rental period with start date, end date, duration, and late fee if applicable
 * 
 * @example
 * ```tsx
 * <OrderRentalPeriod order={order} />
 * ```
 */
export const OrderRentalPeriod = memo(function OrderRentalPeriod({ order, className = "" }: OrderRentalPeriodProps) {
  const startDate = (order as any).start_datetime || order.start_date;
  const endDate = (order as any).end_datetime || order.end_date;
  
  // Memoize calculations
  const days = useMemo(() => calculateDays(startDate, endDate), [startDate, endDate]);
  const late = useMemo(() => isOrderLate(order), [order]);
  
  // Get the latest actual return date from all items (items can be returned at different times)
  const actualReturnDate = useMemo(() => {
    if (!order.items || order.items.length === 0) return null;
    
    const returnDates = order.items
      .map((item) => item.actual_return_date)
      .filter((date): date is string => Boolean(date))
      .map((date) => new Date(date))
      .sort((a, b) => b.getTime() - a.getTime()); // Sort descending to get latest
    
    return returnDates.length > 0 ? returnDates[0].toISOString() : null;
  }, [order.items]);

  return (
    <Card
      className={`p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover ${className}`}
      style={{
        animation: "fadeInUp 0.5s ease-out 0.2s forwards",
        opacity: 0,
        willChange: "transform, opacity",
      }}
    >
      <h3 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
        <Calendar className="h-5 w-5 text-[#273492]" />
        Rental Period
      </h3>
      <div className={`grid gap-4 ${actualReturnDate ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-2"}`}>
        <div className={`p-5 rounded-xl border-2 transition-all duration-300 premium-hover bg-gradient-to-br from-gray-50 to-blue-50/30 border-gray-200`}>
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Start Date</p>
          <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#273492]" />
            {formatDateTime(startDate)}
          </p>
        </div>
        <div className={`p-5 rounded-xl border-2 transition-all duration-300 premium-hover ${late ? "bg-red-50/50 border-red-200 pulse-glow" : "bg-gradient-to-br from-gray-50 to-blue-50/30 border-gray-200"
          }`}>
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">End Date</p>
          <p className={`text-sm font-bold flex items-center gap-2 ${late ? "text-red-600" : "text-gray-900"
            }`}>
            <CalendarDays className="h-4 w-4" />
            {formatDateTime(endDate)}
          </p>
        </div>
        {actualReturnDate && (
          <div className={`p-5 rounded-xl border-2 transition-all duration-300 premium-hover ${late ? "bg-red-50/50 border-red-200" : "bg-gradient-to-br from-green-50 to-green-50/30 border-green-200"
            }`}>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Actual Return Date</p>
            <p className={`text-sm font-bold flex items-center gap-2 ${late ? "text-red-600" : "text-green-700"
              }`}>
              <CheckCircle className="h-4 w-4" />
              {formatDateTime(actualReturnDate)}
            </p>
          </div>
        )}
      </div>
      <div className="mt-5 pt-5 border-t border-gray-200/60 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-[#273492]" />
          <span className="text-sm text-gray-600 font-medium">
            Duration: <span className="font-bold text-gray-900">{days} {days === 1 ? "day" : "days"}</span>
          </span>
        </div>
        {late && order.late_fee && order.late_fee > 0 && (
          <Badge className="bg-red-500 text-white px-3 py-1.5 pulse-glow shadow-sm">
            Late Fee: {formatCurrency(order.late_fee)}
          </Badge>
        )}
      </div>
    </Card>
  );
});


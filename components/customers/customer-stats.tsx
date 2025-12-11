/**
 * Customer Stats Component
 * 
 * Displays customer statistics (total orders, total spent, active orders, active deposits)
 * 
 * @module components/customers/customer-stats
 */

import { Card } from "@/components/ui/card";
import { ShoppingBag, TrendingUp, Clock, Shield } from "lucide-react";
import { formatCurrency } from "@/lib/utils/date";
import { calculateCustomerStats } from "@/domain/customers";
import type { Order } from "@/lib/types";

export interface CustomerStatsProps {
  orders: Order[] | undefined;
  isLoading?: boolean;
}

/**
 * Customer Stats Component
 * 
 * Displays customer statistics in a card grid layout
 * 
 * @param props - CustomerStatsProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <CustomerStats orders={orders} isLoading={isLoading} />
 * ```
 */
export function CustomerStats({ orders, isLoading = false }: CustomerStatsProps) {
  const stats = calculateCustomerStats(orders);
  const { totalOrders, totalSpent, activeOrders, activeDeposits } = stats;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-5 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-24 mb-2" />
            <div className="h-8 bg-gray-200 rounded w-16" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Orders */}
      <Card className="p-5 bg-gradient-to-br from-blue-50 to-blue-100/50 border-blue-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-blue-600 uppercase tracking-wide mb-1">
              Total Orders
            </p>
            <p className="text-2xl font-bold text-blue-900">{totalOrders}</p>
          </div>
          <div className="p-3 bg-blue-200/50 rounded-lg">
            <ShoppingBag className="h-6 w-6 text-blue-700" aria-hidden="true" />
          </div>
        </div>
      </Card>

      {/* Total Spent */}
      <Card className="p-5 bg-gradient-to-br from-green-50 to-green-100/50 border-green-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-green-600 uppercase tracking-wide mb-1">
              Total Spent
            </p>
            <p className="text-2xl font-bold text-green-900">{formatCurrency(totalSpent)}</p>
          </div>
          <div className="p-3 bg-green-200/50 rounded-lg">
            <TrendingUp className="h-6 w-6 text-green-700" aria-hidden="true" />
          </div>
        </div>
      </Card>

      {/* Active Rentals */}
      <Card className="p-5 bg-gradient-to-br from-purple-50 to-purple-100/50 border-purple-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-purple-600 uppercase tracking-wide mb-1">
              Active Rentals
            </p>
            <p className="text-2xl font-bold text-purple-900">{activeOrders}</p>
          </div>
          <div className="p-3 bg-purple-200/50 rounded-lg">
            <Clock className="h-6 w-6 text-purple-700" aria-hidden="true" />
          </div>
        </div>
      </Card>

      {/* Active Deposits */}
      <Card className="p-5 bg-gradient-to-br from-amber-50 to-amber-100/50 border-amber-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-amber-600 uppercase tracking-wide mb-1">
              Active Deposits
            </p>
            <p className="text-2xl font-bold text-amber-900">{formatCurrency(activeDeposits)}</p>
          </div>
          <div className="p-3 bg-amber-200/50 rounded-lg">
            <Shield className="h-6 w-6 text-amber-700" aria-hidden="true" />
          </div>
        </div>
      </Card>
    </div>
  );
}


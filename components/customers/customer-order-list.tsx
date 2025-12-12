/**
 * Customer Order List Component
 * 
 * Displays customer order history with filtering and sorting
 * 
 * @module components/customers/customer-order-list
 */

import { useState, useMemo } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectItem } from "@/components/ui/select";
import { formatDate, formatCurrency, getOrderStatus } from "@/lib/utils/date";
import type { Order } from "@/lib/types";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

export interface CustomerOrderListProps {
  orders: Order[] | undefined;
  isLoading?: boolean;
  customerId: string;
}

type SortField = "date" | "amount" | "status";
type SortDirection = "asc" | "desc";

/**
 * Customer Order List Component
 * 
 * Displays customer order history with filtering and sorting capabilities
 * 
 * @param props - CustomerOrderListProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <CustomerOrderList 
 *   orders={orders} 
 *   isLoading={isLoading}
 *   customerId={customerId}
 * />
 * ```
 */
export function CustomerOrderList({ 
  orders, 
  isLoading = false,
  customerId 
}: CustomerOrderListProps) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const getStatusBadge = (order: Order) => {
    const status = getOrderStatus(order.start_date, order.end_date, order.status);
    const variants: Record<string, { bg: string; text: string }> = {
      active: { bg: "bg-green-100 text-green-700", text: "Ongoing" },
      pending_return: { bg: "bg-red-100 text-red-700", text: "Pending Return" },
      completed: { bg: "bg-gray-100 text-gray-700", text: "Completed" },
      scheduled: { bg: "bg-blue-100 text-blue-700", text: "Scheduled" },
      partially_returned: { bg: "bg-orange-100 text-orange-700", text: "Partial" },
    };
    const variant = variants[status] || variants.completed;
    return <Badge className={`${variant.bg} border-0 text-xs`}>{variant.text}</Badge>;
  };

  const filteredAndSortedOrders = useMemo(() => {
    if (!orders || orders.length === 0) return [];

    let filtered = orders;

    // Filter by status
    if (statusFilter !== "all") {
      filtered = filtered.filter((order) => {
        const status = getOrderStatus(order.start_date, order.end_date, order.status);
        return status === statusFilter;
      });
    }

    // Sort orders
    filtered = [...filtered].sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "date":
          const dateA = new Date(a.created_at || 0).getTime();
          const dateB = new Date(b.created_at || 0).getTime();
          comparison = dateA - dateB;
          break;
        case "amount":
          comparison = (a.total_amount || 0) - (b.total_amount || 0);
          break;
        case "status":
          const statusA = getOrderStatus(a.start_date, a.end_date, a.status);
          const statusB = getOrderStatus(b.start_date, b.end_date, b.status);
          comparison = statusA.localeCompare(statusB);
          break;
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return filtered;
  }, [orders, statusFilter, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const SortButton = ({ field, label }: { field: SortField; label: string }) => (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => handleSort(field)}
      className="h-8 px-2 text-xs font-semibold text-gray-600 hover:text-gray-900"
    >
      {label}
      {sortField === field ? (
        sortDirection === "asc" ? (
          <ArrowUp className="h-3 w-3 ml-1" />
        ) : (
          <ArrowDown className="h-3 w-3 ml-1" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />
      )}
    </Button>
  );

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="space-y-4">
          <div className="h-6 bg-gray-200 rounded w-32 animate-pulse" />
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (!orders || orders.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-gray-500">No orders found for this customer</p>
      </Card>
    );
  }

  return (
    <Card className="p-6 rounded-xl border border-gray-200 shadow-sm bg-white">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Order History</h2>
          <p className="text-sm text-gray-500">
            {filteredAndSortedOrders.length} of {orders.length} orders
          </p>
        </div>
      </div>

      {/* Filters and Sort */}
      <div className="flex flex-wrap items-center gap-4 mb-6 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <label htmlFor="order-filter-select" className="text-xs font-semibold text-gray-600">Filter:</label>
          <Select
            id="order-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 text-sm"
          >
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="pending_return">Pending Return</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="partially_returned">Partially Returned</SelectItem>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-gray-600">Sort:</label>
          <SortButton field="date" label="Date" />
          <SortButton field="amount" label="Amount" />
          <SortButton field="status" label="Status" />
        </div>
      </div>

      {/* Order List */}
      <div className="space-y-3">
        {filteredAndSortedOrders.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>No orders match the selected filter</p>
          </div>
        ) : (
          filteredAndSortedOrders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="block p-4 rounded-lg border border-gray-200 hover:border-[#273492]/40 hover:shadow-md transition-all bg-white"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="font-semibold text-gray-900">
                      {order.invoice_number}
                    </span>
                    {getStatusBadge(order)}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span>{formatDate(order.start_date)}</span>
                    <span className="text-gray-400">→</span>
                    <span>{formatDate(order.end_date)}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-gray-900">{formatCurrency(order.total_amount)}</p>
                  <p className="text-xs text-gray-500">
                    {formatDate(order.created_at, "dd MMM yyyy")}
                  </p>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </Card>
  );
}


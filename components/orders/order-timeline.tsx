"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrderTimeline, type OrderTimelineEvent } from "@/lib/queries/order-timeline";
import { useOrder } from "@/lib/queries/orders";
import { useUserStore } from "@/lib/stores/useUserStore";
import type { OrderItem } from "@/lib/types";
import { formatDateTime } from "@/lib/utils/date";
import {
  FileText,
  Calendar,
  PlayCircle,
  CheckCircle,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface OrderTimelineProps {
  orderId: string;
}

interface TimelineStep {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  timestamp: string;
  staffName: string;
}

export function OrderTimeline({ orderId }: OrderTimelineProps) {
  const { data: events, isLoading, error } = useOrderTimeline(orderId);
  const { data: order } = useOrder(orderId);
  const { user: currentUser } = useUserStore();

  // Helper function to get staff name with fallbacks
  const getStaffName = (event?: OrderTimelineEvent, fallbackStaff?: any): string => {
    // Priority 1: Event user_name
    if (event?.user_name && event.user_name !== "Unknown") {
      return event.user_name;
    }
    
    // Priority 2: Order staff (from staff relation)
    if (fallbackStaff) {
      if (typeof fallbackStaff === 'object') {
        if (fallbackStaff.full_name) return fallbackStaff.full_name;
        if (fallbackStaff.username) return fallbackStaff.username;
      }
    }
    
    // Priority 3: Current user (as last resort)
    if (currentUser) {
      if (currentUser.full_name) return currentUser.full_name;
      if (currentUser.username) return currentUser.username;
    }
    
    return "Unknown";
  };

  // Build simplified timeline steps from order data and events
  const buildTimelineSteps = (): TimelineStep[] => {
    const steps: TimelineStep[] = [];

    if (!order) return steps;

    // Note: staff information is not included in Order type, using null as fallback
    const orderStaff = null;

    // 1. Order Created (always show)
    const createdEvent = events?.find(e => e.action === "order_created");
    if (createdEvent || order.created_at) {
      steps.push({
        id: "created",
        label: "Order Created",
        icon: <FileText className="h-4 w-4" />,
        color: "bg-blue-500 text-white border-blue-600",
        timestamp: createdEvent?.created_at || order.created_at,
        staffName: getStaffName(createdEvent, orderStaff),
      });
    }

    // 2. Scheduled (if status is scheduled)
    if (order.status === "scheduled") {
      const scheduledEvent = events?.find(e => e.action === "order_scheduled" || (e.action === "status_changed" && e.new_status === "scheduled"));
      steps.push({
        id: "scheduled",
        label: "Scheduled",
        icon: <Calendar className="h-4 w-4" />,
        color: "bg-indigo-100 text-indigo-700 border-indigo-200",
        timestamp: scheduledEvent?.created_at || order.created_at,
        staffName: getStaffName(scheduledEvent, orderStaff),
      });
    }

    // 3. Ongoing (if status is active)
    if (order.status === "active") {
      const startedEvent = events?.find(e => e.action === "rental_started" || (e.action === "status_changed" && e.new_status === "active"));
      steps.push({
        id: "ongoing",
        label: "Ongoing",
        icon: <PlayCircle className="h-4 w-4" />,
        color: "bg-green-100 text-green-700 border-green-200",
        timestamp: startedEvent?.created_at || order.start_datetime || order.start_date || order.created_at,
        staffName: getStaffName(startedEvent, orderStaff),
      });
    }

    // 4. Returned (if items have been returned)
    const hasReturns = order.items?.some((item: OrderItem) => 
      item.return_status === 'returned' || 
      (item.returned_quantity && item.returned_quantity > 0)
    );
    if (hasReturns) {
      const returnEvent = events?.find(e => 
        e.action === "marked_returned" || 
        e.action === "item_returned" || 
        e.action === "all_items_returned" ||
        (e.action === "status_changed" && (e.new_status === "completed" || e.new_status === "partially_returned"))
      );
      steps.push({
        id: "returned",
        label: "Returned",
        icon: <CheckCircle className="h-4 w-4" />,
        color: "bg-green-100 text-green-700 border-green-200",
        timestamp: returnEvent?.created_at || order.items?.find((item: OrderItem) => item.actual_return_date)?.actual_return_date || order.updated_at || order.created_at,
        staffName: getStaffName(returnEvent, orderStaff),
      });
    }

    // 5. Partially Returned (if status is partially_returned)
    if (order.status === "partially_returned") {
      const partialEvent = events?.find(e => 
        e.action === "partial_return" || 
        (e.action === "status_changed" && e.new_status === "partially_returned")
      );
      steps.push({
        id: "partially_returned",
        label: "Partially Returned",
        icon: <CheckCircle2 className="h-4 w-4" />,
        color: "bg-yellow-100 text-yellow-700 border-yellow-200",
        timestamp: partialEvent?.created_at || order.updated_at || order.created_at,
        staffName: getStaffName(partialEvent, orderStaff),
      });
    }

    // 6. Flagged/Damaged (if flagged or has damage fees)
    const hasDamage = order.damage_fee_total && order.damage_fee_total > 0;
    if (order.status === "flagged" || hasDamage) {
      const flaggedEvent = events?.find(e => 
        e.action === "status_changed" && e.new_status === "flagged"
      );
      steps.push({
        id: "flagged",
        label: hasDamage ? "Damaged" : "Flagged",
        icon: <AlertTriangle className="h-4 w-4" />,
        color: "bg-red-100 text-red-700 border-red-200",
        timestamp: flaggedEvent?.created_at || order.updated_at || order.created_at,
        staffName: getStaffName(flaggedEvent, orderStaff),
      });
    }

    // 7. Refunded (if security deposit was refunded)
    if (order.security_deposit_refunded || (order.security_deposit_refunded_amount && order.security_deposit_refunded_amount > 0)) {
      const refundEvent = events?.find(e => e.action?.includes("refund"));
      steps.push({
        id: "refunded",
        label: "Refunded",
        icon: <RotateCcw className="h-4 w-4" />,
        color: "bg-purple-100 text-purple-700 border-purple-200",
        timestamp: refundEvent?.created_at || order.security_deposit_refund_date || order.updated_at || order.created_at,
        staffName: getStaffName(refundEvent, orderStaff),
      });
    }

    // 8. Completed (if status is completed)
    if (order.status === "completed") {
      const completedEvent = events?.find(e => 
        e.action === "order_completed" || 
        (e.action === "status_changed" && e.new_status === "completed")
      );
      steps.push({
        id: "completed",
        label: "Completed",
        icon: <CheckCircle className="h-4 w-4" />,
        color: "bg-green-500 text-white border-green-600",
        timestamp: completedEvent?.created_at || order.updated_at || order.created_at,
        staffName: getStaffName(completedEvent, orderStaff),
      });
    }

    // Sort by timestamp (oldest first)
    return steps.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  };

  const timelineSteps = buildTimelineSteps();

  if (isLoading) {
    return (
      <Card className="p-6 rounded-xl border border-gray-200 shadow-sm bg-white">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Order Timeline</h2>
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6 rounded-xl border border-gray-200 shadow-sm bg-white">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Order Timeline</h2>
        <div className="text-center py-8">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500">Failed to load timeline</p>
        </div>
      </Card>
    );
  }

  if (timelineSteps.length === 0) {
    return (
      <Card className="p-6 rounded-xl border border-gray-200 shadow-sm bg-white">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Order Timeline</h2>
        <div className="text-center py-8">
          <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No timeline events yet</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 md:p-8 rounded-xl border border-gray-200 shadow-sm bg-white">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900 mb-1">Order Timeline</h2>
        <p className="text-sm text-gray-500">Key order milestones</p>
      </div>

      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gradient-to-b from-gray-300 via-gray-200 to-gray-300" />

        <div className="space-y-3">
          {timelineSteps.map((step, index) => {
            const isLast = index === timelineSteps.length - 1;
            const iconBgColor = step.color.split(" ")[0];
            
            return (
              <div key={step.id} className="relative flex items-start gap-3 pl-1">
                {/* Timeline dot */}
                <div className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                  isLast ? "bg-white border-[#273492]" : "bg-white border-gray-300"
                } shadow-sm`}>
                  <div className={`${iconBgColor} rounded-full p-1.5 flex items-center justify-center`}>
                    {step.icon}
                  </div>
                </div>

                {/* Step content */}
                <div className="flex-1 min-w-0 pt-0.5 pb-2">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={`${step.color} text-xs font-semibold px-2 py-0.5`}>
                          {step.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{formatDateTime(step.timestamp, true)}</span>
                        <span className="text-gray-400">•</span>
                        <span>{step.staffName}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}


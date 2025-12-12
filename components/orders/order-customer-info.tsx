/**
 * Order Customer Info Component
 * 
 * Reusable component for displaying customer information
 * 
 * @module components/orders/order-customer-info
 */

import { memo } from "react";
import Link from "next/link";
import { User, Phone, ExternalLink } from "lucide-react";
import type { Customer } from "@/lib/types";

interface OrderCustomerInfoProps {
  customer: Customer | null | undefined;
  className?: string;
}

/**
 * Order Customer Info Component
 * 
 * Displays customer name and phone with link to customer page
 * 
 * @example
 * ```tsx
 * <OrderCustomerInfo customer={order.customer} />
 * ```
 */
export const OrderCustomerInfo = memo(function OrderCustomerInfo({ customer, className = "" }: OrderCustomerInfoProps) {
  if (!customer) {
    return (
      <div className={`pt-6 border-t border-gray-200/60 ${className}`}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-200 to-gray-100 flex items-center justify-center shadow-sm">
            <User className="h-6 w-6 text-gray-400" />
          </div>
          <div>
            <p className="text-base font-bold text-gray-500">Unknown Customer</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`pt-6 border-t border-gray-200/60 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#273492]/20 to-[#273492]/10 flex items-center justify-center shadow-sm premium-hover">
            <User className="h-6 w-6 text-[#273492]" />
          </div>
          <div>
            <Link
              href={`/customers/${customer.id}`}
              className="text-base font-bold text-gray-900 hover:text-[#273492] transition-all duration-200 flex items-center gap-2 group"
            >
              {customer.name || "Unknown Customer"}
              <ExternalLink className="h-4 w-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </Link>
            {customer.phone && (
              <a
                href={`tel:${customer.phone}`}
                className="text-sm text-gray-600 hover:text-[#273492] transition-all duration-200 flex items-center gap-2 mt-1"
              >
                <Phone className="h-4 w-4" />
                <span className="font-semibold">{customer.phone}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});


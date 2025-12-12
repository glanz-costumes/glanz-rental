/**
 * Order Header Component
 * 
 * Reusable component for order page header with search and actions
 * 
 * @module components/orders/order-header
 */

import { useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { StandardButton } from "@/components/shared/standard-button";
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker";
import { Search, Plus, Sparkles } from "lucide-react";

interface OrderHeaderProps {
  title?: string;
  subtitle?: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  onCreateOrder?: () => void;
  createOrderLabel?: string;
}

/**
 * Order Header Component
 * 
 * Displays page header with search bar, date picker, and action buttons
 * 
 * @example
 * ```tsx
 * <OrderHeader
 *   title="Orders"
 *   subtitle="Manage and track all your rental orders"
 *   searchQuery={searchQuery}
 *   onSearchChange={setSearchQuery}
 *   dateRange={dateRange}
 *   onDateRangeChange={setDateRange}
 *   onCreateOrder={() => router.push("/orders/new")}
 * />
 * ```
 */
export function OrderHeader({
  title = "Orders",
  subtitle = "Manage and track all your rental orders",
  searchQuery,
  onSearchChange,
  dateRange,
  onDateRangeChange,
  onCreateOrder,
  createOrderLabel = "New Order",
}: OrderHeaderProps) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Cmd/Ctrl + K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      {/* Premium Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 pb-6 border-b border-gray-200/60">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-gray-900 via-[#273492] to-gray-900 bg-clip-text text-transparent">
              {title}
            </h1>
            <Sparkles className="h-6 w-6 text-[#273492] animate-pulse" />
          </div>
          <p className="text-sm md:text-base text-gray-500 font-medium">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Premium Search and Filters Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Premium Search Bar */}
        <div className="relative flex-1">
          <div className="relative max-w-2xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 z-10" />
            <Input
              ref={searchInputRef}
              type="text"
              placeholder="Search orders, customers, invoice numbers..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-14 pl-12 pr-4 text-base rounded-xl border-2 focus:border-[#273492] focus:ring-2 focus:ring-[#273492]/20 transition-all duration-200 bg-white/80 backdrop-blur-sm"
            />
          </div>
        </div>

        {/* Premium Action Buttons */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <DateRangePicker value={dateRange} onChange={onDateRangeChange} />
          <StandardButton
            onClick={onCreateOrder || (() => router.push("/orders/new"))}
            variant="default"
            icon={Plus}
            className="flex-shrink-0 premium-hover bg-gradient-to-r from-[#273492] to-[#1f2a7a] hover:from-[#1f2a7a] hover:to-[#273492] shadow-lg hover:shadow-xl"
          >
            {createOrderLabel}
          </StandardButton>
        </div>
      </div>
    </>
  );
}


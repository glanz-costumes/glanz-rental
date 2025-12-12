/**
 * Customer Card Component
 * 
 * Reusable card component for displaying customer information
 * 
 * @module components/customers/customer-card
 */

import { memo, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { PhoneCall, MapPin, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActiveToggle } from "@/components/ui/active-toggle";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils/date";
import { getProofTypeLabel } from "@/lib/utils/customer";
import { useToggleCustomerActive, type CustomerWithDues } from "@/lib/queries/customers";
import { handleApiError } from "@/lib/utils/error-handler";
import { prefetchCustomer } from "@/lib/utils/prefetch";

export interface CustomerCardProps {
  customer: CustomerWithDues;
  index: number;
}

/**
 * Customer Card Component
 * 
 * Displays customer information in a card format with action buttons
 * 
 * @param props - CustomerCardProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <CustomerCard
 *   customer={customer}
 *   index={0}
 * />
 * ```
 */
export const CustomerCard = memo(function CustomerCard({
  customer,
  index,
}: CustomerCardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const toggleActiveMutation = useToggleCustomerActive();
  
  // ⚡ Memoize expensive calculations
  const hasDues = useMemo(() => customer.due_amount > 0, [customer.due_amount]);
  const phoneNumber = useMemo(() => customer.phone.replace(/\D/g, ""), [customer.phone]);
  const whatsappUrl = useMemo(() => `https://wa.me/${phoneNumber}`, [phoneNumber]);
  const callUrl = useMemo(() => `tel:${customer.phone}`, [customer.phone]);
  const proofLabel = useMemo(() => getProofTypeLabel(customer.id_proof_type), [customer.id_proof_type]);

  // ⚡ Prefetch on hover for instant navigation
  const handleMouseEnter = useCallback(() => {
    prefetchCustomer(customer.id, queryClient);
  }, [customer.id, queryClient]);

  // ⚡ Memoize click handler
  const handleCardClick = useCallback((e: React.MouseEvent) => {
    // Don't navigate if clicking on action buttons
    const target = e.target as HTMLElement;
    if (target.closest('a') || target.closest('button')) {
      return;
    }
    router.push(`/customers/${customer.id}`);
  }, [customer.id, router]);

  return (
    <Card
      onClick={handleCardClick}
      onMouseEnter={handleMouseEnter} // ⚡ Prefetch on hover
      className={`p-5 rounded-xl border border-gray-200 bg-white/80 backdrop-blur-sm hover:border-[#273492]/40 hover:shadow-xl transition-all duration-300 premium-hover fadeInUp cursor-pointer`}
      style={{ 
        animationDelay: `${index * 0.03}s`,
        willChange: "transform",
      }}
    >
      <div className="flex items-start justify-between gap-4">
        {/* Left: Customer Info */}
        <div className="flex-1 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#273492] to-[#1f2a7a] flex items-center justify-center flex-shrink-0 shadow-sm">
                <span className="text-white font-bold text-sm">
                  {customer.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-gray-900 text-base truncate">
                  {customer.name}
                </h3>
                {customer.customer_number && (
                  <span className="text-xs text-[#6b7280] font-mono bg-gray-100 px-2 py-0.5 rounded">
                    {customer.customer_number}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <PhoneCall className="h-4 w-4 text-gray-400 flex-shrink-0" />
              <span className="truncate">{customer.phone}</span>
            </div>
            {customer.address && (
              <div className="flex items-start gap-2 text-xs text-gray-500">
                <MapPin className="h-3.5 w-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                <span className="line-clamp-2">{customer.address}</span>
              </div>
            )}
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <span className={`text-sm font-bold flex items-center gap-1.5 ${hasDues ? "text-red-600" : "text-green-600"}`}>
                {hasDues ? (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>{formatCurrency(customer.due_amount)}</span>
                  </>
                ) : (
                  <>
                    <span className="h-2 w-2 rounded-full bg-green-500"></span>
                    <span>No dues</span>
                  </>
                )}
              </span>
              {proofLabel && (
                <Badge variant="outline" className="text-[10px] px-2 py-0.5 h-5 border-gray-300">
                  {proofLabel}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Right: Action Buttons */}
        <div className="flex flex-col gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          {/* Active/Inactive Toggle */}
          <div className="flex items-center justify-center mb-1">
            <ActiveToggle
              checked={customer.is_active ?? true}
              onCheckedChange={async (checked) => {
                try {
                  await toggleActiveMutation.mutateAsync({
                    customerId: customer.id,
                    isActive: checked,
                  });
                  showToast(
                    `Customer ${checked ? "activated" : "deactivated"} successfully`,
                    "success"
                  );
                } catch (error: unknown) {
                  const errorMessage = handleApiError(error, { operation: "updateCustomerStatus" });
                  showToast(errorMessage, "error");
                }
              }}
              disabled={toggleActiveMutation.isPending}
              ariaLabel={`Toggle active status for ${customer.name}`}
            />
          </div>
          <a
            href={callUrl}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.location.href = callUrl;
            }}
            className="p-2.5 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-lg transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 flex items-center justify-center"
            title="Call"
            aria-label={`Call ${customer.name}`}
          >
            <PhoneCall className="h-5 w-5" />
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="p-2.5 bg-gradient-to-r from-[#25D366] to-[#20BA5A] hover:from-[#20BA5A] hover:to-[#1DA851] text-white rounded-lg transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 flex items-center justify-center"
            title="WhatsApp"
            aria-label={`WhatsApp ${customer.name}`}
          >
            <svg
              className="h-5 w-5"
              fill="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
            </svg>
          </a>
        </div>
      </div>
    </Card>
  );
});


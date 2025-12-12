/**
 * Order Error State Component
 * 
 * Reusable component for displaying error states
 * 
 * @module components/orders/order-error-state
 */

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface OrderErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/**
 * Order Error State Component
 * 
 * Displays error state with retry option
 * 
 * @example
 * ```tsx
 * <OrderErrorState
 *   title="Failed to load orders"
 *   message="Please check your connection and try again"
 *   onRetry={() => queryClient.invalidateQueries({ queryKey: ["orders"] })}
 * />
 * ```
 */
export function OrderErrorState({
  title = "Failed to load orders",
  message = "Please check your connection and try again",
  onRetry,
  retryLabel = "Retry",
}: OrderErrorStateProps) {
  return (
    <Card className="bg-red-50/80 border-2 border-red-200 rounded-xl p-8 text-center shadow-lg animate-fade-in">
      <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
      <p className="text-red-700 font-bold text-lg mb-2">{title}</p>
      <p className="text-sm text-red-600 mb-6">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          onClick={onRetry}
          className="premium-hover"
        >
          {retryLabel}
        </Button>
      )}
    </Card>
  );
}


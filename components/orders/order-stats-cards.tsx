/**
 * Order Stats Cards Component
 * 
 * Reusable component for displaying order statistics
 * 
 * @module components/orders/order-stats-cards
 */

import { Card } from "@/components/ui/card";
import { 
  Package, 
  PlayCircle, 
  CheckCircle, 
  AlertTriangle, 
  Calendar,
  TrendingUp 
} from "lucide-react";
import { formatCurrency } from "@/domain/orders";

interface OrderStats {
  total: number;
  scheduled: number;
  ongoing: number;
  late: number;
  returned: number;
  cancelled: number;
  totalRevenue: number;
}

interface OrderStatsCardsProps {
  stats: OrderStats;
  isLoading?: boolean;
}

/**
 * Order Stats Cards Component
 * 
 * Displays order statistics in a grid of cards
 * 
 * @example
 * ```tsx
 * <OrderStatsCards stats={orderStats} isLoading={isLoading} />
 * ```
 */
export function OrderStatsCards({ stats, isLoading = false }: OrderStatsCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 rounded-xl animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
            <div className="h-8 bg-gray-200 rounded w-1/2" />
          </Card>
        ))}
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Orders",
      value: stats.total,
      icon: Package,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50/50",
    },
    {
      label: "Ongoing",
      value: stats.ongoing,
      icon: PlayCircle,
      color: "from-orange-500 to-orange-600",
      bgColor: "bg-orange-50/50",
    },
    {
      label: "Late",
      value: stats.late,
      icon: AlertTriangle,
      color: "from-red-500 to-red-600",
      bgColor: "bg-red-50/50",
    },
    {
      label: "Completed",
      value: stats.returned,
      icon: CheckCircle,
      color: "from-green-500 to-green-600",
      bgColor: "bg-green-50/50",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {statCards.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card
            key={stat.label}
            className={`p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 rounded-xl shadow-lg premium-hover ${stat.bgColor}`}
            style={{
              animation: `fadeInUp 0.5s ease-out ${index * 0.1}s forwards`,
              opacity: 0,
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center shadow-sm`}>
                <Icon className="h-6 w-6 text-white" />
              </div>
            </div>
            <p className="text-sm font-medium text-gray-600 mb-1">{stat.label}</p>
            <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
          </Card>
        );
      })}
    </div>
  );
}


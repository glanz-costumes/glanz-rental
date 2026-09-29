"use client";

import { TrendingUp, TrendingDown, Minus, Crown } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  formatCurrency,
  formatCurrencyCompact,
} from "@/lib/utils/date";
import type { TeamMemberRow } from "@/domain/team";

export function roleLabel(role: string): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "branch_admin":
      return "Branch Admin";
    case "staff":
      return "Staff";
    default:
      return "Former / Unknown";
  }
}

/**
 * Growth vs the previous period. Null growth means no previous value
 * existed — rendered as "New" when the member sold something now,
 * or a quiet dash when they sold nothing in either period.
 */
export function GrowthChip({
  growth,
  current,
  previous,
  compact,
}: {
  growth: number | null;
  current: number;
  previous: number | null;
  compact?: boolean;
}) {
  if (previous === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-400">
        <Minus className="h-3 w-3" />
        <span>{compact ? "—" : "No data"}</span>
      </span>
    );
  }

  if (growth === null) {
    if (current > 0) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 rounded-full px-2 py-0.5">
          <TrendingUp className="h-3 w-3" />
          New
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-400">
        <Minus className="h-3 w-3" />
        <span>—</span>
      </span>
    );
  }

  const isUp = growth >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium rounded-full px-2 py-0.5",
        isUp ? "text-emerald-600 bg-emerald-50" : "text-red-600 bg-red-50"
      )}
    >
      {isUp ? (
        <TrendingUp className="h-3 w-3" />
      ) : (
        <TrendingDown className="h-3 w-3" />
      )}
      {Math.abs(growth) >= 1000
        ? `${isUp ? "+" : "-"}999%+`
        : `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%`}
    </span>
  );
}

function rankBadgeStyle(rank: number): string {
  if (rank === 1) return "bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-md";
  if (rank === 2) return "bg-gradient-to-br from-slate-300 to-slate-400 text-white shadow-md";
  if (rank === 3) return "bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-md";
  return "bg-gray-100 text-gray-600";
}

function RankBadge({ rank }: { rank: number }) {
  return (
    <div
      className={cn(
        "h-9 w-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0",
        rankBadgeStyle(rank)
      )}
    >
      {rank <= 3 ? (
        rank === 1 ? (
          <Crown className="h-4.5 w-4.5" strokeWidth={2.5} />
        ) : (
          rank
        )
      ) : (
        rank
      )}
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function memberColor(name: string): string {
  const palette = [
    "bg-[#273492]/10 text-[#273492]",
    "bg-emerald-100 text-emerald-700",
    "bg-rose-100 text-rose-700",
    "bg-amber-100 text-amber-700",
    "bg-indigo-100 text-indigo-700",
    "bg-teal-100 text-teal-700",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  }
  return palette[hash % palette.length];
}

export function TeamMemberList({
  members,
  hasPreviousPeriod,
}: {
  members: TeamMemberRow[];
  hasPreviousPeriod: boolean;
}) {
  return (
    <>
      {/* Desktop: table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-20">
                Rank
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Team Member
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                Sales
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                Revenue
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                Avg Order
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                Completed
              </th>
              {hasPreviousPeriod && (
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">
                  vs Previous
                </th>
              )}
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-56">
                Performance
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr
                key={member.staffId}
                className={cn(
                  "border-b border-gray-100 transition-colors hover:bg-gray-50/70",
                  member.rank === 1 && "bg-amber-50/40"
                )}
              >
                <td className="px-4 py-3.5">
                  <RankBadge rank={member.rank} />
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        "h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                        memberColor(member.fullName)
                      )}
                    >
                      {initials(member.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 truncate">
                          {member.fullName}
                        </span>
                        {!member.isActive && (
                          <span className="text-[10px] font-bold bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        {roleLabel(member.role)}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-right font-semibold text-gray-900">
                  {member.current.orders}
                </td>
                <td className="px-4 py-3.5 text-right font-semibold text-gray-900">
                  {formatCurrencyCompact(member.current.revenue)}
                </td>
                <td className="px-4 py-3.5 text-right text-gray-700">
                  {formatCurrencyCompact(member.current.avgOrderValue)}
                </td>
                <td className="px-4 py-3.5 text-right text-gray-700">
                  {member.current.completed}
                </td>
                {hasPreviousPeriod && (
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col items-center gap-1">
                      <GrowthChip
                        growth={member.revenueGrowth}
                        current={member.current.revenue}
                        previous={member.previous?.revenue ?? null}
                        compact
                      />
                      <GrowthChip
                        growth={member.ordersGrowth}
                        current={member.current.orders}
                        previous={member.previous?.orders ?? null}
                        compact
                      />
                    </div>
                  </td>
                )}
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#273492] to-[#1f2a7a] transition-all duration-500"
                        style={{ width: `${Math.min(member.performanceScore, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-[#273492] w-10 text-right">
                      {member.performanceScore.toFixed(1)}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: cards */}
      <div className="md:hidden space-y-3">
        {members.map((member) => (
          <div
            key={member.staffId}
            className={cn(
              "bg-white border border-gray-200 rounded-xl p-4 shadow-sm",
              member.rank === 1 && "border-amber-300 bg-amber-50/30"
            )}
          >
            <div className="flex items-center gap-3">
              <RankBadge rank={member.rank} />
              <div
                className={cn(
                  "h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                  memberColor(member.fullName)
                )}
              >
                {initials(member.fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-900 truncate">
                    {member.fullName}
                  </span>
                  {!member.isActive && (
                    <span className="text-[10px] font-bold bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded">
                      Inactive
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500">
                  {roleLabel(member.role)}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-lg font-bold text-[#273492] leading-tight">
                  {member.performanceScore.toFixed(1)}
                </div>
                <div className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
                  score
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-gray-100">
              <div>
                <div className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
                  Sales
                </div>
                <div className="text-sm font-bold text-gray-900">
                  {member.current.orders}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
                  Revenue
                </div>
                <div className="text-sm font-bold text-gray-900">
                  {formatCurrency(member.current.revenue)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-gray-400 uppercase font-semibold tracking-wide">
                  Avg Order
                </div>
                <div className="text-sm font-bold text-gray-900">
                  {formatCurrencyCompact(member.current.avgOrderValue)}
                </div>
              </div>
            </div>

            <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#273492] to-[#1f2a7a] transition-all duration-500"
                style={{ width: `${Math.min(member.performanceScore, 100)}%` }}
              />
            </div>

            {hasPreviousPeriod && (
              <div className="flex items-center gap-2 mt-3">
                <span className="text-xs text-gray-500">vs previous:</span>
                <GrowthChip
                  growth={member.revenueGrowth}
                  current={member.current.revenue}
                  previous={member.previous?.revenue ?? null}
                />
                <GrowthChip
                  growth={member.ordersGrowth}
                  current={member.current.orders}
                  previous={member.previous?.orders ?? null}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

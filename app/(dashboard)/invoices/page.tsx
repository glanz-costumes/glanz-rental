"use client";

import { useState } from "react";
import { useCompletedOrders, getCompletedOrdersForExport } from "@/lib/queries/orders";
import { useUserStore } from "@/lib/stores/useUserStore";
import { startOfToday, subDays, endOfToday, format } from "date-fns";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Search, FileText, Loader2, Download, Table as TableIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatCurrency } from "@/lib/utils/date";
import { generateAndDownloadPDF } from "@/components/invoice/invoice-pdf";
import { useToast } from "@/components/ui/toast";
import { logger } from "@/lib/utils/logger";
import type { Order } from "@/lib/types";
import { PageNavbar } from "@/components/layout/page-navbar";
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker";
import { convertOrdersToCSV, downloadCSV } from "@/lib/utils/export";
import { PaginationControls } from "@/components/ui/pagination-controls";

export default function InvoicesPage() {
    const { user } = useUserStore();
    const { showToast } = useToast();
    const [searchQuery, setSearchQuery] = useState("");
    const [dateRange, setDateRange] = useState<DateRange>({
        start: subDays(startOfToday(), 365),
        end: endOfToday(),
        option: "clear"
    });
    const [generatingId, setGeneratingId] = useState<string | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 25;

    const handleSearchChange = (val: string) => {
        setSearchQuery(val);
        setCurrentPage(1);
    };

    const handleDateRangeChange = (val: DateRange) => {
        setDateRange(val);
        setCurrentPage(1);
    };

    // Fetch completed orders for display (paginated)
    const queryDateRange = (dateRange.option === "clear" || dateRange.option === "alltime")
        ? undefined
        : { start: dateRange.start, end: dateRange.end };

    const { data: result, isLoading, error } = useCompletedOrders(user?.branch_id ?? null, {
        searchQuery: searchQuery || undefined,
        dateRange: queryDateRange,
        page: currentPage,
        limit: itemsPerPage,
    });

    const orders = result?.data || [];
    const totalCount = result?.count || 0;
    const totalPages = Math.ceil(totalCount / itemsPerPage);

    const handleDownload = async (order: any) => {
        setGeneratingId(order.id);
        try {
            showToast("Generating Invoice...", "info");
            await generateAndDownloadPDF(order, user);
            showToast("Invoice Downloaded Successfully", "success");
        } catch (err: unknown) {
            logger.error("Failed to download invoice", err, { context: "InvoicesPage", operation: "downloadInvoice" });
            showToast("Failed to download invoice", "error");
        } finally {
            setGeneratingId(null);
        }
    };

    const handleExportCSV = async () => {
        setIsExporting(true);
        showToast("Preparing Export...", "info");

        try {
            // Fetch ALL matching orders for export (bypassing pagination)
            const exportOrders = await getCompletedOrdersForExport(user?.branch_id ?? null, {
                searchQuery: searchQuery || undefined,
                dateRange: queryDateRange,
            });

            if (!exportOrders || exportOrders.length === 0) {
                showToast("No data to export", "error");
                setIsExporting(false);
                return;
            }

            const csvContent = convertOrdersToCSV(exportOrders);
            const filename = `invoices_export_${format(new Date(), "dd-MM-yyyy")}.csv`;
            downloadCSV(csvContent, filename);
            showToast("CSV Exported Successfully", "success");
        } catch (err: unknown) {
            logger.error("Failed to export CSV", err, { context: "InvoicesPage", operation: "exportCSV" });
            showToast("Failed to export CSV", "error");
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-50/50">
            <PageNavbar
                title="Invoices"
            />

            <div className="flex-1 p-4 md:p-6 space-y-6 overflow-y-auto custom-scrollbar">
                {/* Filters Section */}
                <Card className="p-4 bg-white/80 backdrop-blur-sm border-gray-200/60 shadow-sm rounded-xl relative z-20">
                    <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                        <div className="relative w-full md:w-96">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <Input
                                placeholder="Search by Order Number..."
                                value={searchQuery}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                className="pl-9 bg-white border-gray-200 focus:border-[#273492] focus:ring-[#273492]/20 transition-all font-medium"
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto">
                            <DateRangePicker
                                value={dateRange}
                                onChange={handleDateRangeChange}
                                className="w-full md:w-auto"
                            />

                            {(searchQuery || (dateRange.option !== "clear" && dateRange.option !== "alltime")) && (
                                <Button
                                    variant="ghost"
                                    onClick={() => {
                                        setSearchQuery("");
                                        setDateRange({
                                            start: subDays(startOfToday(), 365),
                                            end: endOfToday(),
                                            option: "clear"
                                        });
                                        setCurrentPage(1);
                                    }}
                                    className="text-sm text-gray-500 hover:text-red-500 hover:bg-red-50"
                                >
                                    Clear Filter
                                </Button>
                            )}

                            <div className="h-6 w-px bg-gray-200 mx-2 hidden md:block" />

                            <Button
                                onClick={handleExportCSV}
                                disabled={isLoading || totalCount === 0 || isExporting}
                                className="bg-green-600 hover:bg-green-700 text-white gap-2 shadow-sm hover:shadow-md transition-all"
                                size="sm"
                            >
                                {isExporting ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <TableIcon className="h-4 w-4" />
                                )}
                                <span className="hidden sm:inline">
                                    {isExporting ? "Exporting..." : "Export CSV"}
                                </span>
                            </Button>
                        </div>
                    </div>
                </Card>

                {/* Invoices List */}
                <Card className="bg-white/80 backdrop-blur-sm border-gray-200/60 shadow-lg rounded-xl overflow-hidden flex flex-col">
                    <div className="min-h-[400px] flex-1">
                        <Table>
                            <TableHeader className="bg-gray-50/50">
                                <TableRow className="hover:bg-transparent border-gray-200">
                                    <TableHead className="w-[180px] font-semibold text-gray-700">Order Number</TableHead>
                                    <TableHead className="font-semibold text-gray-700">Customer</TableHead>
                                    <TableHead className="font-semibold text-gray-700">Date</TableHead>
                                    <TableHead className="font-semibold text-gray-700">Amount</TableHead>
                                    <TableHead className="font-semibold text-gray-700">Status</TableHead>
                                    <TableHead className="text-right font-semibold text-gray-700">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-24 text-center">
                                            <div className="flex items-center justify-center gap-2 text-gray-500">
                                                <Loader2 className="h-5 w-5 animate-spin text-[#273492]" />
                                                <span>Loading invoices...</span>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : error ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-24 text-center text-red-500">
                                            Failed to load invoices. Please try again.
                                        </TableCell>
                                    </TableRow>
                                ) : orders.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-32 text-center text-gray-500">
                                            No completed orders found for invoices.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    orders.map((order: Order) => (
                                        <TableRow key={order.id} className="hover:bg-gray-50/50 transition-colors border-gray-100">
                                            <TableCell className="font-medium text-[#273492]">
                                                {order.invoice_number || "N/A"}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-gray-900">{order.customer?.name || "Unknown"}</span>
                                                    <span className="text-xs text-gray-500">{order.customer?.phone}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-gray-600">
                                                {format(new Date(order.created_at), "MMM dd, yyyy")}
                                            </TableCell>
                                            <TableCell className="font-bold text-gray-900">
                                                {formatCurrency(order.total_amount)}
                                            </TableCell>
                                            <TableCell>
                                                <span className={cn(
                                                    "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                                                    order.status === "completed"
                                                        ? "bg-green-100 text-green-800"
                                                        : "bg-red-100 text-red-800"
                                                )}>
                                                    {order.status === "completed" ? "Completed" : "Flagged"}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => handleDownload(order)}
                                                    disabled={generatingId === order.id}
                                                    className={cn(
                                                        "gap-2 border-gray-200 hover:border-[#273492] hover:text-[#273492] transition-all",
                                                        generatingId === order.id && "opacity-70 cursor-not-allowed"
                                                    )}
                                                >
                                                    {generatingId === order.id ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Download className="h-4 w-4" />
                                                    )}
                                                    Download
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Pagination Controls */}
                    {totalCount > 0 && (
                        <div className="border-t border-gray-200">
                            <PaginationControls
                                currentPage={currentPage}
                                totalPages={totalPages}
                                onPageChange={(page) => setCurrentPage(page)}
                                totalItems={totalCount}
                                itemsPerPage={itemsPerPage}
                            />
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}

/**
 * Cleanup Old Orders API
 * 
 * DELETE endpoint that removes orders older than 30 days when auto-delete is enabled.
 * Only processes completed, flagged, or partially_returned orders.
 * 
 * @module app/api/orders/cleanup-old/route
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/utils/logger";

/**
 * DELETE /api/orders/cleanup-old
 * 
 * Deletes orders older than 30 days when auto-delete setting is enabled.
 * Can be called by a cron job or manually.
 * 
 * Security: Only processes if the user has auto_delete_old_orders enabled.
 */
export async function DELETE(request: NextRequest) {
    try {
        const supabase = await createClient();

        // Get the current user
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

        if (authError || !authUser) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Get user profile to check if auto-delete is enabled
        const { data: profile, error: profileError } = await (supabase
            .from("profiles") as any)
            .select("id, role, auto_delete_old_orders")
            .eq("id", authUser.id)
            .single();

        if (profileError || !profile) {
            return NextResponse.json(
                { error: "User profile not found" },
                { status: 404 }
            );
        }

        // Only super_admin can trigger cleanup
        if (profile.role !== "super_admin") {
            return NextResponse.json(
                { error: "Only super admin can trigger cleanup" },
                { status: 403 }
            );
        }

        // Check if auto-delete is enabled
        if (!profile.auto_delete_old_orders) {
            return NextResponse.json(
                { message: "Auto-delete is disabled. No orders deleted.", deletedCount: 0 },
                { status: 200 }
            );
        }

        // Calculate the date 30 days ago
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const cutoffDate = thirtyDaysAgo.toISOString();

        logger.info("Starting old orders cleanup", {
            context: "CleanupOldOrders",
            cutoffDate,
            userId: authUser.id
        });

        // Find orders to delete
        // Status must be: completed, flagged, or partially_returned
        // Order return date must be older than 30 days
        const { data: ordersToDelete, error: selectError } = await (supabase
            .from("orders") as any)
            .select("id")
            .in("status", ["completed", "flagged", "partially_returned"])
            .lt("updated_at", cutoffDate);

        if (selectError) {
            logger.error("Error finding orders to delete", selectError, { context: "CleanupOldOrders" });
            return NextResponse.json(
                { error: "Failed to find orders to delete" },
                { status: 500 }
            );
        }

        if (!ordersToDelete || ordersToDelete.length === 0) {
            return NextResponse.json(
                { message: "No orders older than 30 days found.", deletedCount: 0 },
                { status: 200 }
            );
        }

        const orderIds = ordersToDelete.map((o: any) => o.id);

        // Delete order items first (foreign key constraint)
        const { error: itemsDeleteError } = await (supabase
            .from("order_items") as any)
            .delete()
            .in("order_id", orderIds);

        if (itemsDeleteError) {
            logger.error("Error deleting order items", itemsDeleteError, { context: "CleanupOldOrders" });
            return NextResponse.json(
                { error: "Failed to delete order items" },
                { status: 500 }
            );
        }

        // Delete the orders
        const { error: ordersDeleteError } = await (supabase
            .from("orders") as any)
            .delete()
            .in("id", orderIds);

        if (ordersDeleteError) {
            logger.error("Error deleting orders", ordersDeleteError, { context: "CleanupOldOrders" });
            return NextResponse.json(
                { error: "Failed to delete orders" },
                { status: 500 }
            );
        }

        logger.info("Old orders cleanup completed", {
            context: "CleanupOldOrders",
            deletedCount: orderIds.length,
            orderIds
        });

        return NextResponse.json({
            message: `Successfully deleted ${orderIds.length} old orders.`,
            deletedCount: orderIds.length,
        });
    } catch (error) {
        logger.error("Unexpected error in cleanup-old orders", error, { context: "CleanupOldOrders" });
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

/**
 * API Route: Delete Order
 * 
 * DELETE /api/orders/delete?id={orderId}
 * 
 * Allows super admins to delete completed orders.
 * Only completed, flagged, or partially_returned orders can be deleted.
 * 
 * @module api/orders/delete
 */

import { createClient } from "@/lib/supabase/server";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import { logger } from "@/lib/utils/logger";
import { canDeleteOrder } from "@/domain/orders/order-permissions";
import type { Order } from "@/lib/types";

export async function DELETE(request: Request) {
    try {
        const supabase = await createClient();

        // Get current user
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Get user details to check role
        const { data: userData, error: userError } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .single();

        if (userError || !userData) {
            return Response.json({ error: "User not found" }, { status: 404 });
        }

        // Cast userData to have role property
        const userRole = (userData as { role: string }).role;

        // Only super admin can delete orders
        if (userRole !== "super_admin") {
            return Response.json(
                { error: "Only super admins can delete orders" },
                { status: 403 }
            );
        }

        // Get order ID from query params
        const { searchParams } = new URL(request.url);
        const orderId = searchParams.get("id");

        if (!orderId) {
            return Response.json(
                { error: "Order ID is required" },
                { status: 400 }
            );
        }

        // Fetch order to validate permissions
        const { data: order, error: fetchError } = await supabase
            .from("orders")
            .select("*")
            .eq("id", orderId)
            .single();

        if (fetchError || !order) {
            return Response.json({ error: "Order not found" }, { status: 404 });
        }

        // Check if order can be deleted
        if (!canDeleteOrder(order as Order, userRole)) {
            return Response.json(
                {
                    error:
                        "Only completed, flagged, or partially returned orders can be deleted",
                },
                { status: 403 }
            );
        }

        // Delete order (cascade will delete order_items due to foreign key constraint)
        const { error: deleteError } = await supabase
            .from("orders")
            .delete()
            .eq("id", orderId);

        if (deleteError) {
            logger.error("Failed to delete order", deleteError, {
                context: "delete Order",
                orderId,
            });
            throw new AppError(
                "Failed to delete order",
                ERROR_CODES.SERVER_ERROR,
                500
            );
        }

        logger.info("Order deleted successfully", { orderId });

        return Response.json({
            success: true,
            message: "Order deleted successfully",
        });
    } catch (error) {
        logger.error("Error in delete order API", error, { context: "deleteOrder" });

        if (error instanceof AppError) {
            return Response.json({ error: error.message }, { status: error.statusCode });
        }

        return Response.json(
            { error: "Failed to delete order" },
            { status: 500 }
        );
    }
}

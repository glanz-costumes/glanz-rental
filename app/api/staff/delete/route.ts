/**
 * POST /api/staff/delete
 * Deletes a staff member (auth user and profile)
 * Prevents deletion if staff has existing orders
 * 
 * @requires SUPABASE_SERVICE_ROLE_KEY - Service role key for admin operations
 */
import { NextRequest } from "next/server";
import { getSupabaseAdmin, getRequestId, createErrorResponse, createSuccessResponse, parseJsonBody, withErrorHandling } from "@/lib/api/utils";
import { validateRequest, deleteStaffSchema } from "@/lib/validations/api-schemas";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import { logger } from "@/lib/utils/logger";

async function handleDeleteStaff(request: NextRequest) {
  const requestId = getRequestId(request);
  const supabaseAdmin = getSupabaseAdmin();

  // Parse and validate request body
  const body = await parseJsonBody(request);
  
  if (!body) {
    throw new AppError(
      "Request body is required",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  const validation = validateRequest(deleteStaffSchema, body);

  if (!validation.success) {
    throw new AppError(
      validation.error,
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  const { staffId } = validation.data;

  logger.logDatabase("select", "orders", requestId, { staffId });

  // Check if staff has orders - prevent deletion if yes
  const { data: orders, error: ordersError, count } = await supabaseAdmin
    .from("orders")
    .select("id", { count: "exact" })
    .eq("staff_id", staffId)
    .limit(1);

  if (ordersError) {
    logger.error("Failed to check staff orders", ordersError, { requestId, staffId });
    throw new AppError(
      "Failed to check staff orders",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (count && count > 0) {
    logger.warn("Attempted to delete staff with orders", { requestId, staffId, orderCount: count });
    throw new AppError(
      "Cannot delete staff member with existing orders. Disable the account instead.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  logger.logDatabase("delete", "auth.users", requestId, { userId: staffId });

  // Delete auth user (cascades to profile via ON DELETE CASCADE)
  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(staffId);

  if (deleteError) {
    logger.error("Failed to delete staff", deleteError, { requestId, staffId });
    
    // Map common errors
    if (deleteError.message.includes("not found")) {
      throw new AppError(
        "Staff member not found",
        ERROR_CODES.NOT_FOUND,
        404
      );
    }

    throw new AppError(
      deleteError.message || "Failed to delete staff member",
      ERROR_CODES.SERVER_ERROR,
      400
    );
  }

  logger.info("Staff deleted successfully", { requestId, staffId });

  return createSuccessResponse({ success: true, deleted: true }, 200, requestId);
}

export const POST = withErrorHandling(handleDeleteStaff, "deleteStaff");


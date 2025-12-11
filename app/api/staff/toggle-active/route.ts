import { NextRequest } from "next/server";
import { getSupabaseAdmin, getRequestId, createErrorResponse, createSuccessResponse, parseJsonBody, withErrorHandling } from "@/lib/api/utils";
import { validateRequest } from "@/lib/validations/api-schemas";
import { z } from "zod";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import { logger } from "@/lib/utils/logger";

const toggleActiveSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID"),
  isActive: z.boolean(),
});

async function handleToggleActive(request: NextRequest) {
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

  const validation = validateRequest(toggleActiveSchema, body);

    if (!validation.success) {
      logger.warn("Validation failed for toggle active", { error: validation.error, requestId });
      throw new AppError(validation.error, ERROR_CODES.VALIDATION_ERROR, 400);
    }

    const { staffId, isActive } = validation.data;

    // Check if staff member exists and get their role
    const { data: staffMember, error: fetchError } = await supabaseAdmin
      .from("profiles")
      .select("id, role")
      .eq("id", staffId)
      .maybeSingle();

    if (fetchError) {
      logger.error("Failed to fetch staff member", fetchError, { requestId, staffId });
      throw new AppError(
        "Failed to fetch staff member",
        ERROR_CODES.SERVER_ERROR,
        500
      );
    }

    if (!staffMember) {
      logger.warn("Staff member not found", { requestId, staffId });
      throw new AppError(
        "Staff member not found",
        ERROR_CODES.NOT_FOUND,
        404
      );
    }

    // Prevent deactivating super admin
    if (staffMember.role === "super_admin" && !isActive) {
      logger.warn("Attempted to deactivate super admin", { requestId, staffId });
      throw new AppError(
        "Super admin accounts cannot be deactivated",
        ERROR_CODES.FORBIDDEN,
        403
      );
    }

    logger.logDatabase("update", "profiles", requestId, { staffId, isActive });

    // Update the staff member's active status
    const { data: updatedStaff, error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: isActive })
      .eq("id", staffId)
      .select("*, branch:branches(*)")
      .single();

    if (updateError) {
      logger.error("Failed to update staff active status", updateError, { requestId, staffId });
      throw new AppError(
        "Failed to update staff member status",
        ERROR_CODES.SERVER_ERROR,
        500
      );
    }

    logger.info("Staff member status updated successfully", { requestId, staffId, isActive });

    return createSuccessResponse(
      { success: true, data: updatedStaff, message: `Staff member ${isActive ? "activated" : "deactivated"} successfully` },
      200,
      requestId
    );
}

export const POST = withErrorHandling(handleToggleActive, "toggleStaffActive");


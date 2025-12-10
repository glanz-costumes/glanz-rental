/**
 * GET /api/staff/[id]/email
 * Fetches the email address for a staff member from auth.users table
 * Requires admin access (service role key)
 * 
 * @requires SUPABASE_SERVICE_ROLE_KEY - Service role key for admin operations
 */
import { NextRequest } from "next/server";
import { getSupabaseAdmin, getRequestId, createErrorResponse, createSuccessResponse, withErrorHandling } from "@/lib/api/utils";
import { validateRequest, staffEmailParamsSchema } from "@/lib/validations/api-schemas";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import { logger } from "@/lib/utils/logger";

async function handleGetStaffEmail(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = getRequestId(request);
  const supabaseAdmin = getSupabaseAdmin();

  // Validate route params
  const { id } = await params;
  const validation = validateRequest(staffEmailParamsSchema, { id });

  if (!validation.success) {
    throw new AppError(
      validation.error,
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  const { id: staffId } = validation.data;

  logger.logDatabase("select", "auth.users", requestId, { userId: staffId });

  // Use admin client to get user by ID
  const { data: userData, error } = await supabaseAdmin.auth.admin.getUserById(staffId);

  if (error) {
    logger.error("Failed to fetch user email", error, { requestId, staffId });

    // Map common errors
    if (error.message.includes("not found") || error.status === 404) {
      throw new AppError(
        "User not found",
        ERROR_CODES.NOT_FOUND,
        404
      );
    }

    throw new AppError(
      "Failed to fetch user email",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (!userData?.user?.email) {
    logger.warn("User email not found", { requestId, staffId, userData: !!userData });
    throw new AppError(
      "User email not found",
      ERROR_CODES.NOT_FOUND,
      404
    );
  }

  logger.info("Staff email fetched successfully", { requestId, staffId });

  // Return email directly in data for backward compatibility
  return createSuccessResponse({ email: userData.user.email }, 200, requestId);
}

export const GET = withErrorHandling(handleGetStaffEmail, "getStaffEmail");


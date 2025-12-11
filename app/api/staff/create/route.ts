/**
 * POST /api/staff/create
 * Creates a new staff member with auth user and profile
 * 
 * @requires SUPABASE_SERVICE_ROLE_KEY - Service role key for admin operations
 */
import { NextRequest } from "next/server";
import { getSupabaseAdmin, getRequestId, createErrorResponse, createSuccessResponse, parseJsonBody, withErrorHandling } from "@/lib/api/utils";
import { validateRequest, createStaffSchema } from "@/lib/validations/api-schemas";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import { logger } from "@/lib/utils/logger";
import { sanitizeString, sanitizePhone } from "@/lib/utils/sanitize";

async function handleCreateStaff(request: NextRequest) {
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

  const validation = validateRequest(createStaffSchema, body);

  if (!validation.success) {
    throw new AppError(
      validation.error,
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  const { email, password, full_name, phone, role, branch_id, username } = validation.data;

  // Sanitize email first (needed for validation checks)
  const sanitizedEmail = email.trim().toLowerCase();

  // ✅ VALIDATION: Prevent creating super_admin role (only one super admin allowed)
  if (role === "super_admin") {
    // Check if super admin already exists
    const { data: existingSuperAdmin, error: checkError } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("role", "super_admin")
      .limit(1)
      .maybeSingle();

    if (checkError) {
      logger.error("Failed to check for existing super admin", checkError, { requestId });
      throw new AppError(
        "Failed to validate super admin status",
        ERROR_CODES.SERVER_ERROR,
        500
      );
    }

    if (existingSuperAdmin) {
      logger.warn("Attempted to create duplicate super admin", { requestId, email: sanitizedEmail });
      throw new AppError(
        "Super admin already exists. Only one super admin is allowed in the system.",
        ERROR_CODES.VALIDATION_ERROR,
        400
      );
    }
  }

  // ✅ VALIDATION: Only staff or branch_admin roles allowed in create
  if (role !== "staff" && role !== "branch_admin") {
    throw new AppError(
      "Invalid role. Only 'staff' or 'branch_admin' roles can be created.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  // Sanitize remaining inputs
  const sanitizedFullName = sanitizeString(full_name, 200);
  const sanitizedPhone = phone ? sanitizePhone(phone) : null;
  const sanitizedUsername = username ? sanitizeString(username, 100) : sanitizedEmail;
  const sanitizedBranchId = branch_id && branch_id.trim() ? branch_id.trim() : null;

  logger.logDatabase("create", "auth.users", requestId, { email: sanitizedEmail });

  // Step 1: Create auth user
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: sanitizedEmail,
    password,
    email_confirm: true,
  });

  if (authError) {
    logger.error("Auth user creation failed", authError, { requestId, email: sanitizedEmail });
    
    // Map common auth errors to user-friendly messages
    if (authError.message.includes("already registered")) {
      throw new AppError(
        "Email already registered",
        ERROR_CODES.VALIDATION_ERROR,
        400
      );
    }
    
    throw new AppError(
      authError.message || "Failed to create auth user",
      ERROR_CODES.SERVER_ERROR,
      400
    );
  }

  if (!authData?.user) {
    throw new AppError(
      "Failed to create auth user",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  logger.info("Auth user created", { requestId, userId: authData.user.id });

  // Step 2: Create profile
  logger.logDatabase("insert", "profiles", requestId, { userId: authData.user.id });

  const { data: profileData, error: profileError } = await supabaseAdmin
    .from("profiles")
    .insert({
      id: authData.user.id,
      username: sanitizedUsername,
      role: role || "staff",
      branch_id: sanitizedBranchId,
      full_name: sanitizedFullName,
      phone: sanitizedPhone,
      is_active: true,
    })
    .select("*, branch:branches(*)")
    .single();

  if (profileError) {
    logger.error("Profile creation failed", profileError, { requestId, userId: authData.user.id });
    
    // Cleanup: Delete auth user if profile creation fails
    try {
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      logger.info("Cleaned up auth user after profile creation failure", { requestId, userId: authData.user.id });
    } catch (cleanupError) {
      logger.error("Failed to cleanup auth user", cleanupError, { requestId, userId: authData.user.id });
    }

    // Map common database errors
    if (profileError.code === "23505") {
      throw new AppError(
        "Username or email already exists",
        ERROR_CODES.VALIDATION_ERROR,
        400
      );
    }

    throw new AppError(
      profileError.message || "Failed to create profile",
      ERROR_CODES.SERVER_ERROR,
      400
    );
  }

  logger.info("Staff created successfully", { requestId, staffId: profileData.id });

  return createSuccessResponse(profileData, 201, requestId);
}

export const POST = withErrorHandling(handleCreateStaff, "createStaff");


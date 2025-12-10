/**
 * Shared API Utilities
 * Common functions for API routes
 * 
 * @module lib/api/utils
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { logger } from "@/lib/utils/logger";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";

/**
 * Get Supabase admin client (shared across all API routes)
 * Uses service role key to bypass RLS
 */
export function getSupabaseAdmin() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl) {
    throw new AppError(
      "NEXT_PUBLIC_SUPABASE_URL is required",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (!serviceRoleKey) {
    throw new AppError(
      "SUPABASE_SERVICE_ROLE_KEY is required for admin operations",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Generate request ID from request headers or create new one
 */
export function getRequestId(request: NextRequest): string {
  return (
    request.headers.get("x-request-id") ||
    request.headers.get("x-correlation-id") ||
    logger.generateRequestId()
  );
}

/**
 * Create standardized error response
 */
export function createErrorResponse(
  error: Error | AppError | unknown,
  requestId: string,
  statusCode: number = 500
): NextResponse {
  let message = "Internal server error";
  let code: string = ERROR_CODES.UNKNOWN_ERROR;

  if (error instanceof AppError) {
    message = error.message;
    code = error.code;
    statusCode = error.statusCode;
  } else if (error instanceof Error) {
    message = error.message;
  }

  logger.error("API Error", error, { requestId, code, statusCode });

  return NextResponse.json(
    {
      error: message,
      code,
      requestId,
      timestamp: new Date().toISOString(),
    },
    { status: statusCode }
  );
}

/**
 * Create standardized success response
 */
export function createSuccessResponse<T>(
  data: T,
  statusCode: number = 200,
  requestId?: string
): NextResponse {
  return NextResponse.json(
    {
      data,
      ...(requestId && { requestId }),
      timestamp: new Date().toISOString(),
    },
    { status: statusCode }
  );
}

/**
 * Parse JSON body with error handling
 * Returns null if body is empty or invalid JSON
 */
export async function parseJsonBody<T = unknown>(
  request: NextRequest
): Promise<T | null> {
  try {
    const text = await request.text();
    if (!text || text.trim() === "") {
      return null;
    }
    return JSON.parse(text) as T;
  } catch (error) {
    // Return null for invalid JSON - let validation handle the error
    return null;
  }
}

/**
 * API route wrapper for consistent error handling and logging
 */
export function withErrorHandling<T>(
  handler: (request: NextRequest, context?: any) => Promise<NextResponse>,
  operation: string
) {
  return async (request: NextRequest, context?: any): Promise<NextResponse> => {
    const requestId = getRequestId(request);
    const startTime = Date.now();

    try {
      logger.logRequest(request.method, request.nextUrl.pathname, requestId, {
        operation,
      });

      const response = await handler(request, context);

      const duration = Date.now() - startTime;
      logger.logResponse(
        request.method,
        request.nextUrl.pathname,
        response.status,
        requestId,
        duration,
        { operation }
      );

      // Add request ID to response headers
      response.headers.set("x-request-id", requestId);
      return response;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(`Error in ${operation}`, error, {
        requestId,
        operation,
        duration,
      });

      return createErrorResponse(error, requestId);
    }
  };
}


/**
 * Error handling utilities
 * Provides consistent error handling across the application
 * 
 * @module lib/utils/error-handler
 */

/**
 * Custom application error class
 */
export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 400,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }
}

/**
 * Error codes for different error types
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  NOT_FOUND: "NOT_FOUND",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NETWORK_ERROR: "NETWORK_ERROR",
  SERVER_ERROR: "SERVER_ERROR",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
  DUPLICATE_SUPER_ADMIN: "DUPLICATE_SUPER_ADMIN",
} as const;

/**
 * Handles API errors and returns user-friendly messages
 * 
 * @param error - The error to handle
 * @param context - Additional context for logging
 * @returns User-friendly error message
 * 
 * @example
 * ```typescript
 * try {
 *   await createBranch(data);
 * } catch (error) {
 *   const message = handleApiError(error, { context: "createBranch" });
 *   showToast(message, "error");
 * }
 * ```
 */
export function handleApiError(
  error: unknown,
  context?: { operation?: string; [key: string]: unknown }
): string {
  // Handle AppError instances
  if (error instanceof AppError) {
    return error.message;
  }

  // Handle Supabase errors
  if (error && typeof error === "object" && "message" in error) {
    const supabaseError = error as { message: string; code?: string; status?: number };
    
    // Map common Supabase error codes to user-friendly messages
    if (supabaseError.code === "23505") {
      return "This record already exists. Please use a different value.";
    }
    if (supabaseError.code === "23503") {
      return "Cannot perform this action. Related data exists.";
    }
    if (supabaseError.code === "PGRST116" || supabaseError.status === 404) {
      return "The requested resource was not found.";
    }
    
    return supabaseError.message || "An error occurred";
  }

  // Handle standard Error instances
  if (error instanceof Error) {
    return error.message;
  }

  // Handle network errors
  if (error && typeof error === "object" && "name" in error) {
    const networkError = error as { name: string };
    if (networkError.name === "NetworkError" || networkError.name === "TypeError") {
      return "Network error. Please check your connection and try again.";
    }
  }

  // Fallback for unknown errors
  return "An unexpected error occurred. Please try again.";
}

/**
 * Creates a validation error
 * 
 * @param message - Error message
 * @param field - Field name that failed validation
 * @returns AppError instance
 */
export function createValidationError(message: string, field?: string): AppError {
  return new AppError(
    message,
    ERROR_CODES.VALIDATION_ERROR,
    400,
    { field }
  );
}

/**
 * Creates a not found error
 * 
 * @param resource - Resource name (e.g., "Branch", "Order")
 * @returns AppError instance
 */
export function createNotFoundError(resource: string): AppError {
  return new AppError(
    `${resource} not found`,
    ERROR_CODES.NOT_FOUND,
    404
  );
}

/**
 * Logs error to error tracking service (Sentry, LogRocket, etc.)
 * 
 * @param error - Error to log
 * @param context - Additional context
 */
export function logError(
  error: unknown,
  context?: Record<string, unknown>
): void {
  // In development, log to console for debugging
  if (process.env.NODE_ENV === "development") {
    console.error("Error logged:", error, context || "");
  }
  
  // In production, integrate with error tracking service
  // Example: Sentry.captureException(error, { extra: context });
  
  // Note: logger.ts uses console internally, which is acceptable
  // This function is for external error reporting services
}


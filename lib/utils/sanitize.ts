/**
 * Input sanitization utilities
 * Prevents XSS attacks and ensures data integrity
 * 
 * @module lib/utils/sanitize
 */

/**
 * Sanitizes a string input by removing potentially dangerous characters
 * 
 * @param input - The input string to sanitize
 * @param maxLength - Maximum allowed length (default: 1000)
 * @returns Sanitized string
 * 
 * @example
 * ```typescript
 * const safe = sanitizeString("<script>alert('xss')</script>");
 * // Returns: "scriptalertxssscript"
 * ```
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  if (typeof input !== "string") {
    return "";
  }

  return input
    .trim()
    // Remove HTML tags
    .replace(/<[^>]*>/g, "")
    // Remove javascript: protocol
    .replace(/javascript:/gi, "")
    // Remove data: protocol (can be used for XSS)
    .replace(/data:/gi, "")
    // Remove on* event handlers
    .replace(/on\w+\s*=/gi, "")
    // Limit length
    .slice(0, maxLength);
}

/**
 * Sanitizes a phone number input
 * 
 * @param phone - The phone number to sanitize
 * @returns Sanitized phone number
 * 
 * @example
 * ```typescript
 * const safe = sanitizePhone("+91 98765-43210");
 * // Returns: "+91 98765-43210"
 * ```
 */
export function sanitizePhone(phone: string): string {
  if (typeof phone !== "string") {
    return "";
  }

  // Allow digits, spaces, hyphens, parentheses, and + sign
  return phone
    .replace(/[^\d+\s\-()]/g, "")
    .slice(0, 20)
    .trim();
}

/**
 * Sanitizes branch name (allows alphanumeric, spaces, and common punctuation)
 * 
 * @param name - The branch name to sanitize
 * @returns Sanitized branch name
 */
export function sanitizeBranchName(name: string): string {
  if (typeof name !== "string") {
    return "";
  }

  return sanitizeString(name, 100)
    // Allow only safe characters for branch names
    .replace(/[^a-zA-Z0-9\s\-_&.,()]/g, "");
}

/**
 * Sanitizes address input
 * 
 * @param address - The address to sanitize
 * @returns Sanitized address
 */
export function sanitizeAddress(address: string): string {
  if (typeof address !== "string") {
    return "";
  }

  return sanitizeString(address, 500)
    // Allow common address characters
    .replace(/[<>]/g, "");
}

/**
 * Sanitizes form data object
 * 
 * @param data - The form data to sanitize
 * @returns Sanitized form data
 */
export function sanitizeBranchFormData(data: {
  name: string;
  address: string;
  phone?: string;
}): {
  name: string;
  address: string;
  phone?: string;
} {
  return {
    name: sanitizeBranchName(data.name),
    address: sanitizeAddress(data.address),
    phone: data.phone ? sanitizePhone(data.phone) : undefined,
  };
}


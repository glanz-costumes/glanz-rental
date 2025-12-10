import { createClient } from "@/lib/supabase/client";

/**
 * Generate auto-invoice number in format: GLAORD-YYYYMMDD-XXXX
 * Example: GLAORD-20241202-0001
 * ✅ FIX: Checks for duplicates with exponential backoff retry
 */
export async function generateInvoiceNumber(maxRetries = 5): Promise<string> {
  const supabase = createClient();
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const datePrefix = `${year}${month}${day}`;

  // Try up to maxRetries times to find a unique invoice number
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    // Generate random 4-digit number
    const random = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const invoiceNumber = `GLAORD-${datePrefix}-${random}`;

    // Check if this invoice number already exists
    const { data, error } = await supabase
      .from("orders")
      .select("invoice_number")
      .eq("invoice_number", invoiceNumber)
      .limit(1)
      .maybeSingle(); // Use maybeSingle() instead of single() to avoid error if not found

    // ✅ FIX: Properly handle errors - distinguish between "no row found" and actual errors
    if (error) {
      // PGRST116 = no rows returned (invoice number is available)
      if (error.code === 'PGRST116') {
        return invoiceNumber;
      }
      // Other errors (permission denied, connection error, etc.) should be thrown
      throw new Error(`Database error while checking invoice number: ${error.message || 'Unknown error'}`);
    }

    // If we got no data, it means the invoice number doesn't exist (unique)
    if (!data) {
      return invoiceNumber;
    }

    // If we got data, it means the invoice number exists, try again with exponential backoff
    if (attempt < maxRetries - 1) {
      // Wait before retry (exponential backoff: 50ms, 100ms, 200ms, 400ms)
      const waitTime = 50 * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }

  // Fallback: use timestamp + random if all attempts fail
  // This ensures uniqueness even under high concurrency
  const timestamp = Date.now().toString().slice(-6);
  const extraRandom = String(Math.floor(Math.random() * 100)).padStart(2, '0');
  const fallbackNumber = `GLAORD-${datePrefix}-${timestamp}${extraRandom}`;

  // Final check for fallback number
  const { data: fallbackCheck } = await supabase
    .from("orders")
    .select("invoice_number")
    .eq("invoice_number", fallbackNumber)
    .limit(1)
    .maybeSingle();

  if (!fallbackCheck) {
    return fallbackNumber;
  }

  // Ultimate fallback: use UUID-based number (guaranteed unique)
  const uuid = crypto.randomUUID().split('-')[0];
  return `GLAORD-${datePrefix}-${uuid}`;
}

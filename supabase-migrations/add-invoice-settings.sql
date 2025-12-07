-- Add invoice settings columns to profiles table
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS invoice_terms TEXT,
ADD COLUMN IF NOT EXISTS show_qr_code BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS show_terms BOOLEAN DEFAULT false;

COMMENT ON COLUMN profiles.invoice_terms IS 'Custom terms and conditions text for invoices';
COMMENT ON COLUMN profiles.show_qr_code IS 'Whether to show QR code in invoice PDFs';
COMMENT ON COLUMN profiles.show_terms IS 'Whether to show terms & conditions in invoice PDFs';

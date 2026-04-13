/**
 * Masks a phone number to show only last 4 digits
 * Example: +91 98765 43210 → +91 XXXXX XXXX0
 *          9876543210 → XXXXXX3210
 */
export function maskPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return "N/A";
  
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, "");
  
  // Keep only last 4 digits visible
  const visibleDigits = 4;
  const maskedLength = Math.max(0, digits.length - visibleDigits);
  
  if (maskedLength === 0) {
    return digits;
  }
  
  const masked = "X".repeat(maskedLength);
  const visible = digits.slice(-visibleDigits);
  
  return masked + visible;
}

/**
 * Formats masked phone with country code
 * Example: +91 98765 43210 → +91 XXXXX XXXX0
 */
export function formatMaskedPhone(phone: string | null | undefined): string {
  if (!phone) return "N/A";
  
  // Check if it starts with +91 or similar
  const hasCountryCode = phone.startsWith("+");
  const countryCode = hasCountryCode ? phone.match(/^\+\d{1,3}/)?.[0] || "" : "";
  
  const masked = maskPhoneNumber(phone);
  
  if (countryCode) {
    return `${countryCode} ${masked}`;
  }
  
  return masked;
}

/** wa.me deep link from a free-form phone number (digits only, "00" prefix dropped). */
export function waLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

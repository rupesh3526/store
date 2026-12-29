export function digitsOnly(value?: string | null): string {
  return (value || '').replace(/\D/g, '');
}

export function whatsappUrl(phone?: string | null, productName?: string, productId?: string): string | null {
  const number = digitsOnly(phone);
  if (!number) return null;
  const message = productName
    ? `Hello, I am interested in ${productName}${productId ? ` (Product ID: ${productId})` : ''}. Is it available?`
    : undefined;
  return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

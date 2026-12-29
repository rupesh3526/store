import { describe, expect, it } from 'vitest';
import { digitsOnly, whatsappUrl } from './contact';

describe('WhatsApp contact links', () => {
  it('normalizes phone numbers to digits', () => {
    expect(digitsOnly('+91 (987) 654-3210')).toBe('919876543210');
  });

  it('includes the requested product message', () => {
    expect(whatsappUrl('+91 9876543210', 'Blue mug')).toBe(
      'https://wa.me/919876543210?text=Hello%2C%20I%20am%20interested%20in%20Blue%20mug.%20Is%20it%20available%3F',
    );
  });

  it('omits links when no number is configured', () => {
    expect(whatsappUrl('')).toBeNull();
  });
});

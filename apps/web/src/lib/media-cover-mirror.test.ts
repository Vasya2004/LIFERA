import { describe, expect, it } from 'vitest';
import {
  CoverDownloadError,
  hasExpectedImageSignature,
  imageExtension,
  isBlockedAddress,
  parseExternalCoverUrl,
} from './media-cover-mirror';

describe('media cover mirror security', () => {
  it('accepts a normal HTTPS image URL', () => {
    expect(parseExternalCoverUrl('https://images.example.com/poster.jpg').hostname).toBe('images.example.com');
  });

  it.each([
    'http://images.example.com/poster.jpg',
    'https://127.0.0.1/image.jpg',
    'https://[::1]/image.jpg',
    'https://user:pass@images.example.com/poster.jpg',
    'https://images.example.com:8443/poster.jpg',
  ])('rejects unsafe source URL %s', (url) => {
    expect(() => parseExternalCoverUrl(url)).toThrow(CoverDownloadError);
  });

  it.each(['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.10.1', '::1', 'fc00::1', 'fe80::1'])(
    'blocks private address %s',
    (address) => expect(isBlockedAddress(address)).toBe(true),
  );

  it('recognises only allowed image signatures', () => {
    expect(hasExpectedImageSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg')).toBe(true);
    expect(hasExpectedImageSignature(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), 'image/png')).toBe(true);
    expect(hasExpectedImageSignature(Buffer.from('RIFFxxxxWEBP', 'ascii'), 'image/webp')).toBe(true);
    expect(hasExpectedImageSignature(Buffer.from('<svg/>'), 'image/png')).toBe(false);
    expect(imageExtension('image/avif')).toBe('avif');
    expect(imageExtension('image/svg+xml')).toBeNull();
  });
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  getSafeRedirectUrl,
  isAllowedOriginUrl,
  isSafeHttpUrl,
  openExternalUrl,
} from './url-validation';

describe('url-validation utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getSafeRedirectUrl', () => {
    it('allows safe relative paths', () => {
      expect(getSafeRedirectUrl('/en/topics/123?tab=vote')).toBe('/en/topics/123?tab=vote');
    });

    it('rejects protocol-relative and backslash tricks', () => {
      expect(getSafeRedirectUrl('//evil.example/phish')).toBeNull();
      expect(getSafeRedirectUrl('/\\evil.example')).toBeNull();
    });

    it('rejects javascript:, data:, and external origins', () => {
      expect(getSafeRedirectUrl('javascript:alert(1)')).toBeNull();
      expect(getSafeRedirectUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
      expect(getSafeRedirectUrl('https://evil.example/login')).toBeNull();
    });

    it('allows same-origin absolute URLs', () => {
      const sameOrigin = `${window.location.origin}/en/dashboard`;
      expect(getSafeRedirectUrl(sameOrigin)).toBe(sameOrigin);
    });
  });

  describe('isSafeHttpUrl', () => {
    it('accepts http/https and rejects javascript/data', () => {
      expect(isSafeHttpUrl('https://citizenos.com/doc.pdf')).toBe(true);
      expect(isSafeHttpUrl('http://localhost:3000/test')).toBe(true);
      expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeHttpUrl('data:text/plain,hi')).toBe(false);
    });
  });

  describe('isAllowedOriginUrl', () => {
    it('matches exact origin and rejects others', () => {
      expect(
        isAllowedOriginUrl(
          'https://dev.p.citizenos.com:9001/p/abc?lang=en',
          'https://dev.p.citizenos.com:9001'
        )
      ).toBe(true);
      expect(
        isAllowedOriginUrl('https://evil.com/p/abc', 'https://dev.p.citizenos.com:9001')
      ).toBe(false);
    });
  });

  describe('openExternalUrl', () => {
    it('opens valid URLs with noopener,noreferrer and blocks javascript:', () => {
      const spy = vi.spyOn(window, 'open').mockImplementation(() => null);
      expect(openExternalUrl('https://citizenos.com')).toBe(true);
      expect(spy).toHaveBeenCalledWith('https://citizenos.com', '_blank', 'noopener,noreferrer');

      spy.mockClear();
      expect(openExternalUrl('javascript:alert(1)')).toBe(false);
      expect(spy).not.toHaveBeenCalled();
    });
  });
});

import { describe, it, expect } from 'vitest';
import { withImageCacheBust } from './image-url';

describe('withImageCacheBust', () => {
  it('returns empty string for null or undefined url', () => {
    expect(withImageCacheBust(null, '123')).toBe('');
    expect(withImageCacheBust(undefined, '123')).toBe('');
  });

  it('appends ?t= when url has no query string', () => {
    expect(withImageCacheBust('https://example.com/a.jpg', '2026-01-01T00:00:00Z')).toBe(
      'https://example.com/a.jpg?t=2026-01-01T00%3A00%3A00Z'
    );
  });

  it('appends &t= when url already has a query string', () => {
    expect(withImageCacheBust('https://example.com/a.jpg?foo=bar', '42')).toBe(
      'https://example.com/a.jpg?foo=bar&t=42'
    );
  });

  it('does not double-bust urls already containing v=, data:, or blob:', () => {
    expect(withImageCacheBust('https://example.com/a.jpg?v=123', '456')).toBe(
      'https://example.com/a.jpg?v=123'
    );
    expect(withImageCacheBust('data:image/png;base64,abc', '456')).toBe(
      'data:image/png;base64,abc'
    );
    expect(withImageCacheBust('blob:https://example.com/123', '456')).toBe(
      'blob:https://example.com/123'
    );
  });
});

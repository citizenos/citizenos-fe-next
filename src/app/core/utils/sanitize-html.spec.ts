import { describe, it, expect } from 'vitest';
import { escapeHtml, escapeTranslationValues, sanitizeHtml } from './sanitize-html';

describe('sanitize-html utilities', () => {
  it('escapeHtml escapes all HTML special characters', () => {
    expect(escapeHtml(`<script>"alert('x')" &</script>`)).toBe(
      '&lt;script&gt;&quot;alert(&#39;x&#39;)&quot; &amp;&lt;/script&gt;'
    );
  });

  it('sanitizeHtml strips script tags and inline event handlers', () => {
    const clean = sanitizeHtml(
      '<p>Hello</p><script>alert(1)</script><img src="x" onerror="alert(2)">'
    );
    expect(clean).toContain('<p>Hello</p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');
  });

  it('sanitizeHtml strips javascript: links while preserving safe target/rel links', () => {
    const clean = sanitizeHtml(
      '<a href="https://citizenos.com" target="_blank" rel="noopener noreferrer">OK</a>' +
        '<a href="javascript:alert(1)">Bad</a>'
    );
    expect(clean).toContain('href="https://citizenos.com"');
    expect(clean).toContain('target="_blank"');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).not.toContain('javascript:');
  });

  it('escapeTranslationValues escapes only string fields', () => {
    const result = escapeTranslationValues({
      topicTitle: '<img src=x onerror=alert(1)>',
      groupCount: 3,
    });
    expect(result).toEqual({
      topicTitle: '&lt;img src=x onerror=alert(1)&gt;',
      groupCount: 3,
    });
  });
});

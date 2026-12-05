import DOMPurify from 'dompurify';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escapes HTML special characters in plain text strings.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Sanitizes HTML using DOMPurify to prevent XSS while preserving safe markup
 * (including safe link `target` and `rel` attributes).
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return '';
  if (typeof window === 'undefined') {
    return escapeHtml(html);
  }
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel'],
  });
}

/**
 * Escapes all string values in an ngx-translate interpolation map so user-controlled
 * values cannot inject HTML tags or event handlers when rendered via `[innerHTML]`.
 */
export function escapeTranslationValues(
  values: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!values) return values;
  const escaped: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(values)) {
    escaped[key] = typeof val === 'string' ? escapeHtml(val) : val;
  }
  return escaped;
}

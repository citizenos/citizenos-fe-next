/**
 * Validates that a URL uses an explicit `http:` or `https:` protocol.
 */
export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates that a URL is safe to navigate to after authentication (same-origin
 * absolute HTTP/HTTPS URL or a relative path starting with `/` without `//` or `/\`).
 */
export function getSafeRedirectUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Allow relative paths like `/en/dashboard`, reject protocol-relative `//evil.com` or `/\evil.com`
  if (/^\/(?![/\\])/.test(trimmed)) {
    return trimmed;
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.origin === window.location.origin
    ) {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Validates that `url` uses `http:` or `https:` and matches the origin of `allowedBaseUrl`.
 */
export function isAllowedOriginUrl(
  url: string | null | undefined,
  allowedBaseUrl: string | null | undefined
): boolean {
  if (!url || !allowedBaseUrl) return false;
  try {
    const target = new URL(url);
    const allowed = new URL(allowedBaseUrl);
    return (
      (target.protocol === 'http:' || target.protocol === 'https:') &&
      target.origin === allowed.origin
    );
  } catch {
    return false;
  }
}

/**
 * Opens an external HTTP/HTTPS URL safely in a new tab with `noopener,noreferrer`.
 */
export function openExternalUrl(url: string | null | undefined): boolean {
  if (typeof window === 'undefined' || !isSafeHttpUrl(url)) {
    return false;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

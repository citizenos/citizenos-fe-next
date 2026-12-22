/**
 * Safely decodes the `userId` claim from a JWT payload without verifying its signature.
 * Used solely for client-side UX guards (server always enforces verification).
 */
export function getJwtUserId(token?: string | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    if (typeof atob !== 'function') return null;
    const json = atob(padded);
    const payload = JSON.parse(json) as { userId?: unknown };
    return typeof payload?.userId === 'string' ? payload.userId : null;
  } catch {
    return null;
  }
}

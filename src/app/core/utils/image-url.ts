export function withImageCacheBust(url?: string | null, version?: string | number | null): string {
  if (!url) return '';
  if (!version || url.startsWith('data:') || url.startsWith('blob:') || /[?&]v=/.test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}t=${encodeURIComponent(String(version))}`;
}

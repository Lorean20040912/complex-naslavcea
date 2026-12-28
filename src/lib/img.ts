/**
 * Phones get the 640px copy of a site photo (name-m.webp), larger screens the full one.
 * Photos uploaded from the panel (/media/…) are already sized on upload and have no copy.
 */
export function srcSet(src: string): string | undefined {
  if (!src.startsWith("/img/") || !src.endsWith(".webp")) return undefined;
  return `${src.replace(/\.webp$/, "-m.webp")} 640w, ${src} 1400w`;
}

/** Client-safe affiliate helpers. Do not import `next/cache` or Supabase from here. */

export type AffiliateGoMap = Record<string, string>;

export function toolHasAffiliate(affiliates: AffiliateGoMap, toolSlug: string): boolean {
  return Boolean(affiliates[toolSlug]);
}

export function visitHref(affiliates: AffiliateGoMap, toolSlug: string): string {
  return `/go/${affiliates[toolSlug] || toolSlug}`;
}

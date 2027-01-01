import { useDomainsList } from "@/hooks/useDomains";
import { API_BASE_URL } from "@/lib/api/client";

/**
 * Public origin of the live site (prefers a verified primary custom domain),
 * falling back to the API origin when no domain is configured.
 */
export const usePublicBase = (): string => {
  const domains = useDomainsList().data ?? [];
  const pick =
    domains.find((d) => d.isPrimary && d.status === "verified") ??
    domains.find((d) => d.status === "verified") ??
    domains.find((d) => d.isPrimary) ??
    domains[0];
  if (pick) {
    const scheme = pick.domain.startsWith("localhost") ? "http" : "https";
    return `${scheme}://${pick.domain}`;
  }
  return API_BASE_URL;
};

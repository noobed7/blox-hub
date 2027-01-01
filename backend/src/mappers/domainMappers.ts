import type { DomainStatus, DomainVerificationRecord } from "@/db/schema/tenantDomains";

// Vercel's shared anycast targets for pointing DNS at a deployment.
const VERCEL_A_RECORD = "76.76.21.21";
const VERCEL_CNAME_TARGET = "cname.vercel-dns.com";

type DnsRecord = { type: string; name: string; value: string };

type DomainRow = {
    id: string;
    domain: string;
    isPrimary: boolean;
    status: DomainStatus;
    verification: DomainVerificationRecord[] | null;
    verifiedAt: Date | null;
    createdAt: Date;
};

const isApex = (domain: string): boolean => domain.split(".").filter(Boolean).length === 2;

const isLocal = (domain: string): boolean =>
    domain === "localhost" || domain.startsWith("localhost:");

/** DNS records the user must add at their registrar to point traffic at Vercel. */
const computeDnsRecords = (
    domain: string,
    verification: DomainVerificationRecord[] | null
): DnsRecord[] => {
    if (isLocal(domain)) return [];

    const records: DnsRecord[] = [];

    if (isApex(domain)) {
        records.push({ type: "A", name: "@", value: VERCEL_A_RECORD });
    } else {
        const subdomain = domain.split(".")[0];
        records.push({ type: "CNAME", name: subdomain, value: VERCEL_CNAME_TARGET });
    }

    for (const record of verification ?? []) {
        if (record.type?.toUpperCase() === "TXT") {
            records.push({ type: "TXT", name: record.domain, value: record.value });
        }
    }

    return records;
};

export const toDomainResponse = (domain: DomainRow) => ({
    id: domain.id,
    domain: domain.domain,
    isPrimary: domain.isPrimary,
    status: domain.status,
    verification: domain.verification ?? null,
    verifiedAt: domain.verifiedAt,
    dnsRecords: computeDnsRecords(domain.domain, domain.verification ?? null),
    createdAt: domain.createdAt,
});

export const toDomainResponseList = (domains: DomainRow[]) => domains.map(toDomainResponse);

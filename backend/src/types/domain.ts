import { z } from "zod";

const HOSTNAME_MAX_LENGTH = 255;
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_REGEX = /^[a-z]{2,63}$/;

const isValidPort = (value: string): boolean => {
    if (!/^\d{1,5}$/.test(value)) {
        return false;
    }

    const port = Number(value);
    return Number.isInteger(port) && port >= 1 && port <= 65535;
};

const isValidDomainInput = (value: string): boolean => {
    if (value.length === 0 || value.length > HOSTNAME_MAX_LENGTH) {
        return false;
    }

    // Local development support: localhost or localhost:port (never in production)
    const isLocal = value === "localhost" || value.startsWith("localhost:");
    if (isLocal && process.env.NODE_ENV === "production") {
        return false;
    }

    if (value === "localhost") {
        return true;
    }

    if (value.startsWith("localhost:")) {
        return isValidPort(value.slice("localhost:".length));
    }

    if (value.includes(":")) {
        return false;
    }

    const labels = value.split(".");
    if (labels.length < 2) {
        return false;
    }

    const tld = labels[labels.length - 1];
    if (!TLD_REGEX.test(tld)) {
        return false;
    }

    return labels.every((label) => DOMAIN_LABEL_REGEX.test(label));
};

export const createDomainSchema = z.object({
    domain: z
        .string()
        .trim()
        .toLowerCase()
        .refine(isValidDomainInput, "Invalid domain format"),
    isPrimary: z.boolean().optional().default(false),
});

export type CreateDomainInput = z.infer<typeof createDomainSchema>;

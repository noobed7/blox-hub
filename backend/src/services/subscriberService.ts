import { NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { subscriberRepository } from "../repository/subscriberRepository";
import { settingsRepository } from "../repository/settingsRepository";
import { normalizeLanguage } from "../render/i18n";
import type { SubscriberDetail } from "../types/newsletter";

type Row = Awaited<ReturnType<typeof subscriberRepository.listAll>>[number];

const toDetail = (row: Row): SubscriberDetail => ({
    id: row.id,
    email: row.email,
    language: row.language,
    source: row.source,
    date: row.createdOn.toISOString(),
});

/** Neutralise spreadsheet formula injection and quote for CSV. */
const csvCell = (value: string): string => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
};

export const subscriberService = {
    /**
     * Records a sign-up. A duplicate is silently ignored so the caller cannot
     * tell whether an address was already subscribed.
     */
    subscribe: async (email: string, source: string | undefined, clientGuid: string) => {
        const settings = await settingsRepository.getByClientGuid(clientGuid);
        await subscriberRepository.insertIgnoreDuplicate({
            clientGuid,
            email,
            language: normalizeLanguage(settings?.language),
            source: source || null,
        });
        logger.info({ clientGuid }, "Newsletter sign-up processed");
    },

    list: async (clientGuid: string, page: number, limit: number, search?: string) => {
        const { rows, total } = await subscriberRepository.list(clientGuid, limit, (page - 1) * limit, search);
        return {
            subscribers: rows.map(toDetail),
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    },

    exportCsv: async (clientGuid: string): Promise<string> => {
        const rows = await subscriberRepository.listAll(clientGuid);
        const lines = ["email,language,source,subscribed_at"];
        for (const r of rows) {
            lines.push([r.email, r.language ?? "", r.source ?? "", r.createdOn.toISOString()].map(csvCell).join(","));
        }
        return lines.join("\r\n") + "\r\n";
    },

    delete: async (id: string, clientGuid: string) => {
        const deleted = await subscriberRepository.deleteById(id, clientGuid);
        if (!deleted) throw new NotFoundError("Subscriber not found");
        logger.info({ clientGuid, subscriberId: id }, "Subscriber deleted");
    },
};

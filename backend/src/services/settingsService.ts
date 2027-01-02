import { toSettingsResponse, toPublicSettingsResponse } from "@/mappers/settingsMappers";
import { settingsRepository } from "@/repository/settingsRepository";
import { UpdateSettingsInput } from "@/types/settings";
import type { SettingsResponse, PublicSettingsResponse } from "@/types/settings";
import { logger } from "@/lib/logger";
import { DEFAULT_SETTINGS } from "@/constants/settings";
import { withTransaction, type DbOrTx } from "@/db";
import { ConflictError } from "@/lib/errors";
import { sameJson } from "@/lib/same-json";
import type { Design } from "@/render/style";

const DESIGN_CONFLICT =
    "The blog design was changed somewhere else after you opened it. Reload the page to see the latest version, then redo your change.";

export type DesignSave = {
    /** The user's own change, and the design it was made on (pending if any, else live). */
    update?: { design: Design; base: Design };
    publish: boolean;
    /** When publishing: the design the user was looking at. Pending changes they have not seen stay private. */
    seen?: Design;
};

export const settingsService = {
    /**
     * The design part of a page save, inside its transaction. A draft save only
     * stores the change as pending; publishing makes the pending design live.
     */
    savePageDesign: async ({ update, publish, seen }: DesignSave, clientGuid: string, tx: DbOrTx): Promise<void> => {
        if (!update) {
            if (!publish || !seen) return;
            const current = await settingsRepository.getByClientGuid(clientGuid, tx);
            if (!current?.designDraft) return;
        }
        const row = await settingsRepository.lockByClientGuid(clientGuid, tx);
        const live = row.design ?? {};
        let pending = row.designDraft;
        if (update) {
            if (!sameJson(update.base, pending ?? live)) throw new ConflictError(DESIGN_CONFLICT);
            pending = sameJson(update.design, live) ? null : update.design;
        } else if (pending && !sameJson(seen, pending)) {
            throw new ConflictError(DESIGN_CONFLICT);
        }
        const goLive = publish && pending !== null;
        await settingsRepository.upsert(
            clientGuid,
            goLive ? { design: pending, designDraft: null } : { designDraft: pending },
            tx
        );
    },

    discardDesignDraft: async (clientGuid: string): Promise<SettingsResponse> => {
        const current = await settingsRepository.getByClientGuid(clientGuid);
        if (!current) return DEFAULT_SETTINGS;
        const row = await settingsRepository.upsert(clientGuid, { designDraft: null });
        logger.info({ clientGuid }, "Pending design discarded");
        return toSettingsResponse(row);
    },

    getSettings: async (clientGuid: string): Promise<SettingsResponse> => {
        const row = await settingsRepository.getByClientGuid(clientGuid);

        if (!row) {
            logger.info({ clientGuid }, "No settings found, returning defaults");
            return DEFAULT_SETTINGS;
        }

        logger.info({ clientGuid }, "Settings retrieved");
        return toSettingsResponse(row);
    },

    getPublicSettings: async (clientGuid: string): Promise<PublicSettingsResponse> => {
        const row = await settingsRepository.getByClientGuid(clientGuid);

        if (!row) {
            logger.info({ clientGuid }, "No public settings found, returning defaults");
            return toPublicSettingsResponse(DEFAULT_SETTINGS);
        }

        logger.info({ clientGuid }, "Public settings retrieved");
        return toPublicSettingsResponse(row);
    },

    /**
     * Saves settings live. A design given here replaces pending builder changes,
     * so `designBase` must show the caller has seen them.
     */
    updateSettings: async (input: UpdateSettingsInput, clientGuid: string): Promise<SettingsResponse> => {
        const { designBase, ...data } = input;
        const row = data.design === undefined
            ? await settingsRepository.upsert(clientGuid, data)
            : await withTransaction(async (tx) => {
                const current = await settingsRepository.lockByClientGuid(clientGuid, tx);
                const seen = designBase === undefined ? undefined : designBase ?? {};
                if (seen === undefined && current.designDraft) {
                    throw new ConflictError(
                        "The blog has unpublished design changes from the builder. Publish or discard them first."
                    );
                }
                if (seen !== undefined && !sameJson(seen, current.designDraft ?? current.design ?? {})) {
                    throw new ConflictError(DESIGN_CONFLICT);
                }
                return settingsRepository.upsert(clientGuid, { ...data, designDraft: null }, tx);
            });

        logger.info({ clientGuid }, "Settings updated");
        return toSettingsResponse(row);
    },
};

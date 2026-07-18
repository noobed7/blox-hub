import { toSettingsResponse, toPublicSettingsResponse } from "@/mappers/settingsMappers";
import { settingsRepository } from "@/repository/settingsRepository";
import { UpdateSettingsInput } from "@/types/settings";
import type { SettingsResponse, PublicSettingsResponse } from "@/types/settings";
import { logger } from "@/lib/logger";
import { DEFAULT_SETTINGS } from "@/constants/settings";

export const settingsService = {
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
            return toPublicSettingsResponse(DEFAULT_SETTINGS as any);
        }

        logger.info({ clientGuid }, "Public settings retrieved");
        return toPublicSettingsResponse(row);
    },

    updateSettings: async (data: UpdateSettingsInput, clientGuid: string): Promise<SettingsResponse> => {
        const row = await settingsRepository.upsert(clientGuid, data);

        logger.info({ clientGuid }, "Settings updated");
        return toSettingsResponse(row);
    },
};

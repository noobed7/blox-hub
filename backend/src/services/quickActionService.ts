import { BadRequestError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { collectionRepository } from "@/repository/collectionRepository";
import { pageRepository } from "@/repository/pageRepository";
import { settingsRepository } from "@/repository/settingsRepository";
import { quickActionKey, quickActionSchema, type QuickAction, type QuickActionsResponse } from "@/types/quickActions";

/** The actions whose target still exists in this tenant. */
const existing = async (actions: QuickAction[], clientGuid: string): Promise<QuickAction[]> => {
    const pageIds = actions.flatMap((a) => (a.type === "edit-page" ? [a.pageId] : []));
    const [collections, pages] = await Promise.all([
        actions.some((a) => a.type === "new-entry") ? collectionRepository.list(clientGuid) : [],
        pageRepository.getTitlesByIds(pageIds, clientGuid),
    ]);
    const collectionIds = new Set(collections.map((c) => c.id));
    return actions.filter((a) => {
        if (a.type === "new-entry") return collectionIds.has(a.collectionId);
        if (a.type === "edit-page") return pages.has(a.pageId);
        return true;
    });
};

export const quickActionService = {
    get: async (clientGuid: string): Promise<QuickActionsResponse> => {
        const stored: unknown = (await settingsRepository.getByClientGuid(clientGuid))?.quickActions;
        if (!Array.isArray(stored)) return { actions: null };
        const valid = new Map<string, QuickAction>();
        for (const item of stored) {
            const parsed = quickActionSchema.safeParse(item);
            if (parsed.success) valid.set(quickActionKey(parsed.data), parsed.data);
        }
        return { actions: await existing([...valid.values()], clientGuid) };
    },

    update: async (actions: QuickAction[] | null, clientGuid: string): Promise<QuickActionsResponse> => {
        if (actions && (await existing(actions, clientGuid)).length !== actions.length) {
            throw new BadRequestError("A shortcut points to something that no longer exists. Reload and try again.");
        }
        await settingsRepository.upsert(clientGuid, { quickActions: actions });
        logger.info({ clientGuid }, "Quick actions updated");
        return { actions };
    },
};

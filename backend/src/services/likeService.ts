import { createHash } from "node:crypto";
import { NotFoundError } from "../lib/errors";
import { ENTRY_STATUS } from "../constants/entryStatus";
import { entryRepository } from "../repository/entryRepository";
import { likeRepository, type LikeTarget } from "../repository/likeRepository";
import { pageRepository } from "../repository/pageRepository";

export type LikeState = { count: number; liked: boolean };

/** Only a hash of the browser id is stored, salted with the tenant so ids do not link across sites. */
export const hashVoter = (browserId: string, clientGuid: string): string =>
    createHash("sha256").update(`${clientGuid}:${browserId}`).digest("hex");

/** Resolves and checks the target inside the tenant; throws NotFoundError otherwise. */
const resolveTarget = async (
    clientGuid: string,
    ids: { pageId?: string; entryId?: string }
): Promise<LikeTarget> => {
    if (ids.entryId) {
        const entry = await entryRepository.getById(ids.entryId, clientGuid);
        if (!entry || entry.status !== ENTRY_STATUS.PUBLISHED) throw new NotFoundError("Entry not found");
        return { entryId: entry.id };
    }
    const page = ids.pageId ? await pageRepository.getById(ids.pageId, clientGuid) : undefined;
    if (!page) throw new NotFoundError("Page not found");
    return { pageId: page.id };
};

export const likeService = {
    get: async (clientGuid: string, ids: { pageId?: string; entryId?: string }, browserId?: string): Promise<LikeState> => {
        const target = await resolveTarget(clientGuid, ids);
        const [count, liked] = await Promise.all([
            likeRepository.count(clientGuid, target),
            browserId ? likeRepository.has(clientGuid, target, hashVoter(browserId, clientGuid)) : false,
        ]);
        return { count, liked };
    },

    set: async (
        clientGuid: string,
        ids: { pageId?: string; entryId?: string },
        browserId: string,
        liked: boolean
    ): Promise<LikeState> => {
        const target = await resolveTarget(clientGuid, ids);
        const voter = hashVoter(browserId, clientGuid);
        if (liked) await likeRepository.add(clientGuid, target, voter);
        else await likeRepository.remove(clientGuid, target, voter);
        return { count: await likeRepository.count(clientGuid, target), liked };
    },
};

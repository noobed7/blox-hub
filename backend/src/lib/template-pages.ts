import { pageRepository } from "@/repository/pageRepository";
import { PAGE_STATUS } from "@/constants/pageStatus";

/**
 * The version of an assigned collection template to render. A page is a draft
 * and a published row sharing a slug, and a collection may point at either.
 * Visitors get the published one (null when it was never published, so the
 * built-in layout is used); previews get the draft. The assigned id is kept,
 * because comment and like threads are keyed by it.
 */
export const findTemplateVersion = async (pageId: string, clientGuid: string, preview = false) => {
    const assigned = await pageRepository.getById(pageId, clientGuid);
    if (!assigned) return null;
    const { draft, published } = await pageRepository.getBySlugAll(assigned.slug, clientGuid);
    const version = preview
        ? (draft ?? published)
        : assigned.status === PAGE_STATUS.PUBLISHED ? assigned : published;
    return version ? { ...version, id: assigned.id } : null;
};

import { BadRequestError, NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { commentRepository } from "../repository/commentRepository";
import { commentLikeRepository } from "../repository/commentLikeRepository";
import { hashVoter } from "./likeService";
import { entryRepository } from "../repository/entryRepository";
import { ENTRY_STATUS } from "../constants/entryStatus";
import { pageRepository } from "../repository/pageRepository";
import { settingsRepository } from "../repository/settingsRepository";
import { CreateCommentInput, CreateReplyInput } from "../types/comment";
import { CommentStatus, COMMENT_STATUS } from "../constants/commentStatus";
import { DEFAULT_SETTINGS } from "../constants/settings";
import { withTransaction } from "../db";
import { buildPublicCommentTree, toCommentDetail } from "../mappers/commentMappers";

/**
 * Decides the initial moderation status of a visitor-submitted comment based on
 * the tenant's settings:
 * - requireApproval: every comment waits for manual approval (pending)
 * - requirePreviousApproval: auto-approve only if this email had a prior approved comment
 * - otherwise: auto-approve
 */
const resolveInitialCommentStatus = async (
    email: string,
    clientGuid: string
): Promise<CommentStatus> => {
    const settings = await settingsRepository.getByClientGuid(clientGuid);
    const requireApproval = settings?.requireApproval ?? DEFAULT_SETTINGS.requireApproval;
    const requirePreviousApproval =
        settings?.requirePreviousApproval ?? DEFAULT_SETTINGS.requirePreviousApproval;

    if (requireApproval) {
        return COMMENT_STATUS.PENDING;
    }

    if (requirePreviousApproval) {
        // Guests give no email, so nothing shows they were approved before.
        const hasApproved = email !== "" && await commentRepository.hasApprovedCommentByEmail(email, clientGuid);
        return hasApproved ? COMMENT_STATUS.APPROVED : COMMENT_STATUS.PENDING;
    }

    return COMMENT_STATUS.APPROVED;
};

export const commentService = {
    /** A suspected bot's comment is kept as spam (recoverable in the admin), while the
     *  returned status stays the one a normal submission would have got. */
    submitPublicComment: async (
        input: CreateCommentInput,
        clientGuid: string,
        { suspectedBot = false }: { suspectedBot?: boolean } = {}
    ) => {
        const page = await pageRepository.getById(input.pageId, clientGuid);
        if (!page) {
            throw new NotFoundError("Page not found");
        }

        const entryId = input.entryId ?? null;
        let title = page.title;
        if (entryId) {
            const entry = await entryRepository.getById(entryId, clientGuid);
            if (!entry || entry.status !== ENTRY_STATUS.PUBLISHED) {
                throw new NotFoundError("Entry not found");
            }
            title = entry.title;
        }

        if (input.parentId) {
            const parent = await commentRepository.getById(input.parentId, clientGuid);
            if (!parent) {
                throw new NotFoundError("Parent comment not found");
            }
            if (parent.parentId) {
                throw new BadRequestError("Cannot reply to a reply");
            }
            if (!entryId && parent.pageId !== input.pageId) {
                throw new BadRequestError("Parent comment belongs to a different page");
            }
            if ((parent.entryId ?? null) !== entryId) {
                throw new BadRequestError("Parent comment belongs to a different thread");
            }
        }

        const status = await resolveInitialCommentStatus(input.email, clientGuid);

        const comment = await commentRepository.insert({
            clientGuid,
            pageId: input.pageId,
            entryId,
            author: input.author,
            email: input.email,
            website: input.website || null,
            content: input.content,
            status: suspectedBot ? COMMENT_STATUS.SPAM : status,
            parentId: input.parentId ?? null,
        });

        logger.info(
            { clientGuid, commentId: comment.id, pageId: input.pageId, status: comment.status, suspectedBot },
            "Comment created"
        );
        return toCommentDetail({ ...comment, status }, title);
    },

    createAdminReply: async (parentId: string, input: CreateReplyInput, clientGuid: string) => {
        const parent = await commentRepository.getById(parentId, clientGuid);
        if (!parent) {
            throw new NotFoundError("Comment not found");
        }
        if (parent.parentId) {
            throw new BadRequestError("Cannot reply to a reply");
        }

        const page = await pageRepository.getById(parent.pageId, clientGuid);
        if (!page) {
            throw new NotFoundError("Page not found");
        }

        let title = page.title;
        if (parent.entryId) {
            const entry = await entryRepository.getById(parent.entryId, clientGuid);
            if (entry) title = entry.title;
        }

        const reply = await commentRepository.insert({
            clientGuid,
            pageId: parent.pageId,
            entryId: parent.entryId,
            author: "Admin",
            email: "",
            isAdmin: true,
            content: input.content,
            status: COMMENT_STATUS.APPROVED,
            parentId,
        });

        logger.info({ clientGuid, replyId: reply.id, parentId }, "Admin reply created");
        return toCommentDetail(reply, title);
    },

    listComments: async (
        clientGuid: string,
        page: number,
        limit: number,
        status?: CommentStatus
    ) => {
        const offset = (page - 1) * limit;
        const { rows, total } = await commentRepository.listAll(clientGuid, limit, offset, status);

        const parentIds = rows.map(r => r.id);
        const replies = await commentRepository.listReplies(parentIds, clientGuid);

        const pageIds = [...new Set([...rows, ...replies].map(r => r.pageId))];
        const pageTitles = await pageRepository.getTitlesByIds(pageIds, clientGuid);

        const entryIds = [
            ...new Set(
                [...rows, ...replies]
                    .map(r => r.entryId)
                    .filter((id): id is string => Boolean(id))
            ),
        ];
        const entryTitles = await entryRepository.getTitlesByIds(entryIds, clientGuid);
        const titleFor = (r: { pageId: string; entryId: string | null }) =>
            (r.entryId ? entryTitles.get(r.entryId) : undefined) ??
            pageTitles.get(r.pageId) ??
            "Unknown";

        const helpful = await commentLikeRepository.counts(clientGuid, [...rows, ...replies].map(r => r.id));
        const comments = rows.map(row => {
            const childReplies = replies
                .filter(r => r.parentId === row.id)
                .map(r => toCommentDetail(r, titleFor(r), [], helpful.get(r.id)));

            return toCommentDetail(row, titleFor(row), childReplies, helpful.get(row.id));
        });

        const counts = await commentRepository.countByStatus(clientGuid);

        logger.info({ clientGuid, count: rows.length, page, limit, status }, "Comments listed");
        return {
            comments,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            counts,
        };
    },

    approveComment: async (id: string, clientGuid: string) => {
        const updated = await commentRepository.updateStatus(id, clientGuid, COMMENT_STATUS.APPROVED);
        if (!updated) {
            throw new NotFoundError("Comment not found");
        }

        logger.info({ clientGuid, commentId: id }, "Comment approved");
        return updated;
    },

    markAsSpam: async (id: string, clientGuid: string) => {
        const updated = await commentRepository.updateStatus(id, clientGuid, COMMENT_STATUS.SPAM);
        if (!updated) {
            throw new NotFoundError("Comment not found");
        }

        logger.info({ clientGuid, commentId: id }, "Comment marked as spam");
        return updated;
    },

    updateStatus: async (id: string, clientGuid: string, status: CommentStatus) => {
        const updated = await commentRepository.updateStatus(id, clientGuid, status);
        if (!updated) {
            throw new NotFoundError("Comment not found");
        }

        logger.info({ clientGuid, commentId: id, status }, "Comment status updated");
        return updated;
    },

    deleteComment: async (id: string, clientGuid: string) => {
        const deleted = await withTransaction(async (tx) => {
            const result = await commentRepository.deleteById(id, clientGuid, tx);
            if (!result) {
                throw new NotFoundError("Comment not found");
            }
            return result;
        });

        logger.info({ clientGuid, commentId: id }, "Comment deleted");
        return deleted;
    },

    listPublicComments: async (pageId: string, clientGuid: string, entryId?: string, browserId?: string) => {
        const page = await pageRepository.getById(pageId, clientGuid);
        if (!page) {
            throw new NotFoundError("Page not found");
        }

        if (entryId) {
            const entry = await entryRepository.getById(entryId, clientGuid);
            if (!entry || entry.status !== ENTRY_STATUS.PUBLISHED) {
                throw new NotFoundError("Entry not found");
            }
        }

        const rows = await commentRepository.listApprovedByPage(pageId, clientGuid, entryId);
        const ids = rows.map(r => r.id);
        const [counts, mine] = await Promise.all([
            commentLikeRepository.counts(clientGuid, ids),
            browserId
                ? commentLikeRepository.markedBy(clientGuid, ids, hashVoter(browserId, clientGuid))
                : new Set<string>(),
        ]);
        const tree = buildPublicCommentTree(rows, { counts, mine });

        logger.info({ clientGuid, pageId, entryId, count: rows.length }, "Public comments listed");
        return tree;
    },

    /** Only comments visitors can actually see can be marked: approved, in an approved thread. */
    setHelpful: async (commentId: string, clientGuid: string, browserId: string, helpful: boolean) => {
        const comment = await commentRepository.getById(commentId, clientGuid);
        const parent = comment?.parentId
            ? await commentRepository.getById(comment.parentId, clientGuid)
            : comment;
        if (comment?.status !== COMMENT_STATUS.APPROVED || parent?.status !== COMMENT_STATUS.APPROVED) {
            throw new NotFoundError("Comment not found");
        }
        if (comment.entryId) {
            const entry = await entryRepository.getById(comment.entryId, clientGuid);
            if (entry?.status !== ENTRY_STATUS.PUBLISHED) throw new NotFoundError("Comment not found");
        }

        const voter = hashVoter(browserId, clientGuid);
        if (helpful) await commentLikeRepository.add(clientGuid, commentId, voter);
        else await commentLikeRepository.remove(clientGuid, commentId, voter);
        const counts = await commentLikeRepository.counts(clientGuid, [commentId]);
        return { count: counts.get(commentId) ?? 0, helpful };
    },
};

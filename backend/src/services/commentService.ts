import { NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { commentRepository } from "../repository/commentRepository";
import { pageRepository } from "../repository/pageRepository";
import { CreateCommentInput, CreateReplyInput } from "../types/comment";
import { CommentStatus, COMMENT_STATUS } from "../constants/commentStatus";
import { withTransaction } from "../db";
import { buildPublicCommentTree, toCommentDetail } from "../mappers/commentMappers";

export const commentService = {
    submitPublicComment: async (input: CreateCommentInput, clientGuid: string) => {
        const page = await pageRepository.getById(input.pageId, clientGuid);
        if (!page) {
            throw new NotFoundError("Page not found");
        }

        if (input.parentId) {
            const parent = await commentRepository.getById(input.parentId, clientGuid);
            if (!parent) {
                throw new NotFoundError("Parent comment not found");
            }
        }

        const comment = await commentRepository.insert({
            clientGuid,
            pageId: input.pageId,
            author: input.author,
            email: input.email,
            content: input.content,
            status: COMMENT_STATUS.PENDING,
            parentId: input.parentId ?? null,
        });

        logger.info({ clientGuid, commentId: comment.id, pageId: input.pageId }, "Comment created");
        return toCommentDetail(comment, page.title);
    },

    createAdminReply: async (parentId: string, input: CreateReplyInput, clientGuid: string) => {
        const parent = await commentRepository.getById(parentId, clientGuid);
        if (!parent) {
            throw new NotFoundError("Comment not found");
        }

        const page = await pageRepository.getById(parent.pageId, clientGuid);
        if (!page) {
            throw new NotFoundError("Page not found");
        }

        const reply = await commentRepository.insert({
            clientGuid,
            pageId: parent.pageId,
            author: "Admin",
            email: "",
            content: input.content,
            status: COMMENT_STATUS.APPROVED,
            parentId,
        });

        logger.info({ clientGuid, replyId: reply.id, parentId }, "Admin reply created");
        return toCommentDetail(reply, page.title);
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
        const pageTitles: Record<string, string> = {};
        for (const pageId of pageIds) {
            const pg = await pageRepository.getById(pageId, clientGuid);
            pageTitles[pageId] = pg?.title ?? "Unknown";
        }

        const comments = rows.map(row => {
            const childReplies = replies
                .filter(r => r.parentId === row.id)
                .map(r => toCommentDetail(r, pageTitles[r.pageId] ?? "Unknown"));

            return toCommentDetail(row, pageTitles[row.pageId] ?? "Unknown", childReplies);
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

    listPublicComments: async (pageId: string, clientGuid: string) => {
        const page = await pageRepository.getById(pageId, clientGuid);
        if (!page) {
            throw new NotFoundError("Page not found");
        }

        const rows = await commentRepository.listApprovedByPage(pageId, clientGuid);
        const tree = buildPublicCommentTree(rows);

        logger.info({ clientGuid, pageId, count: rows.length }, "Public comments listed");
        return tree;
    },
};

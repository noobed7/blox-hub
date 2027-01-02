import { NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { contactMessageRepository } from "../repository/contactMessageRepository";
import type { ContactMessageDetail, ContactMessageInput } from "../types/contact";

type Row = Awaited<ReturnType<typeof contactMessageRepository.insert>>;

const toDetail = (row: Row): ContactMessageDetail => ({
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    isRead: row.isRead,
    date: row.createdOn.toISOString(),
});

export const contactMessageService = {
    submit: async (input: ContactMessageInput, clientGuid: string) => {
        const row = await contactMessageRepository.insert({
            clientGuid,
            name: input.name,
            email: input.email,
            subject: input.subject ?? "",
            message: input.message,
        });
        logger.info({ clientGuid, messageId: row.id }, "Contact message received");
    },

    list: async (clientGuid: string, page: number, limit: number, unreadOnly: boolean) => {
        const { rows, total, unread } = await contactMessageRepository.list(
            clientGuid, limit, (page - 1) * limit, unreadOnly
        );
        return {
            messages: rows.map(toDetail),
            total,
            unread,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    },

    setRead: async (id: string, clientGuid: string, isRead: boolean) => {
        const row = await contactMessageRepository.setRead(id, clientGuid, isRead);
        if (!row) throw new NotFoundError("Message not found");
        return toDetail(row);
    },

    delete: async (id: string, clientGuid: string) => {
        const row = await contactMessageRepository.deleteById(id, clientGuid);
        if (!row) throw new NotFoundError("Message not found");
        logger.info({ clientGuid, messageId: id }, "Contact message deleted");
    },
};

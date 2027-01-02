import * as z from "zod";

export const contactMessageSchema = z.object({
    name: z.string().trim().min(1).max(255),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    subject: z.string().trim().max(255).optional().default(""),
    message: z.string().trim().min(1).max(5000),
    // Honeypot: real visitors never see or fill this field.
    website: z.string().max(500).optional(),
});

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

export const updateContactMessageSchema = z.object({
    isRead: z.boolean(),
});

export type ContactMessageDetail = {
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    isRead: boolean;
    date: string;
};

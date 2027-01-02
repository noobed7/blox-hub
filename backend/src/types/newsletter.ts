import * as z from "zod";

const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const subscribeSchema = z.object({
    email: emailField,
    // Honeypot: real visitors never see or fill this field.
    website: z.string().max(500).optional(),
    source: z.string().trim().max(255).optional(),
});

export type SubscribeInput = z.infer<typeof subscribeSchema>;

export type SubscriberDetail = {
    id: string;
    email: string;
    language: string | null;
    source: string | null;
    date: string;
};

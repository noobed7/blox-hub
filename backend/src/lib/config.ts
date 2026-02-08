//Fail on Startup not during runtime
import { z } from 'zod';

const envSchema = z.object({
    AUTH_SECRET: z.string().min(32),
    AUTH_GOOGLE_ID: z.string(),
    AUTH_GOOGLE_SECRET: z.string(),
    DATABASE_URL: z.string(),
});

export const env = envSchema.parse(process.env);
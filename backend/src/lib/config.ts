//Fail on Startup not during runtime
import { z } from 'zod';

const envSchema = z.object({
    AUTH_SECRET: z.string().min(32),
    AUTH_GOOGLE_ID: z.string().min(1),
    AUTH_GOOGLE_SECRET: z.string().min(1),
    DATABASE_URL: z.url().min(1),
    PUBLIC_URL: z.url().optional(),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_ACCOUNT_ID: z.string().min(1),
    R2_BUCKET_NAME: z.string().min(1),
    R2_PUBLIC_DOMAIN: z.url("R2_PUBLIC_DOMAIN must be a valid URL "),
    // Optional S3 endpoint override. Set this for a local S3-compatible store
    // (e.g. MinIO at http://localhost:9000); when unset we derive the Cloudflare
    // R2 endpoint from R2_ACCOUNT_ID.
    R2_ENDPOINT: z.url().optional(),
    // Signing region. Cloudflare R2 uses "auto" (the default); a local MinIO
    // must match its configured region (e.g. "eu-west-2") or presigned requests
    // fail with a signature/"MissingFields" error.
    R2_REGION: z.string().min(1).optional(),
    // Optional: enables self-serve custom-domain provisioning via the Vercel API.
    VERCEL_API_TOKEN: z.string().min(1).optional(),
    VERCEL_PROJECT_ID: z.string().min(1).optional(),
    VERCEL_TEAM_ID: z.string().min(1).optional(),
});
const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    const message = parsedEnv.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join("\n");
    throw new Error(`Invalid environment variables:\n${message}`);
}

export const env = parsedEnv.data;
if (process.env.NODE_ENV === 'production' && !env.PUBLIC_URL) {
    throw new Error("PUBLIC_URL is required in production");
}
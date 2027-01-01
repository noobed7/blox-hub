import { S3Client } from "@aws-sdk/client-s3";
import { env } from "./config";

// Use an explicit endpoint when provided (local MinIO / S3-compatible dev),
// otherwise derive the Cloudflare R2 endpoint from the account id. Custom
// endpoints like MinIO require path-style addressing.
const endpoint =
    env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;

export const r2 = new S3Client({
    region: env.R2_REGION ?? "auto",
    endpoint,
    forcePathStyle: Boolean(env.R2_ENDPOINT),
    // Presigned URLs are consumed by a plain browser PUT, so the SDK must not
    // add checksum headers/trailers the browser can't reproduce (SDK v3 adds
    // these by default and they break presigned uploads to R2/MinIO).
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
});
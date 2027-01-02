/**
 * S3-compatible storage (Cloudflare R2 / MinIO), configured from the same
 * R2_* variables as backend/src/lib/r2.ts. Loaded lazily so unit tests and
 * dry-runs never need the SDK or credentials.
 */
export const createS3Storage = async (env = process.env) => {
  for (const k of ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"]) {
    if (!env[k]) throw new Error(`${k} is not set`);
  }
  if (!env.R2_ENDPOINT && !env.R2_ACCOUNT_ID) throw new Error("Set R2_ENDPOINT or R2_ACCOUNT_ID");
  const { S3Client, HeadObjectCommand, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const endpoint = env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const s3 = new S3Client({
    region: env.R2_REGION ?? "auto",
    endpoint,
    forcePathStyle: Boolean(env.R2_ENDPOINT),
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
  });
  const Bucket = env.R2_BUCKET_NAME;
  return {
    head: async (key) => {
      try {
        const r = await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
        return { exists: true, size: r.ContentLength ?? 0, contentType: r.ContentType ?? "application/octet-stream" };
      } catch (err) {
        if (err?.$metadata?.httpStatusCode === 404 || err?.name === "NotFound") {
          return { exists: false, size: 0, contentType: "" };
        }
        throw err; // auth/network errors must not look like "missing"
      }
    },
    put: async (key, body, contentType) => {
      await s3.send(
        new PutObjectCommand({
          Bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          ContentLength: body.length,
          CacheControl: "public, max-age=31536000, immutable",
        })
      );
    },
  };
};

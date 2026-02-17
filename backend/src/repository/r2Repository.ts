import { HeadObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { r2 } from "../lib/r2";
import { env } from "../lib/config";
import { logger } from "../lib/logger";

export const r2Repository = {
    createObjectKey: (clientGuid: string, ext: string) => {
        return `uploads/${clientGuid}/${randomUUID()}.${ext}`;
    },

    generateUploadUrl: async (params: {
        objectKey: string;
        contentType: string;
        size: number;
    }) => {
        const { objectKey, contentType, size } = params;

        const command = new PutObjectCommand({
            Bucket: env.R2_BUCKET_NAME,
            Key: objectKey,
            ContentType: contentType,
            ContentLength: size,
        });

        const uploadUrl = await getSignedUrl(r2, command, { expiresIn: 300 });

        return uploadUrl;
    },

    verifyObjectExistence: async (objectKey: string) => {
        try {
            const response = await r2.send(
                new HeadObjectCommand({
                    Bucket: env.R2_BUCKET_NAME,
                    Key: objectKey,
                })
            );

            return {
                exists: true,
                size: response.ContentLength ?? 0,
                contentType: response.ContentType ?? "application/octet-stream",
            };
        } catch (error) {
            return { exists: false, size: 0, contentType: "" };
        }
    },

    deleteObject: async (objectKey: string) => {
        return await r2.send(
            new DeleteObjectCommand({
                Bucket: env.R2_BUCKET_NAME,
                Key: objectKey,
            })
        );
    },
};

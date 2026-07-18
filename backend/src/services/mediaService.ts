import { r2Repository } from "../repository/r2Repository";
import { env } from "../lib/config";
import { mediaRepository } from "../repository/mediaRepository";
import { NotFoundError, UnauthorizedError } from "../lib/errors";
import { logger } from "../lib/logger";

export const mediaService = {
    createMediaUrl: async (params: {
        clientGuid: string;
        contentType: string;
        ext: string;
        size: number;
    }) => {
        const { contentType, ext, clientGuid, size } = params;

        const objectKey = r2Repository.createObjectKey(clientGuid, ext);
        const uploadUrl = await r2Repository.generateUploadUrl({ objectKey, contentType, size });

        logger.info(
            { clientGuid, objectKey, contentType },
            'Generated upload URL'
        );

        return { uploadUrl, objectKey };
    },
    verifyMediaOwnership: (objectKey: string, clientGuid: string): boolean => {
        return objectKey.startsWith(`uploads/${clientGuid}/`);
    },

    saveMedia: async (params: {
        objectKey: string;
        clientGuid: string;
        filename: string;
        alt?: string;
        caption?: string;
    }) => {
        const { objectKey, clientGuid, filename, alt, caption } = params;

        if (!mediaService.verifyMediaOwnership(objectKey, clientGuid)) {
            logger.warn(
                { clientGuid, objectKey },
                'Unauthorized media access attempt'
            );
            throw new UnauthorizedError();
        }

        const existing = await mediaRepository.findByObjectKey({
            clientGuid,
            objectKey,
        });

        if (existing) {
            logger.info(
                { clientGuid, objectKey, mediaId: existing.id },
                'Media already saved, returning existing record'
            );
            return existing;
        }

        const { exists, size, contentType } = await r2Repository.verifyObjectExistence(objectKey);

        if (!exists) {
            logger.warn(
                { clientGuid, objectKey },
                'Media not found in storage'
            );
            throw new NotFoundError('Media file not found in storage');
        }

        const publicUrl = `${env.R2_PUBLIC_DOMAIN}/${objectKey}`;

        const insertedMedia = await mediaRepository.create({
            clientGuid,
            objectKey,
            url: publicUrl,
            filename,
            mimeType: contentType,
            size,
            alt,
            caption,
        });
        logger.info(
            { clientGuid, objectKey, mediaId: insertedMedia?.id },
            'Media saved successfully'
        );
        return insertedMedia;
    },

    updateMediaMetadata: async (params: {
        id: string;
        clientGuid: string;
        alt?: string;
        caption?: string;
    }) => {
        const { id, clientGuid, alt, caption } = params;

        const media = await mediaRepository.findById({ id, clientGuid });

        if (!media) {
            throw new NotFoundError('Media record not found');
        }

        const updatedMetadata = {
            ...media.metadata,
            alt: alt !== undefined ? alt : media.metadata.alt,
            caption: caption !== undefined ? caption : media.metadata.caption,
        };

        const updatedMedia = await mediaRepository.update({
            id,
            clientGuid,
            metadata: updatedMetadata,
        });

        logger.info(
            { clientGuid, mediaId: id },
            'Media metadata updated successfully'
        );

        return updatedMedia;
    },


    deleteMedia: async (id: string, clientGuid: string) => {
        const media = await mediaRepository.findById({ id, clientGuid });

        if (!media) {
            throw new NotFoundError('Media record not found');
        }

        try {
            await r2Repository.deleteObject(media.objectKey);
        } catch (error) {
            logger.error({ error, objectKey: media.objectKey }, 'Failed to delete file from R2');
            throw error;
        }

        await mediaRepository.delete({ id, clientGuid });

        logger.info({ id, clientGuid }, 'Media deleted successfully');
    },

    listMedia: async (clientGuid: string) => {
        return await mediaRepository.list({ clientGuid });
    }
};

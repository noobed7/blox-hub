export type MediaMetadata = {
    filename: string;
    mimeType: string;
    size: number;
    alt?: string;
    caption?: string;
};

export type DeleteMediaResponse = {
    message: string;
};

export type GenerateUploadUrlResponse = {
    uploadUrl: string;
    objectKey: string;
};

export type SaveMediaResponse = {
    id: string;
    clientGuid: string;
    url: string;
    objectKey: string;
    metadata: MediaMetadata;
};

export type ListMediaResponse = SaveMediaResponse[];

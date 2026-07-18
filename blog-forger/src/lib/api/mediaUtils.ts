import type { MediaRecord } from "./types";

export type MediaKind = "image" | "video" | "audio" | "document";

export interface MediaListItem {
  id: string;
  name: string;
  url: string;
  type: MediaKind;
  mimeType: string;
  size: number;
  objectKey: string;
  alt: string;
  caption: string;
}

const detectKind = (mimeType: string | undefined): MediaKind => {
  if (!mimeType) return "document";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return "document";
};

export const toMediaListItem = (record: MediaRecord): MediaListItem => ({
  id: record.id,
  name: record.metadata?.filename ?? record.objectKey,
  url: record.url,
  type: detectKind(record.metadata?.mimeType),
  mimeType: record.metadata?.mimeType ?? "application/octet-stream",
  size: record.metadata?.size ?? 0,
  objectKey: record.objectKey,
  alt: record.metadata?.alt ?? "",
  caption: record.metadata?.caption ?? "",
});

export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 2)} ${units[i]}`;
};

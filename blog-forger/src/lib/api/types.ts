/**
 * Wire-format types shared with the backend.
 *
 * Mirrors `backend/src/types/{me,page,media,domain}.ts`. We intentionally
 * duplicate them here (rather than importing) to keep the FE buildable
 * without depending on the backend tsconfig / paths.
 */

import type { BlogComponent } from "@/components/blog-builder/types";

export type PageStatus = "draft" | "published";

export interface MeResponse {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  tenant: {
    id: string;
  };
}

export interface PageRecord {
  id: string;
  clientGuid: string;
  slug: string;
  title: string;
  description: string | null;
  category: string | null;
  content: BlogComponent[] | null;
  theme: string | null;
  status: PageStatus;
  createdOn: string;
  editedOn: string | null;
  publishedOn: string | null;
}

export interface PagePair {
  draft: PageRecord;
  published: PageRecord | null;
}

export interface ListPagesResponse {
  pages: PageRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreatePageInput {
  title: string;
  description?: string;
  category?: string;
  content: BlogComponent[];
  theme?: string;
  status?: PageStatus;
}

export interface UpdatePageInput {
  title: string;
  description?: string;
  category?: string;
  content: BlogComponent[];
  theme?: string;
  status: PageStatus;
}

export interface MediaRecord {
  id: string;
  clientGuid: string;
  url: string;
  objectKey: string;
  metadata: {
    filename: string;
    mimeType: string;
    size: number;
    alt?: string;
    caption?: string;
  };
}

export interface UpdateMediaInput {
  alt?: string;
  caption?: string;
}

export interface GenerateUploadUrlResponse {
  uploadUrl: string;
  objectKey: string;
}

export type DomainStatus = "pending" | "verified";

export interface DomainVerificationRecord {
  type: string;
  domain: string;
  value: string;
  reason: string;
}

export interface DomainDnsRecord {
  type: string;
  name: string;
  value: string;
}

export interface DomainRecord {
  id: string;
  domain: string;
  isPrimary: boolean;
  status: DomainStatus;
  verification: DomainVerificationRecord[] | null;
  verifiedAt: string | null;
  dnsRecords: DomainDnsRecord[];
  createdAt: string;
}

export interface CreateDomainInput {
  domain: string;
  isPrimary?: boolean;
}

export type CommentStatus = "approved" | "pending" | "spam";

export interface CommentRecord {
  id: string;
  pageId: string;
  postTitle: string;
  author: string;
  email: string;
  content: string;
  status: CommentStatus;
  parentId: string | null;
  date: string;
  replies: CommentRecord[];
}

export interface CommentCounts {
  approved: number;
  pending: number;
  spam: number;
}

export interface ListCommentsResponse {
  comments: CommentRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  counts: CommentCounts;
}

export interface SettingsResponse {
  siteTitle: string;
  tagline: string;
  siteIcon: string | null;
  homeSlug: string | null;
  language: string;
  timezone: string;
  postsPerPage: number;
  emailOnComment: boolean;
  emailOnSpam: boolean;
  emailOnLike: boolean;
  requireApproval: boolean;
  requirePreviousApproval: boolean;
  dateFormat: string;
  timeFormat: string;
  facebookUrl: string | null;
  instagramUrl: string | null;
  twitterUrl: string | null;
  youtubeUrl: string | null;
  metaDescription: string | null;
  keywords: string | null;
}

export type UpdateSettingsInput = Partial<SettingsResponse>;

import type { Design } from "@style";
/**
 * Wire-format types shared with the backend.
 *
 * Mirrors `backend/src/types/{me,page,media,domain}.ts`. We intentionally
 * duplicate them here (rather than importing) to keep the FE buildable
 * without depending on the backend tsconfig / paths.
 */

import type { BlogComponent, ComponentType } from "@/components/blog-builder/types";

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
  status: PageStatus;
  createdOn: string;
  editedOn: string | null;
  publishedOn: string | null;
  /** Admin reads only: version (updatedAt) of each shared block the content was resolved at. */
  sharedVersions?: Record<string, string>;
}

export interface SharedBlockPageUse {
  id: string;
  slug: string;
  title: string;
  /** True when the live (published) copy of the page uses the block. */
  published: boolean;
}

export interface SharedBlockRecord {
  id: string;
  name: string;
  type: ComponentType;
  props: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  pages: SharedBlockPageUse[];
  /** True when `props` are changes saved as a draft that visitors do not see yet. */
  pending?: boolean;
}

export interface SharedUpdate {
  id: string;
  props: Record<string, unknown>;
  /** updatedAt of the shared block as the editor loaded it. */
  baseUpdatedAt: string;
}

/** Blog-wide changes travelling with a page save: private until published. */
export interface PendingFields {
  /** Shared blocks the user actually changed in this editing session. */
  sharedUpdates?: SharedUpdate[];
  /** The user's change to the blog design, and the design it was made on. */
  designUpdate?: { design: Design; base: Design };
  /** On publish: the unpublished changes the user was shown, to be made live too. */
  publishPending?: { design?: Design; shared?: Record<string, string> };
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

export interface CreatePageInput extends PendingFields {
  title: string;
  description?: string;
  category?: string;
  content: BlogComponent[];
  status?: PageStatus;
}

export interface UpdatePageInput extends PendingFields {
  title: string;
  description?: string;
  category?: string;
  content: BlogComponent[];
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
  /** Set when the comment belongs to a collection entry; postTitle is then the entry title. */
  entryId?: string | null;
  postTitle: string;
  author: string;
  email: string;
  content: string;
  status: CommentStatus;
  parentId: string | null;
  /** A reply written from the admin, which needs no moderation. */
  isAdmin: boolean;
  /** How many visitors found it helpful. */
  helpful: number;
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
  authorName: string | null;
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
  design: Design | null;
  /** Style changes saved as a draft in the builder; null when there are none. */
  designDraft?: Design | null;
}

export type UpdateSettingsInput = Partial<Omit<SettingsResponse, "designDraft">> & {
  /** With `design`: the design the editor was showing, so newer changes are not overwritten. */
  designBase?: Design;
};

// --- Collections / Entries / Categories ---

export type EntryStatus = "draft" | "published";

export type CollectionFieldType =
  | "text"
  | "textarea"
  | "richtext"
  | "recipe"
  | "number"
  | "image"
  | "boolean"
  | "select"
  | "date"
  | "list"
  | "category";

export interface CollectionFieldOption {
  label: string;
  value: string;
}

export interface CollectionField {
  key: string;
  label: string;
  type: CollectionFieldType;
  required?: boolean;
  help?: string;
  options?: CollectionFieldOption[];
  listItemFields?: CollectionField[];
}

export interface CollectionRecord {
  id: string;
  name: string;
  namePlural: string;
  slug: string;
  basePath: string;
  categoryBasePath: string;
  hasCategories: boolean;
  fields: CollectionField[];
  singleTemplatePageId: string | null;
  archiveTemplatePageId: string | null;
  entryCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCollectionInput {
  name: string;
  namePlural: string;
  basePath: string;
  categoryBasePath?: string;
  hasCategories?: boolean;
  fields: CollectionField[];
  singleTemplatePageId?: string | null;
  archiveTemplatePageId?: string | null;
}

export type UpdateCollectionInput = Partial<CreateCollectionInput>;

export interface EntryRecord {
  id: string;
  collectionId: string;
  slug: string;
  title: string;
  excerpt: string | null;
  status: EntryStatus;
  data: Record<string, unknown>;
  categoryIds: string[];
  publishedOn: string | null;
  createdOn: string;
  editedOn: string | null;
}

export interface ListEntriesParams {
  page?: number;
  limit?: number;
  status?: EntryStatus;
  categoryId?: string;
  q?: string;
  orderBy?: "title" | "createdOn" | "publishedOn";
  order?: "asc" | "desc";
}

export interface ListEntriesResponse {
  entries: EntryRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateEntryInput {
  title: string;
  excerpt?: string | null;
  status?: EntryStatus;
  data: Record<string, unknown>;
  categoryIds: string[];
}

export type UpdateEntryInput = Partial<CreateEntryInput>;

export interface CategoryRecord {
  id: string;
  collectionId: string | null;
  parentId?: string | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  createdAt: string;
}

export interface CreateCategoryInput {
  collectionId?: string | null;
  parentId?: string | null;
  name: string;
  description?: string | null;
  image?: string | null;
}

export type UpdateCategoryInput = Partial<CreateCategoryInput>;

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  date: string;
}

export interface ListContactMessagesResponse {
  messages: ContactMessageRecord[];
  total: number;
  unread: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SubscriberRecord {
  id: string;
  email: string;
  language: string | null;
  source: string | null;
  date: string;
}

export interface ListSubscribersResponse {
  subscribers: SubscriberRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** A page layout saved to start further pages from. */
export interface SavedTemplate {
  id: string;
  name: string;
  description: string | null;
  components: BlogComponent[];
  updatedAt: string;
}

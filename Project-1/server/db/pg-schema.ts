import {
  pgTable,
  text,
  integer,
  bigint,
  boolean,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const pgUsers = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  username: text("username").unique(),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  lastLoginAt: bigint("last_login_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const pgFolders = pgTable(
  "folders",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    parentId: text("parent_id"),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("📁"),
    color: text("color").notNull().default("gray"),
    position: integer("position").notNull().default(0),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("folders_user_parent_idx").on(table.userId, table.parentId),
    index("folders_user_pos_idx").on(table.userId, table.position),
  ]
);

export const pgBookmarks = pgTable(
  "bookmarks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    folderId: text("folder_id"),
    url: text("url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    iconUrl: text("icon_url"),
    imageUrl: text("image_url"),
    domain: text("domain").notNull(),
    isFavorite: boolean("is_favorite").notNull().default(false),
    isArchived: boolean("is_archived").notNull().default(false),
    status: text("status", { enum: ["alive", "dead", "pending"] }).notNull().default("alive"),
    visitCount: integer("visit_count").notNull().default(0),
    lastVisitedAt: bigint("last_visited_at", { mode: "number" }),
    lastClickedAt: bigint("last_clicked_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    searchText: text("search_text"),
    notes: text("notes"),
    cachedContent: text("cached_content"),
  },
  (table) => [
    index("bookmarks_user_created_idx").on(table.userId, table.createdAt),
    index("bookmarks_user_domain_idx").on(table.userId, table.domain),
    index("bookmarks_user_folder_idx").on(table.userId, table.folderId),
    index("bookmarks_user_canonical_idx").on(table.userId, table.canonicalUrl),
  ]
);

export const pgTags = pgTable(
  "tags",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    color: text("color").notNull().default("#3b82f6"),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
  },
  (table) => [
    uniqueIndex("tags_user_name_idx").on(table.userId, table.name),
  ]
);

export const pgBookmarkTags = pgTable(
  "bookmark_tags",
  {
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => pgBookmarks.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => pgTags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.bookmarkId, table.tagId] }),
    index("bookmark_tags_tag_idx").on(table.tagId),
  ]
);

export const pgDeletedFolders = pgTable("deleted_folders", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  deletedAt: bigint("deleted_at", { mode: "number" }).notNull(),
});

export const pgDeletedBookmarks = pgTable("deleted_bookmarks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  deletedAt: bigint("deleted_at", { mode: "number" }).notNull(),
});

export const pgRecycleBin = pgTable(
  "recycle_bin",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    itemType: text("item_type", { enum: ["folder", "bookmark"] }).notNull(),
    itemId: text("item_id").notNull(),
    title: text("title").notNull(),
    originalFolderId: text("original_folder_id"),
    originalFolderName: text("original_folder_name"),
    icon: text("icon"),
    color: text("color"),
    itemData: text("item_data").notNull(),
    deletedAt: bigint("deleted_at", { mode: "number" }).notNull(),
    retentionDays: integer("retention_days").notNull().default(30),
  },
  (table) => [
    index("recycle_bin_user_deleted_idx").on(table.userId, table.deletedAt),
  ]
);

export const pgFeedbacks = pgTable(
  "feedbacks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    userEmail: text("user_email"),
    userName: text("user_name"),
    userAvatar: text("user_avatar"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    category: text("category").notNull().default("feedback"),
    status: text("status").notNull().default("received"),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("feedbacks_user_idx").on(table.userId),
    index("feedbacks_created_idx").on(table.createdAt),
  ]
);

export const pgFeedbackReplies = pgTable(
  "feedback_replies",
  {
    id: text("id").primaryKey(),
    feedbackId: text("feedback_id")
      .notNull()
      .references(() => pgFeedbacks.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    userEmail: text("user_email"),
    userName: text("user_name"),
    userAvatar: text("user_avatar"),
    isAdmin: boolean("is_admin").notNull().default(false),
    message: text("message").notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
  },
  (table) => [index("feedback_replies_fid_idx").on(table.feedbackId)]
);

export const pgSmartCollections = pgTable(
  "smart_collections",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("Sparkles"),
    color: text("color").notNull().default("#3b82f6"),
    rulesJson: text("rules_json").notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
  },
  (table) => [index("smart_collections_user_idx").on(table.userId)]
);

export const pgShares = pgTable(
  "shares",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    folderId: text("folder_id").notNull(),
    shareToken: text("share_token").notNull().unique(),
    passwordHash: text("password_hash"),
    expiresAt: bigint("expires_at", { mode: "number" }),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    uniqueIndex("shares_token_idx").on(table.shareToken),
    index("shares_user_folder_idx").on(table.userId, table.folderId),
  ]
);

export const pgUserSettings = pgTable("user_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

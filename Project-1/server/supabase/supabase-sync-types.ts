export interface SqliteFolderRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  icon: string;
  color: string;
  position: number;
  created_at: number;
  updated_at: number;
}

export interface SqliteBookmarkRow {
  id: string;
  user_id: string;
  folder_id: string | null;
  url: string;
  canonical_url: string;
  title: string;
  description: string | null;
  icon_url: string | null;
  image_url: string | null;
  domain: string;
  is_favorite: number | boolean;
  is_archived: number | boolean;
  status: string;
  visit_count: number;
  last_visited_at: number | null;
  last_clicked_at: number | null;
  created_at: number;
  search_text: string | null;
}

export interface SqliteTagRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: number;
}

export interface SqliteBookmarkTagRow {
  bookmark_id: string;
  tag_id: string;
}

export interface FolderSyncPayload {
  id: string;
  userId?: string;
  user_id?: string;
  parentId?: string | null;
  parent_id?: string | null;
  name?: string;
  icon?: string | null;
  color?: string | null;
  position?: number;
  createdAt?: number;
  created_at?: number;
}

export interface BookmarkTagSyncPayload {
  id: string;
  name: string;
  color?: string;
  createdAt?: number;
  created_at?: number;
}

export interface BookmarkSyncPayload {
  id: string;
  userId?: string;
  user_id?: string;
  folderId?: string | null;
  folder_id?: string | null;
  url?: string;
  canonicalUrl?: string;
  canonical_url?: string;
  title?: string;
  description?: string | null;
  iconUrl?: string | null;
  icon_url?: string | null;
  imageUrl?: string | null;
  image_url?: string | null;
  domain?: string;
  isFavorite?: boolean;
  is_favorite?: boolean | number;
  isArchived?: boolean;
  is_archived?: boolean | number;
  status?: string;
  visitCount?: number;
  visit_count?: number;
  lastVisitedAt?: number | null;
  last_visited_at?: number | null;
  lastClickedAt?: number | null;
  last_clicked_at?: number | null;
  createdAt?: number;
  created_at?: number;
  searchText?: string | null;
  search_text?: string | null;
  tags?: BookmarkTagSyncPayload[];
}

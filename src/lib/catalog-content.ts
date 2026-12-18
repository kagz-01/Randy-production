import { z } from "zod";
import {
  isApprovedCatalogPublicMediaUrl,
  isCatalogMediaReference,
} from "./catalog-media-assets.ts";

export const CATALOG_SERVICE_KEYS = ["film", "brand", "stage", "sound", "decor"] as const;
export type CatalogServiceKey = (typeof CATALOG_SERVICE_KEYS)[number];

const secureMediaUrl = z
  .string()
  .trim()
  .max(2_048)
  .refine((value) => {
    if (!value) return true;
    if (isCatalogMediaReference(value)) return true;
    return isApprovedCatalogPublicMediaUrl(value);
  }, "Media links must use the approved public Supabase Storage bucket or a verified staged upload.");

export const catalogStoryContentSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    service: z.enum(CATALOG_SERVICE_KEYS),
    event: z.string().trim().min(2).max(160),
    logline: z.string().trim().min(2).max(600),
    storyTitle: z.string().trim().min(2).max(200),
    storyBody: z.array(z.string().trim().min(1).max(3_000)).min(1).max(8),
    tags: z.array(z.string().trim().min(1).max(48)).max(20),
    image: secureMediaUrl,
    stills: z.array(secureMediaUrl).max(250),
    videos: z
      .array(
        z
          .object({
            kind: z.enum(["film", "demonstration"]),
            title: z.string().trim().min(1).max(160),
            src: secureMediaUrl,
            poster: secureMediaUrl,
          })
          .strict(),
      )
      .max(40),
  })
  .strict();

export type CatalogStoryContent = z.infer<typeof catalogStoryContentSchema>;

export type CatalogStory = CatalogStoryContent & { id: string };

export type CatalogAdminStory = {
  id: string;
  slug: string;
  status: "draft" | "published" | "archived";
  sort_order: number;
  content: CatalogStoryContent;
  has_draft: boolean;
  updated_at: string;
  published_at: string | null;
};

export type CatalogStoryRevision = {
  id: number;
  story_id: string;
  content: CatalogStoryContent;
  action: "publish" | "archive" | "rollback" | "pre-rollback";
  created_at: string;
};

export function canManageCatalogStory(
  access: { isOwner: boolean; roles: readonly string[] },
  createdBy: string | null,
  userId: string,
): boolean {
  return access.isOwner || access.roles.includes("admin") || createdBy === userId;
}

export function canRollbackCatalogRevision(
  access: { isOwner: boolean; roles: readonly string[] },
  createdBy: string | null,
  revisionActorId: string | null,
  userId: string,
): boolean {
  return (
    access.isOwner ||
    access.roles.includes("admin") ||
    (createdBy === userId && revisionActorId === userId)
  );
}

export function requirePublishableStory(content: CatalogStoryContent): CatalogStoryContent {
  if (!content.image) throw new Error("Add a cover image before publishing this story.");
  if (
    [content.image, ...content.stills, ...content.videos.flatMap((video) => [video.src, video.poster])]
      .some(isCatalogMediaReference)
  ) {
    throw new Error("Publishable stories must use promoted media, not private staging assets.");
  }
  if (content.videos.some((video) => !video.src || !video.poster)) {
    throw new Error("Every video needs a source URL and poster image before publishing.");
  }
  return content;
}

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { WORK } from "@/data/portfolio";
import { getSql, type Sql } from "@/lib/db";
import {
  canManageCatalogStory,
  canRollbackCatalogRevision,
  catalogStoryContentSchema,
  requirePublishableStory,
  type CatalogAdminStory,
  type CatalogServiceKey,
  type CatalogStory,
  type CatalogStoryContent,
  type CatalogStoryRevision,
} from "@/lib/catalog-content";
import {
  CATALOG_MEDIA_STAGING_BUCKET,
  catalogMediaReferences,
  catalogMediaTypeDetails,
  resolveCatalogMediaReferences,
  validateCatalogMediaSize,
  type CatalogMediaType,
} from "@/lib/catalog-media-assets";
import { catalogMediaAssetIsReferenced } from "@/lib/catalog-media-references.server";
import { authMiddleware } from "@/lib/auth/middleware";
import { hasAdminPermission, type AdminAccess } from "@/lib/admin-access";
import { requireAdminPermission } from "@/lib/server/studio";

const storyIdSchema = z.string().trim().min(1).max(120);
const mediaAssetIdSchema = z.string().uuid();
const catalogMediaDeleteInputSchema = z.object({ assetId: mediaAssetIdSchema }).strict();
const storyDraftInputSchema = z
  .object({
    storyId: storyIdSchema.optional(),
    content: catalogStoryContentSchema,
  })
  .strict();
const reorderInputSchema = z
  .object({
    storyIds: z.array(storyIdSchema).min(1).max(200),
  })
  .strict()
  .refine(({ storyIds }) => new Set(storyIds).size === storyIds.length, {
    message: "A story can only appear once in the new order.",
  });
const publishInputSchema = z.object({ storyId: storyIdSchema }).strict();
const rollbackInputSchema = z
  .object({ storyId: storyIdSchema, revisionId: z.number().int().positive() })
  .strict();
const catalogMediaUploadInputSchema = z
  .object({
    originalName: z.string().trim().min(1).max(255),
    contentType: z.enum(["image/webp", "video/webm"]),
    byteSize: z
      .number()
      .int()
      .positive()
      .max(250 * 1024 * 1024),
  })
  .strict();
const catalogMediaPreviewInputSchema = z
  .object({ assetIds: z.array(mediaAssetIdSchema).max(300) })
  .strict()
  .refine(({ assetIds }) => new Set(assetIds).size === assetIds.length, {
    message: "A media asset can only appear once in a preview request.",
  });

type CatalogMediaDbRow = {
  id: string;
  created_by: string;
  original_name: string;
  content_type: CatalogMediaType;
  byte_size: number | string;
  staging_path: string;
  public_path: string | null;
  status: "uploading" | "staged" | "published" | "rejected" | "deleting";
  created_at?: string;
};

type CatalogMediaLibraryRow = {
  id: string;
  original_name: string;
  content_type: CatalogMediaType;
  byte_size: number | string;
  status: CatalogMediaDbRow["status"];
  created_at: string;
  reference_count: number;
};

type CatalogDbRow = {
  id: string;
  slug: string;
  status: CatalogAdminStory["status"];
  sort_order: number;
  content: unknown;
  has_draft: boolean;
  updated_at: string;
  published_at: string | null;
};

function parseContent(value: unknown): CatalogStoryContent {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  return catalogStoryContentSchema.parse(parsed);
}

function seedContent(story: (typeof WORK)[number]): CatalogStoryContent {
  const { id: _id, ...content } = story;
  return catalogStoryContentSchema.parse(content);
}

async function seedInitialCatalog(sql: Sql) {
  const seed = WORK.map((story, sort_order) => ({
    id: story.id,
    slug: story.id,
    sort_order,
    content: seedContent(story),
  }));
  await sql.query(
    `with claimed as (
       insert into catalog_seed_state (id) values (true)
       on conflict (id) do nothing
       returning id
     ), seeded as (
       insert into catalog_stories (
         id, slug, status, sort_order, published_content, published_at
       )
       select seed.id, seed.slug, 'published', seed.sort_order, seed.content, now()
       from jsonb_to_recordset($1::jsonb)
         as seed(id text, slug text, sort_order integer, content jsonb)
       cross join claimed
       on conflict (id) do nothing
       returning id
     )
     select count(*)::integer as seeded_count from seeded`,
    [JSON.stringify(seed)],
  );
}

async function ensureInitialCatalog(sql: Sql) {
  const rows = await sql<{ id: boolean }>`
    select id from catalog_seed_state where id = true
  `;
  if (!rows[0]) await seedInitialCatalog(sql);
}

function normalizePublicStory(id: string, value: unknown): CatalogStory {
  return { id, ...requirePublishableStory(parseContent(value)) };
}

function canManageAllCatalogMedia(access: AdminAccess) {
  return access.isOwner || access.roles.includes("admin");
}

export async function findCatalogMediaAssets(
  sql: Sql,
  assetIds: string[],
  userId: string,
  access: AdminAccess,
  lockForDraftSave = false,
): Promise<CatalogMediaDbRow[]> {
  if (!assetIds.length) return [];
  const rows = await sql.query<CatalogMediaDbRow>(
    `select id, created_by, original_name, content_type, byte_size,
        staging_path, public_path, status
      from catalog_media_assets
      where id = any($1::uuid[])${lockForDraftSave ? " for share" : ""}`,
    [assetIds],
  );
  if (rows.length !== assetIds.length) {
    throw new Error("One or more media uploads no longer exist. Upload them again.");
  }
  for (const row of rows) {
    if (row.status !== "staged" && row.status !== "published") {
      throw new Error(`"${row.original_name}" has not been verified for use yet.`);
    }
    if (!canManageAllCatalogMedia(access) && row.created_by !== userId) {
      throw new Error("You can only use media that you uploaded.");
    }
  }
  return rows;
}

async function markCatalogMediaForDeletion(
  sql: Sql,
  assetId: string,
  userId: string,
  access: AdminAccess,
): Promise<CatalogMediaDbRow> {
  return sql.transaction(async (transaction) => {
    const rows = await transaction<CatalogMediaDbRow>`
      select id, created_by, original_name, content_type, byte_size,
        staging_path, public_path, status
      from catalog_media_assets
      where id = ${assetId}
      for update
    `;
    const asset = rows[0];
    if (!asset) throw new Error("This media asset no longer exists.");
    if (!canManageAllCatalogMedia(access) && asset.created_by !== userId) {
      throw new Error("You can only remove media that you uploaded.");
    }
    if (await catalogMediaAssetIsReferenced(transaction, asset)) {
      throw new Error(
        "This media is referenced by website or event content. Remove those references before deleting it.",
      );
    }
    if (asset.status !== "deleting") {
      const marked = await transaction<{ id: string }>`
        update catalog_media_assets
        set status = 'deleting', updated_at = now()
        where id = ${assetId}
        returning id
      `;
      if (!marked[0]) throw new Error("The media asset changed before deletion could start.");
    }
    return asset;
  });
}

async function removeCatalogMediaAsset(
  sql: Sql,
  assetId: string,
  userId: string,
  access: AdminAccess,
): Promise<void> {
  const asset = await markCatalogMediaForDeletion(sql, assetId, userId, access);
  const storage = await import("@/lib/catalog-storage.server");

  await storage.deleteCatalogMediaObject(CATALOG_MEDIA_STAGING_BUCKET, asset.staging_path);
  if (asset.public_path) {
    const { CATALOG_MEDIA_BUCKET } = await import("@/data/catalog-media");
    await storage.deleteCatalogMediaObject(CATALOG_MEDIA_BUCKET, asset.public_path);
  }

  await sql.transaction(async (transaction) => {
    const rows = await transaction<CatalogMediaDbRow>`
      select id, created_by, original_name, content_type, byte_size,
        staging_path, public_path, status
      from catalog_media_assets
      where id = ${assetId}
      for update
    `;
    const current = rows[0];
    if (!current || current.status !== "deleting") {
      throw new Error("The media deletion state changed. Refresh and retry cleanup.");
    }
    if (await catalogMediaAssetIsReferenced(transaction, current)) {
      throw new Error(
        "Website or event content now references this media. The storage object was removed, but the asset record is retained for review.",
      );
    }
    await transaction`
      delete from catalog_media_assets where id = ${assetId} and status = 'deleting'
    `;
    await transaction`
      insert into admin_audit_log (actor_user_id, target_user_id, action, details)
      values (
        ${userId}, null, 'catalog.media.deleted',
        jsonb_build_object('asset_id', ${assetId}::text, 'original_name', ${asset.original_name}::text)
      )
    `;
  });
}

export async function promoteDraftMedia(
  sql: Sql,
  content: CatalogStoryContent,
  userId: string,
  access: AdminAccess,
): Promise<CatalogStoryContent> {
  const assetIds = catalogMediaReferences(content);
  if (!assetIds.length) return content;
  const publicUrls = await promoteStagedMediaAssets(sql, assetIds, userId, access);
  return resolveCatalogMediaReferences(content, (assetId) => {
    const url = publicUrls.get(assetId.toLowerCase());
    if (!url) throw new Error("A media asset could not be promoted.");
    return url;
  });
}

export async function promoteStagedMediaAssets(
  sql: Sql,
  assetIds: string[],
  userId: string,
  access: AdminAccess,
): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(assetIds.map((id) => id.toLowerCase()))];
  if (!uniqueIds.length) return new Map();
  const assets = await findCatalogMediaAssets(sql, uniqueIds, userId, access);
  const storage = await import("@/lib/catalog-storage.server");
  const publicUrls = new Map<string, string>();
  for (const asset of assets) {
    if (asset.status === "published" && asset.public_path) {
      publicUrls.set(asset.id.toLowerCase(), storage.publicCatalogMediaUrl(asset.public_path));
      continue;
    }
    const extension = catalogMediaTypeDetails(asset.content_type).extension;
    const destinationPath = `catalog/${asset.id}.${extension}`;
    await storage.promoteStagedCatalogMedia(
      asset.staging_path,
      destinationPath,
      asset.content_type,
      Number(asset.byte_size),
    );
    const promoted = await sql<{ id: string }>`
      update catalog_media_assets
      set status = 'published', public_path = ${destinationPath}, updated_at = now()
      where id = ${asset.id} and status = 'staged'
      returning id
    `;
    if (!promoted[0]) {
      const current = await sql<{ status: string; public_path: string | null }>`
        select status, public_path from catalog_media_assets where id = ${asset.id}
      `;
      if (current[0]?.status !== "published" || current[0].public_path !== destinationPath) {
        throw new Error(`"${asset.original_name}" could not be marked as published media.`);
      }
    }
    publicUrls.set(asset.id.toLowerCase(), storage.publicCatalogMediaUrl(destinationPath));
  }
  return publicUrls;
}

async function getAdminStories(sql: Sql): Promise<CatalogAdminStory[]> {
  const rows = await sql<CatalogDbRow>`
    select id, slug, status, sort_order,
      coalesce(draft_content, published_content) as content,
      draft_content is not null as has_draft,
      updated_at::text as updated_at,
      published_at::text as published_at
    from catalog_stories
    order by sort_order, lower(slug)
  `;
  return rows.map((row) => ({
    ...row,
    content: parseContent(row.content),
  }));
}

export const getPublishedCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  await ensureInitialCatalog(sql);
  const rows = await sql<{ id: string; published_content: unknown }>`
    select id, published_content
    from catalog_stories
    where status = 'published' and published_content is not null
    order by sort_order, lower(slug)
  `;
  return rows.map((row) => normalizePublicStory(row.id, row.published_content));
});

export const listAdminCatalog = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const access = await requireAdminPermission(context.userId, "content.read");
    const sql = await getSql();
    await ensureInitialCatalog(sql);
    if (hasAdminPermission(access, "content.write")) return getAdminStories(sql);
    const rows = await sql<CatalogDbRow>`
      select id, slug, status, sort_order,
        published_content as content,
        false as has_draft,
        updated_at::text as updated_at,
        published_at::text as published_at
      from catalog_stories
      where status = 'published' and published_content is not null
      order by sort_order, lower(slug)
    `;
    return rows.map((row) => ({ ...row, content: parseContent(row.content) }));
  });

export const listCatalogMediaAssets = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const access = await requireAdminPermission(context.userId, "media.manage");
    const sql = await getSql();
    const ownerFilter = canManageAllCatalogMedia(access) ? "" : "and asset.created_by = $1";
    const rows = await sql.query<CatalogMediaLibraryRow>(
      `select asset.id, asset.original_name, asset.content_type, asset.byte_size,
          asset.status, asset.created_at::text as created_at,
          (
            select count(*)::integer from catalog_stories story
            where position(lower('catalog-media://' || asset.id::text) in lower(coalesce(story.draft_content::text, ''))) > 0
              or position(lower('catalog-media://' || asset.id::text) in lower(coalesce(story.published_content::text, ''))) > 0
              or (
                asset.public_path is not null
                and (
                  position(lower(asset.public_path) in lower(coalesce(story.draft_content::text, ''))) > 0
                  or position(lower(asset.public_path) in lower(coalesce(story.published_content::text, ''))) > 0
                )
              )
          ) + (
            select count(*)::integer from catalog_story_revisions revision
            where position(lower('catalog-media://' || asset.id::text) in lower(revision.content::text)) > 0
              or (
                asset.public_path is not null
                and position(lower(asset.public_path) in lower(revision.content::text)) > 0
              )
          ) + (
            select count(*)::integer from studio_events event
            where position(lower('catalog-media://' || asset.id::text) in lower(jsonb_build_object(
              'cover_image_url', event.cover_image_url,
              'gallery_images', event.gallery_images,
              'videos', event.videos
            )::text)) > 0
              or (
                asset.public_path is not null
                and position(lower(asset.public_path) in lower(jsonb_build_object(
                  'cover_image_url', event.cover_image_url,
                  'gallery_images', event.gallery_images,
                  'videos', event.videos
                )::text)) > 0
              )
          ) as reference_count
        from catalog_media_assets asset
        ${ownerFilter}
        order by asset.created_at desc
        limit 200`,
      canManageAllCatalogMedia(access) ? [] : [context.userId],
    );
    return rows;
  });

export const deleteCatalogMediaAsset = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => catalogMediaDeleteInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "media.manage");
    const sql = await getSql();
    await removeCatalogMediaAsset(sql, data.assetId, context.userId, access);
    return { ok: true as const };
  });

export const createCatalogMediaUpload = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => catalogMediaUploadInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdminPermission(context.userId, "media.manage");
    const { extension } = catalogMediaTypeDetails(data.contentType);
    validateCatalogMediaSize(data.contentType, data.byteSize);
    const originalName = data.originalName
      .split(/[\\/]/)
      .at(-1)
      ?.split("")
      .filter((character) => {
        const code = character.charCodeAt(0);
        return code >= 32 && code !== 127;
      })
      .join("")
      .trim()
      .slice(0, 200);
    if (!originalName) throw new Error("Choose a valid file name.");

    const assetId = crypto.randomUUID();
    const stagingPath = `catalog-staging/${assetId}.${extension}`;
    const sql = await getSql();
    await sql`
      insert into catalog_media_assets (
        id, created_by, original_name, content_type, byte_size, staging_path
      )
      values (
        ${assetId}, ${context.userId}, ${originalName}, ${data.contentType},
        ${data.byteSize}, ${stagingPath}
      )
    `;
    try {
      const storage = await import("@/lib/catalog-storage.server");
      const signedUrl = await storage.createCatalogMediaUploadUrl(stagingPath, data.byteSize);
      return { assetId, signedUrl, contentType: data.contentType };
    } catch (cause) {
      await sql`
        update catalog_media_assets
        set status = 'rejected', updated_at = now()
        where id = ${assetId} and status = 'uploading'
      `;
      throw cause;
    }
  });

export const completeCatalogMediaUpload = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => mediaAssetIdSchema.parse(input))
  .handler(async ({ context, data: assetId }) => {
    await requireAdminPermission(context.userId, "media.manage");
    const sql = await getSql();
    const rows = await sql<CatalogMediaDbRow>`
      select id, created_by, original_name, content_type, byte_size,
        staging_path, public_path, status
      from catalog_media_assets where id = ${assetId}
    `;
    const asset = rows[0];
    if (!asset || asset.created_by !== context.userId) {
      throw new Error("This upload does not belong to your account.");
    }
    if (asset.status === "staged" || asset.status === "published") return { ok: true as const };
    if (asset.status !== "uploading") {
      throw new Error("This upload is no longer available. Start a new upload.");
    }

    const storage = await import("@/lib/catalog-storage.server");
    try {
      validateCatalogMediaSize(asset.content_type, Number(asset.byte_size));
      await storage.verifyStagedCatalogMedia(
        asset.staging_path,
        asset.content_type,
        Number(asset.byte_size),
      );
    } catch (verificationError) {
      await sql`
        update catalog_media_assets
        set status = 'rejected', updated_at = now()
        where id = ${asset.id} and status = 'uploading'
      `;
      try {
        await storage.deleteCatalogMediaObject(CATALOG_MEDIA_STAGING_BUCKET, asset.staging_path);
      } catch (cleanupError) {
        throw new AggregateError(
          [verificationError, cleanupError],
          "The uploaded file failed verification and its private staging object could not be removed.",
        );
      }
      throw verificationError;
    }

    const staged = await sql<{ id: string }>`
      update catalog_media_assets
      set status = 'staged', updated_at = now()
      where id = ${asset.id} and status = 'uploading'
      returning id
    `;
    if (!staged[0]) {
      const current = await sql<{ status: string }>`
        select status from catalog_media_assets where id = ${asset.id}
      `;
      if (current[0]?.status !== "staged") {
        throw new Error("The verified upload changed before it could be saved.");
      }
    }
    await sql`
      insert into admin_audit_log (actor_user_id, target_user_id, action, details)
      values (
        ${context.userId}, null, 'catalog.media.staged',
        jsonb_build_object('asset_id', ${asset.id}::text, 'content_type', ${asset.content_type}::text)
      )
    `;
    return { ok: true as const };
  });

export const getCatalogMediaPreviewUrls = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => catalogMediaPreviewInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "media.manage");
    if (!data.assetIds.length) return {} as Record<string, string>;
    const sql = await getSql();
    const assets = await findCatalogMediaAssets(sql, data.assetIds, context.userId, access);
    const storage = await import("@/lib/catalog-storage.server");
    const previews = await Promise.all(
      assets.map(async (asset) => {
        const url =
          asset.status === "published" && asset.public_path
            ? storage.publicCatalogMediaUrl(asset.public_path)
            : await storage.createCatalogMediaPreviewUrl(asset.staging_path);
        return [asset.id.toLowerCase(), url] as const;
      }),
    );
    return Object.fromEntries(previews);
  });

export const listCatalogRevisions = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => publishInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdminPermission(context.userId, "content.read");
    const sql = await getSql();
    const rows = await sql<CatalogStoryRevision>`
      select id, story_id, content, action, created_at::text as created_at
      from catalog_story_revisions
      where story_id = ${data.storyId}
      order by created_at desc, id desc
      limit 30
    `;
    return rows.map((row) => ({ ...row, content: parseContent(row.content) }));
  });

export const saveCatalogDraft = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => storyDraftInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.write");
    const sql = await getSql();
    await ensureInitialCatalog(sql);
    const content = catalogStoryContentSchema.parse(data.content);
    const storyId = data.storyId ?? `${slugify(content.title)}-${crypto.randomUUID().slice(0, 6)}`;
    return sql.transaction(async (transaction) => {
      await findCatalogMediaAssets(
        transaction,
        catalogMediaReferences(content),
        context.userId,
        access,
        true,
      );
      if (data.storyId) {
        const ownerRows = await transaction<{ created_by: string | null }>`
          select created_by from catalog_stories where id = ${storyId}
        `;
        if (!canManageCatalogStory(access, ownerRows[0]?.created_by ?? null, context.userId)) {
          throw new Error("Content Editors can only change stories they created.");
        }
        const saved = await transaction<{ id: string }>`
          with updated as (
            update catalog_stories
            set draft_content = ${JSON.stringify(content)}::jsonb,
                updated_by = ${context.userId},
                updated_at = now()
            where id = ${storyId} and status <> 'archived'
            returning id
          ), logged as (
            insert into admin_audit_log (actor_user_id, target_user_id, action, details)
            select ${context.userId}, null, 'catalog.draft.saved',
              jsonb_build_object('story_id', updated.id)
            from updated
            returning id
          )
          select id from updated
        `;
        if (!saved[0]) throw new Error("This story is archived or no longer exists.");
        return { id: storyId };
      }

      const inserted = await transaction<{ id: string }>`
        with created as (
          insert into catalog_stories (
            id, slug, status, sort_order, draft_content, created_by, updated_by
          )
          values (
            ${storyId}, ${storyId}, 'draft',
            (select coalesce(max(sort_order), -1) + 1 from catalog_stories),
            ${JSON.stringify(content)}::jsonb, ${context.userId}, ${context.userId}
          )
          returning id
        ), logged as (
          insert into admin_audit_log (actor_user_id, target_user_id, action, details)
          select ${context.userId}, null, 'catalog.draft.created',
            jsonb_build_object('story_id', created.id)
          from created
          returning id
        )
        select id from created
      `;
      if (!inserted[0]) throw new Error("The new catalog story could not be saved.");
      return { id: inserted[0].id };
    });
  });

export const publishCatalogStory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => publishInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.publish");
    const sql = await getSql();
    const rows = await sql<{
      draft_content: unknown;
      created_by: string | null;
      updated_by: string | null;
    }>`
      select draft_content, created_by, updated_by from catalog_stories
      where id = ${data.storyId} and status <> 'archived'
    `;
    if (!rows[0]?.draft_content) throw new Error("Save a draft before publishing.");
    if (
      !canManageCatalogStory(access, rows[0].created_by, context.userId) ||
      (!access.isOwner && !access.roles.includes("admin") && rows[0].updated_by !== context.userId)
    ) {
      throw new Error("Content Editors can only publish their own saved drafts.");
    }
    const draftContent = parseContent(rows[0].draft_content);
    const content = requirePublishableStory(
      await promoteDraftMedia(sql, draftContent, context.userId, access),
    );
    const result = await sql<{ id: string }>`
      with current_story as (
        select id, published_content, draft_content
        from catalog_stories
        where id = ${data.storyId} and status <> 'archived'
        for update
      ), revision as (
        insert into catalog_story_revisions (story_id, content, action, actor_user_id)
        select id, published_content, 'publish', ${context.userId}
        from current_story
        where published_content is not null
        returning id
      ), published as (
        update catalog_stories story
        set status = 'published',
            published_content = ${JSON.stringify(content)}::jsonb,
            draft_content = null,
            published_at = now(),
            updated_by = ${context.userId},
            updated_at = now()
        from current_story
        where story.id = current_story.id
          and current_story.draft_content = ${JSON.stringify(draftContent)}::jsonb
          and (
            ${access.isOwner || access.roles.includes("admin")}
            or (
              story.created_by = ${context.userId}
              and story.updated_by = ${context.userId}
            )
          )
        returning story.id
      ), logged as (
        insert into admin_audit_log (actor_user_id, target_user_id, action, details)
        select ${context.userId}, null, 'catalog.story.published',
          jsonb_build_object('story_id', published.id)
        from published
        returning id
      )
      select id from published
    `;
    if (!result[0]) throw new Error("The draft changed while publishing. Refresh and try again.");
    return { ok: true as const };
  });

export const archiveCatalogStory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => publishInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.write");
    const sql = await getSql();
    const result = await sql<{ id: string }>`
      with current_story as (
        select id, published_content, created_by
        from catalog_stories
        where id = ${data.storyId} and status <> 'archived'
          and (
            ${access.isOwner || access.roles.includes("admin")}
            or created_by = ${context.userId}
          )
        for update
      ), revision as (
        insert into catalog_story_revisions (story_id, content, action, actor_user_id)
        select id, published_content, 'archive', ${context.userId}
        from current_story
        where published_content is not null
        returning id
      ), archived as (
        update catalog_stories story
        set status = 'archived', updated_by = ${context.userId}, updated_at = now()
        from current_story
        where story.id = current_story.id
        returning story.id
      ), logged as (
        insert into admin_audit_log (actor_user_id, target_user_id, action, details)
        select ${context.userId}, null, 'catalog.story.archived',
          jsonb_build_object('story_id', archived.id)
        from archived
        returning id
      )
      select id from archived
    `;
    if (!result[0]) throw new Error("This story is already archived or no longer exists.");
    return { ok: true as const };
  });

export const restoreCatalogStory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => publishInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.write");
    const sql = await getSql();
    const result = await sql<{ id: string }>`
      with restored as (
        update catalog_stories
        set status = case when published_content is null then 'draft' else 'published' end,
            updated_by = ${context.userId},
            updated_at = now()
        where id = ${data.storyId} and status = 'archived'
          and (
            ${access.isOwner || access.roles.includes("admin")}
            or created_by = ${context.userId}
          )
        returning id, status
      ), logged as (
        insert into admin_audit_log (actor_user_id, target_user_id, action, details)
        select ${context.userId}, null, 'catalog.story.restored',
          jsonb_build_object('story_id', restored.id, 'status', restored.status)
        from restored
        returning id
      )
      select id from restored
    `;
    if (!result[0]) throw new Error("This story is not archived or no longer exists.");
    return { ok: true as const };
  });

export const reorderCatalogStories = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => reorderInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdminPermission(context.userId, "content.write");
    const sql = await getSql();
    const ordered = data.storyIds.map((id, sort_order) => ({ id, sort_order }));
    const updated = await sql<{ updated_count: number }>`
      with requested as (
        select id, sort_order
        from jsonb_to_recordset(${JSON.stringify(ordered)}::jsonb)
          as item(id text, sort_order integer)
      ), changed as (
        update catalog_stories story
        set sort_order = requested.sort_order,
            updated_by = ${context.userId},
            updated_at = now()
        from requested
        where story.id = requested.id
        returning story.id
      ), logged as (
        insert into admin_audit_log (actor_user_id, target_user_id, action, details)
        select ${context.userId}, null, 'catalog.order.updated',
          jsonb_build_object('story_ids', ${JSON.stringify(data.storyIds)}::jsonb)
        from changed
        returning id
      )
      select count(*)::integer as updated_count from changed
    `;
    if (updated[0]?.updated_count !== data.storyIds.length) {
      throw new Error("The story order was not saved because the list changed. Refresh and retry.");
    }
    return { ok: true as const };
  });

export const rollbackCatalogStory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => rollbackInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.publish");
    const sql = await getSql();
    const revisions = await sql<{
      content: unknown;
      actor_user_id: string | null;
      created_by: string | null;
    }>`
      select revision.content, revision.actor_user_id, story.created_by
      from catalog_story_revisions revision
      join catalog_stories story on story.id = revision.story_id
      where revision.id = ${data.revisionId} and revision.story_id = ${data.storyId}
    `;
    if (!revisions[0]) throw new Error("That revision is no longer available.");
    if (
      !canRollbackCatalogRevision(
        access,
        revisions[0].created_by,
        revisions[0].actor_user_id,
        context.userId,
      )
    ) {
      throw new Error("Content Editors can only roll back their own published content.");
    }
    const content = requirePublishableStory(parseContent(revisions[0].content));
    const result = await sql<{ id: string }>`
      with target as (
        select story_id, content
        from catalog_story_revisions
        where id = ${data.revisionId} and story_id = ${data.storyId}
      ), current_story as (
        select id, published_content
        from catalog_stories
        where id = ${data.storyId}
        for update
      ), prior_revision as (
        insert into catalog_story_revisions (story_id, content, action, actor_user_id)
        select current_story.id, current_story.published_content, 'pre-rollback', ${context.userId}
        from current_story
        where current_story.published_content is not null
        returning id
      ), restored as (
        update catalog_stories story
        set status = 'published',
            published_content = ${JSON.stringify(content)}::jsonb,
            draft_content = null,
            published_at = now(),
            updated_by = ${context.userId},
            updated_at = now()
        from current_story, target
        where story.id = current_story.id
          and target.story_id = current_story.id
          and target.content = ${JSON.stringify(content)}::jsonb
        returning story.id
      ), logged as (
        insert into admin_audit_log (actor_user_id, target_user_id, action, details)
        select ${context.userId}, null, 'catalog.story.rolled_back',
          jsonb_build_object('story_id', restored.id, 'revision_id', ${data.revisionId}::bigint)
        from restored
        returning id
      )
      select id from restored
    `;
    if (!result[0]) throw new Error("The catalog changed during rollback. Refresh and try again.");
    return { ok: true as const };
  });

function slugify(value: string) {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
  return slug || `catalog-story-${crypto.randomUUID().slice(0, 8)}`;
}

export type { CatalogServiceKey };

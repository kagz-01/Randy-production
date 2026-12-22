import type { Sql } from "./sql-adapter.ts";

export async function catalogMediaAssetIsReferenced(
  sql: Sql,
  asset: { id: string; public_path: string | null },
): Promise<boolean> {
  const reference = `catalog-media://${asset.id}`;
  const rows = await sql<{ is_referenced: boolean }>`
    select
      exists (
        select 1 from catalog_stories story
        where position(lower(${reference}) in lower(coalesce(story.draft_content::text, ''))) > 0
          or position(lower(${reference}) in lower(coalesce(story.published_content::text, ''))) > 0
          or (
            ${asset.public_path}::text is not null
            and (
              position(lower(${asset.public_path}) in lower(coalesce(story.draft_content::text, ''))) > 0
              or position(lower(${asset.public_path}) in lower(coalesce(story.published_content::text, ''))) > 0
            )
          )
      )
      or exists (
        select 1 from catalog_story_revisions revision
        where position(lower(${reference}) in lower(revision.content::text)) > 0
          or (
            ${asset.public_path}::text is not null
            and position(lower(${asset.public_path}) in lower(revision.content::text)) > 0
          )
      )
      or exists (
        select 1 from studio_events event
        where position(lower(${reference}) in lower(jsonb_build_object(
          'cover_image_url', event.cover_image_url,
          'gallery_images', event.gallery_images,
          'videos', event.videos
        )::text)) > 0
          or (
            ${asset.public_path}::text is not null
            and position(lower(${asset.public_path}) in lower(jsonb_build_object(
              'cover_image_url', event.cover_image_url,
              'gallery_images', event.gallery_images,
              'videos', event.videos
            )::text)) > 0
          )
      ) as is_referenced
  `;
  return rows[0]?.is_referenced ?? false;
}

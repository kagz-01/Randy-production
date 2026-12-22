import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { requireAdminPermission } from "@/lib/server/studio";
import { findCatalogMediaAssets, promoteDraftMedia } from "@/lib/server/catalog";
import { catalogMediaReferences, isApprovedCatalogPublicMediaUrl } from "@/lib/catalog-media-assets";
import {
  homepageContentSchema,
  type AdminHomepageContent,
  type HomepageContent,
  type HomepageRevision,
} from "@/lib/homepage-content";

const homepageDraftSchema = z.object({ content: homepageContentSchema }).strict();

function parseContent(value: unknown): HomepageContent {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  return homepageContentSchema.parse(parsed);
}

async function requireMediaAllowed(
  content: HomepageContent,
  userId: string,
  access: Awaited<ReturnType<typeof requireAdminPermission>>,
) {
  const mediaContent = {
    title: "",
    service: "film" as const,
    event: "",
    logline: "",
    storyTitle: "",
    storyBody: [],
    tags: [],
    image: content.heroPoster,
    stills: content.socialImage ? [content.socialImage] : [],
    videos: [
      { kind: "film" as const, title: "Hero", src: content.heroWebm, poster: content.heroPoster },
      { kind: "film" as const, title: "Hero fallback", src: content.heroMp4, poster: "" },
    ],
  };
  const sql = await getSql();
  await findCatalogMediaAssets(
    sql,
    catalogMediaReferences(mediaContent),
    userId,
    access,
  );
  for (const url of [content.heroWebm, content.heroMp4, content.heroPoster, content.socialImage]) {
    if (!url) continue;
    if (!isApprovedCatalogPublicMediaUrl(url) && !url.startsWith("catalog-media://")) {
      throw new Error("Homepage media must use an approved public Supabase URL or a verified private upload.");
    }
  }
  return mediaContent;
}

export const getPublishedHomepage = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  const rows = await sql<{ published_content: unknown }>`
    select published_content from homepage_content
    where id = true and published_content is not null
  `;
  return rows[0] ? parseContent(rows[0].published_content) : null;
});

export const getAdminHomepage = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AdminHomepageContent | null> => {
    await requireAdminPermission(context.userId, "content.read");
    const sql = await getSql();
    const rows = await sql<{
      draft_content: unknown;
      published_content: unknown;
      updated_at: string;
      published_at: string | null;
    }>`
      select draft_content, published_content, updated_at::text as updated_at,
        published_at::text as published_at
      from homepage_content where id = true
    `;
    if (!rows[0]) return null;
    const row = rows[0];
    const content = parseContent(row.draft_content ?? row.published_content);
    return {
      content,
      status: row.draft_content ? "draft" : "published",
      has_draft: row.draft_content !== null,
      updated_at: row.updated_at,
      published_at: row.published_at,
    };
  });

export const getHomepageRevisions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<HomepageRevision[]> => {
    await requireAdminPermission(context.userId, "content.read");
    const sql = await getSql();
    const rows = await sql<{ id: number; content: unknown; created_at: string }>`
      select id, content, created_at::text as created_at
      from homepage_content_revisions
      order by created_at desc, id desc
      limit 20
    `;
    return rows.map((row) => ({
      id: row.id,
      content: parseContent(row.content),
      created_at: row.created_at,
    }));
  });

export const saveHomepageDraft = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => homepageDraftSchema.parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.write");
    const content = homepageContentSchema.parse(data.content);
    await requireMediaAllowed(content, context.userId, access);
    const sql = await getSql();
    await sql`
      insert into homepage_content (id, draft_content, updated_by)
      values (true, ${JSON.stringify(content)}::jsonb, ${context.userId})
      on conflict (id) do update set
        draft_content = excluded.draft_content,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    await sql`
      insert into admin_audit_log (actor_user_id, target_user_id, action, details)
      values (
        ${context.userId}, null, 'homepage.draft.saved',
        jsonb_build_object('section', 'homepage')
      )
    `;
    return { ok: true as const };
  });

export const restoreHomepageRevision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => z.object({ revisionId: z.number().int().positive() }).strict().parse(input))
  .handler(async ({ context, data }) => {
    const access = await requireAdminPermission(context.userId, "content.write");
    const sql = await getSql();
    const rows = await sql<{ content: unknown }>`
      select content from homepage_content_revisions where id = ${data.revisionId}
    `;
    if (!rows[0]) throw new Error("That homepage version could not be found.");
    const content = parseContent(rows[0].content);
    await requireMediaAllowed(content, context.userId, access);
    await sql`
      insert into homepage_content (id, draft_content, updated_by)
      values (true, ${JSON.stringify(content)}::jsonb, ${context.userId})
      on conflict (id) do update set
        draft_content = excluded.draft_content,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    await sql`
      insert into admin_audit_log (actor_user_id, target_user_id, action, details)
      values (
        ${context.userId}, null, 'homepage.revision.restored',
        jsonb_build_object('revision_id', ${data.revisionId})
      )
    `;
    return { ok: true as const, content };
  });

export const publishHomepage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const access = await requireAdminPermission(context.userId, "content.publish");
    const sql = await getSql();
    const rows = await sql<{ draft_content: unknown }>`
      select draft_content from homepage_content where id = true
    `;
    if (!rows[0]?.draft_content) throw new Error("Save a homepage draft before publishing.");
    const draft = parseContent(rows[0].draft_content);
    const featuredRows = await sql<{ id: string }>`
      select id
      from catalog_stories
      where status = 'published'
        and id in (
          select jsonb_array_elements_text(${JSON.stringify(draft.featuredStoryIds)}::jsonb)
        )
    `;
    if (featuredRows.length !== draft.featuredStoryIds.length) {
      throw new Error("Every featured homepage story must still be published in the catalog.");
    }
    const mediaContent = await requireMediaAllowed(draft, context.userId, access);
    const promoted = await promoteDraftMedia(sql, mediaContent, context.userId, access);
    const promotedHomepage: HomepageContent = {
      ...draft,
      heroPoster: promoted.image,
      heroWebm: promoted.videos[0]?.src ?? draft.heroWebm,
      heroMp4: promoted.videos[1]?.src ?? draft.heroMp4,
      socialImage: promoted.stills[0] ?? draft.socialImage,
    };
    const result = await sql<{ id: boolean }>`
      with current_content as (
        select id, published_content, draft_content
        from homepage_content where id = true
        for update
      ), revision as (
        insert into homepage_content_revisions (content, action, actor_user_id)
        select published_content, 'publish', ${context.userId}
        from current_content where published_content is not null
        returning id
      ), published as (
        update homepage_content
        set published_content = ${JSON.stringify(promotedHomepage)}::jsonb,
            draft_content = null,
            published_at = now(),
            updated_by = ${context.userId},
            updated_at = now()
        where id = true
        returning id
      )
      select id from published
    `;
    if (!result[0]) throw new Error("The homepage draft could not be published.");
    await sql`
      insert into admin_audit_log (actor_user_id, target_user_id, action, details)
      values (
        ${context.userId}, null, 'homepage.published',
        jsonb_build_object('section', 'homepage')
      )
    `;
    return { ok: true as const, content: promotedHomepage };
  });

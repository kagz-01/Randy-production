import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Eye, Plus, RotateCcw, Save, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CATALOG_SERVICE_KEYS, type CatalogAdminStory, type CatalogStoryContent, type CatalogStoryRevision } from "@/lib/catalog-content";
import {
  archiveCatalogStory,
  listAdminCatalog,
  listCatalogRevisions,
  publishCatalogStory,
  reorderCatalogStories,
  restoreCatalogStory,
  rollbackCatalogStory,
  saveCatalogDraft,
} from "@/lib/server/catalog";
import { getMyAdminAccess } from "@/lib/server/studio";
import { hasAdminPermission } from "@/lib/admin-access";

const EMPTY_CONTENT: CatalogStoryContent = {
  title: "",
  service: "film",
  event: "",
  logline: "",
  storyTitle: "",
  storyBody: [""],
  tags: [],
  image: "",
  stills: [],
  videos: [],
};

const serviceLabels: Record<(typeof CATALOG_SERVICE_KEYS)[number], string> = {
  film: "Editorial film",
  brand: "Brand stories",
  stage: "Event staging",
  sound: "Live sound",
  decor: "Styled spaces",
};

function revisionLabel(revision: CatalogStoryRevision) {
  return `${revision.action.replaceAll("-", " ")} · ${new Date(revision.created_at).toLocaleString()}`;
}

export function CatalogCms() {
  const [stories, setStories] = useState<CatalogAdminStory[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [content, setContent] = useState<CatalogStoryContent>(EMPTY_CONTENT);
  const [revisions, setRevisions] = useState<CatalogStoryRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [canPublish, setCanPublish] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);

  const selectedStory = useMemo(
    () => stories.find((story) => story.id === selectedId) ?? null,
    [selectedId, stories],
  );
  const load = useCallback(async (targetId: string | null = null) => {
    setLoading(true);
    setError(null);
    try {
      const access = await getMyAdminAccess();
      if (!hasAdminPermission(access, "content.read")) {
        setAuthorized(false);
        setCanWrite(false);
        setCanPublish(false);
        setIsAdminUser(false);
        setError("You do not have permission to manage catalog content.");
        return;
      }
      setAuthorized(true);
      setCanWrite(hasAdminPermission(access, "content.write"));
      setCanPublish(hasAdminPermission(access, "content.publish"));
      setIsAdminUser(access.isOwner || access.roles.includes("admin"));
      const rows = await listAdminCatalog();
      setStories(rows);
      const nextStory = rows.find((story) => story.id === targetId) ?? rows[0] ?? null;
      setSelectedId(nextStory?.id ?? null);
      if (nextStory) {
        setContent(nextStory.content);
        setRevisions(await listCatalogRevisions({ data: { storyId: nextStory.id } }));
      } else {
        setContent(EMPTY_CONTENT);
        setRevisions([]);
      }
    } catch (cause) {
      console.error("[catalog-cms] Could not load catalog data", cause);
      setError(cause instanceof Error ? cause.message : "The catalog could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(null);
  }, [load]);

  function updateContent<K extends keyof CatalogStoryContent>(
    key: K,
    value: CatalogStoryContent[K],
  ) {
    setContent((current) => ({ ...current, [key]: value }));
  }

  function selectStory(story: CatalogAdminStory) {
    setSelectedId(story.id);
    setContent(story.content);
    setPreview(false);
    void listCatalogRevisions({ data: { storyId: story.id } })
      .then(setRevisions)
      .catch((cause) => {
        console.error("[catalog-cms] Could not load story revisions", cause);
        toast.error("Revision history could not be loaded.");
      });
  }

  function startNewStory() {
    setSelectedId(null);
    setContent(EMPTY_CONTENT);
    setRevisions([]);
    setPreview(false);
  }

  async function saveDraft() {
    setSaving(true);
    try {
      const result = await saveCatalogDraft({
        data: { storyId: selectedId ?? undefined, content },
      });
      await load(result.id);
      toast.success("Draft saved.");
    } catch (cause) {
      console.error("[catalog-cms] Could not save draft", cause);
      toast.error(cause instanceof Error ? cause.message : "The draft could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function publishDraft() {
    if (!selectedId) {
      toast.error("Save the story as a draft before publishing.");
      return;
    }
    setSaving(true);
    try {
      const saved = await saveCatalogDraft({ data: { storyId: selectedId, content } });
      await publishCatalogStory({ data: { storyId: saved.id } });
      await load(saved.id);
      toast.success("Catalog story published.");
    } catch (cause) {
      console.error("[catalog-cms] Could not publish story", cause);
      toast.error(cause instanceof Error ? cause.message : "The story could not be published.");
    } finally {
      setSaving(false);
    }
  }

  async function archiveStory() {
    if (!selectedId) return;
    setSaving(true);
    try {
      await archiveCatalogStory({ data: { storyId: selectedId } });
      await load(selectedId);
      toast.success("Story archived and removed from the public catalog.");
    } catch (cause) {
      console.error("[catalog-cms] Could not archive story", cause);
      toast.error(cause instanceof Error ? cause.message : "The story could not be archived.");
    } finally {
      setSaving(false);
    }
  }

  async function restoreStory() {
    if (!selectedId) return;
    setSaving(true);
    try {
      await restoreCatalogStory({ data: { storyId: selectedId } });
      await load(selectedId);
      toast.success("Story restored.");
    } catch (cause) {
      console.error("[catalog-cms] Could not restore story", cause);
      toast.error(cause instanceof Error ? cause.message : "The story could not be restored.");
    } finally {
      setSaving(false);
    }
  }

  async function rollback(revision: CatalogStoryRevision) {
    if (!selectedId) return;
    setSaving(true);
    try {
      await rollbackCatalogStory({
        data: { storyId: selectedId, revisionId: revision.id },
      });
      await load(selectedId);
      toast.success("The selected revision is now published.");
    } catch (cause) {
      console.error("[catalog-cms] Could not roll back story", cause);
      toast.error(cause instanceof Error ? cause.message : "The story could not be rolled back.");
    } finally {
      setSaving(false);
    }
  }

  async function moveStory(storyId: string, offset: -1 | 1) {
    const index = stories.findIndex((story) => story.id === storyId);
    const nextIndex = index + offset;
    if (index < 0 || nextIndex < 0 || nextIndex >= stories.length) return;
    const reordered = [...stories];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    try {
      await reorderCatalogStories({ data: { storyIds: reordered.map((story) => story.id) } });
      setSelectedId(storyId);
      await load(storyId);
      toast.success("Catalog order updated.");
    } catch (cause) {
      console.error("[catalog-cms] Could not reorder catalog", cause);
      toast.error(cause instanceof Error ? cause.message : "The catalog order could not be updated.");
    }
  }

  function updateVideo(index: number, patch: Partial<CatalogStoryContent["videos"][number]>) {
    setContent((current) => ({
      ...current,
      videos: current.videos.map((video, videoIndex) =>
        videoIndex === index ? { ...video, ...patch } : video,
      ),
    }));
  }

  return (
    <div className="text-paper">
      <main className="shell pb-16">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-paper/10 pb-5">
          <div>
            <p className="eyebrow text-blue-2">Content management</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Catalog &amp; media</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
              Edit story details, preview drafts, publish changes, and restore earlier published
              versions. Public pages show published stories only.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdminUser ? (
              <Link to="/admin">
                <Button type="button" variant="line" className="min-h-11">
                  Admin dashboard
                </Button>
              </Link>
            ) : (
              <Link to="/work">
                <Button type="button" variant="line" className="min-h-11">
                  Public catalog
                </Button>
              </Link>
            )}
            {canWrite ? (
              <Button type="button" variant="primary" className="min-h-11" onClick={startNewStory}>
                <Plus className="size-4" aria-hidden="true" />
                New story
              </Button>
            ) : null}
          </div>
        </div>

        {error ? (
          <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">
            {error}
          </p>
        ) : null}
        {loading ? <p role="status" className="py-8 text-sm text-mist">Loading catalog…</p> : null}

        {authorized ? (
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(15rem,0.7fr)_minmax(0,1.3fr)]">
            <aside className="min-w-0 rounded-xl border border-paper/10 bg-ink/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl">Stories</h2>
                <Button type="button" variant="line" size="sm" onClick={() => void load(selectedId)}>
                  Refresh
                </Button>
              </div>
              <ul className="mt-3 divide-y divide-paper/10">
                {stories.map((story, index) => (
                  <li key={story.id} className="py-2 first:pt-0">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => selectStory(story)}
                        aria-current={selectedId === story.id ? "page" : undefined}
                        className={`min-h-11 min-w-0 flex-1 rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-blue-2 ${
                          selectedId === story.id ? "bg-blue/10 text-paper" : "text-mist hover:bg-paper/5 hover:text-paper"
                        }`}
                      >
                        <span className="block truncate text-sm font-medium">{story.content.title}</span>
                        <span className="mt-1 block text-xs capitalize text-mist">
                          {story.status}{story.has_draft && story.status === "published" ? " · draft changes" : ""}
                        </span>
                      </button>
                      <div className="flex shrink-0">
                        <button
                          type="button"
                          aria-label={`Move ${story.content.title} up`}
                          disabled={!canWrite || index === 0 || saving}
                          onClick={() => void moveStory(story.id, -1)}
                          className="flex size-10 items-center justify-center rounded-md text-mist hover:bg-paper/5 hover:text-paper disabled:opacity-40"
                        >
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${story.content.title} down`}
                          disabled={!canWrite || index === stories.length - 1 || saving}
                          onClick={() => void moveStory(story.id, 1)}
                          className="flex size-10 items-center justify-center rounded-md text-mist hover:bg-paper/5 hover:text-paper disabled:opacity-40"
                        >
                          <ArrowDown className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </aside>

            <section className="min-w-0 rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow text-blue-2">{selectedStory?.status ?? "New draft"}</p>
                  <h2 className="mt-1 font-serif text-2xl">
                    {selectedStory ? selectedStory.content.title : "Create a catalog story"}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="line"
                    className="min-h-11"
                    onClick={() => setPreview((current) => !current)}
                  >
                    <Eye className="size-4" aria-hidden="true" />
                    {preview ? "Edit draft" : "Preview"}
                  </Button>
                  {canWrite ? (
                    <Button type="button" variant="line" className="min-h-11" disabled={saving} onClick={() => void saveDraft()}>
                      <Save className="size-4" aria-hidden="true" />
                      Save draft
                    </Button>
                  ) : null}
                  {canWrite && selectedStory?.status === "archived" ? (
                    <Button type="button" variant="primary" className="min-h-11" disabled={saving} onClick={() => void restoreStory()}>
                      <RotateCcw className="size-4" aria-hidden="true" />
                      Restore
                    </Button>
                  ) : null}
                  {canPublish && selectedStory?.status !== "archived" ? (
                    <Button type="button" variant="primary" className="min-h-11" disabled={saving} onClick={() => void publishDraft()}>
                      <Send className="size-4" aria-hidden="true" />
                      Publish
                    </Button>
                  ) : null}
                  {canWrite && selectedStory && selectedStory.status !== "archived" ? (
                    <Button type="button" variant="line" className="min-h-11" disabled={saving} onClick={() => void archiveStory()}>
                      <Trash2 className="size-4" aria-hidden="true" />
                      Archive
                    </Button>
                  ) : null}
                </div>
              </div>

              {preview ? (
                <CatalogDraftPreview content={content} />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <Field disabled={!canWrite} label="Story title" value={content.title} onChange={(value) => updateContent("title", value)} />
                  <label className="grid gap-1.5 text-sm text-mist">
                    Service
                    <select
                      disabled={!canWrite}
                      value={content.service}
                      onChange={(event) => updateContent("service", event.target.value as CatalogStoryContent["service"])}
                      className="min-h-11 rounded-lg border border-paper/15 bg-void px-3 text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    >
                      {CATALOG_SERVICE_KEYS.map((service) => (
                        <option key={service} value={service}>{serviceLabels[service]}</option>
                      ))}
                    </select>
                  </label>
                  <Field disabled={!canWrite} label="Event / context" value={content.event} onChange={(value) => updateContent("event", value)} />
                  <Field disabled={!canWrite} label="Short description" value={content.logline} onChange={(value) => updateContent("logline", value)} />
                  <Field disabled={!canWrite} label="Story heading" value={content.storyTitle} onChange={(value) => updateContent("storyTitle", value)} />
                  <Field disabled={!canWrite} label="Cover image URL (HTTPS)" value={content.image} onChange={(value) => updateContent("image", value)} />
                  <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                    Story paragraphs (separate with a blank line)
                    <textarea
                      disabled={!canWrite}
                      rows={5}
                      value={content.storyBody.join("\n\n")}
                      onChange={(event) => updateContent("storyBody", event.target.value.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean))}
                      className="w-full rounded-lg border border-paper/15 bg-void px-3 py-2 text-sm leading-relaxed text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                    Tags (comma-separated)
                    <input
                      disabled={!canWrite}
                      value={content.tags.join(", ")}
                      onChange={(event) => updateContent("tags", event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean))}
                      className="min-h-11 rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                    Gallery image URLs (one HTTPS URL per line)
                    <textarea
                      disabled={!canWrite}
                      rows={5}
                      value={content.stills.join("\n")}
                      onChange={(event) => updateContent("stills", event.target.value.split("\n").map((url) => url.trim()).filter(Boolean))}
                      className="w-full rounded-lg border border-paper/15 bg-void px-3 py-2 font-mono text-xs text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    />
                  </label>
                  <div className="grid gap-3 md:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-paper">Films and demonstrations</h3>
                      <Button
                        type="button"
                        variant="line"
                        size="sm"
                        disabled={!canWrite}
                        onClick={() => updateContent("videos", [...content.videos, { kind: "film", title: "", src: "", poster: "" }])}
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        Add video
                      </Button>
                    </div>
                    {content.videos.map((video, index) => (
                      <fieldset key={`${index}-${video.title}`} className="grid gap-3 rounded-lg border border-paper/10 p-3 md:grid-cols-2">
                        <legend className="sr-only">Video {index + 1}</legend>
                        <label className="grid gap-1.5 text-sm text-mist">
                          Type
                          <select
                            disabled={!canWrite}
                            value={video.kind}
                            onChange={(event) => updateVideo(index, { kind: event.target.value as typeof video.kind })}
                            className="min-h-11 rounded-lg border border-paper/15 bg-void px-3 text-paper"
                          >
                            <option value="film">Film</option>
                            <option value="demonstration">Demonstration</option>
                          </select>
                        </label>
                        <Field disabled={!canWrite} label="Video title" value={video.title} onChange={(value) => updateVideo(index, { title: value })} />
                        <Field disabled={!canWrite} label="Video source URL (HTTPS)" value={video.src} onChange={(value) => updateVideo(index, { src: value })} />
                        <Field disabled={!canWrite} label="Poster image URL (HTTPS)" value={video.poster} onChange={(value) => updateVideo(index, { poster: value })} />
                        <Button
                          type="button"
                          variant="line"
                          className="min-h-11 md:col-span-2 md:justify-self-start"
                          disabled={!canWrite}
                          onClick={() => updateContent("videos", content.videos.filter((_, videoIndex) => videoIndex !== index))}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                          Remove video
                        </Button>
                      </fieldset>
                    ))}
                  </div>
                </div>
              )}

              {selectedStory ? (
                <section className="mt-8 border-t border-paper/10 pt-5" aria-labelledby="catalog-revisions-heading">
                  <h3 id="catalog-revisions-heading" className="font-serif text-xl">Published history</h3>
                  {revisions.length ? (
                    <ul className="mt-3 space-y-2">
                      {revisions.map((revision) => (
                        <li key={revision.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-paper/10 p-3">
                          <span className="text-sm text-mist">{revisionLabel(revision)}</span>
                          <Button type="button" variant="line" size="sm" disabled={!canPublish || saving || selectedStory.status === "archived"} onClick={() => void rollback(revision)}>
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            Restore version
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-mist">A revision is created each time published content changes.</p>
                  )}
                </section>
              ) : null}
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm text-mist">
      {label}
      <input
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 min-w-0 rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
      />
    </label>
  );
}

function CatalogDraftPreview({ content }: { content: CatalogStoryContent }) {
  return (
    <article className="overflow-hidden rounded-xl border border-paper/10 bg-void/55">
      {content.image ? (
        <img src={content.image} alt="" className="aspect-[16/7] w-full bg-black object-cover" />
      ) : (
        <div className="flex aspect-[16/7] items-center justify-center bg-black text-sm text-mist">
          Add a cover image to preview the complete story.
        </div>
      )}
      <div className="space-y-4 p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-blue-2">
          {serviceLabels[content.service]} · {content.event || "Event / context"}
        </p>
        <h3 className="font-serif text-3xl">{content.title || "Story title"}</h3>
        <p className="max-w-3xl text-sm leading-relaxed text-mist">{content.logline || "Short description"}</p>
        <h4 className="font-serif text-xl">{content.storyTitle || "Story heading"}</h4>
        {content.storyBody.map((paragraph, index) => (
          <p key={`${index}-${paragraph}`} className="max-w-3xl text-sm leading-relaxed text-mist">{paragraph}</p>
        ))}
        <div className="flex flex-wrap gap-2">
          {content.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-paper/10 px-3 py-1 text-xs text-mist">{tag}</span>
          ))}
        </div>
        {content.stills.length ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {content.stills.slice(0, 6).map((src) => (
              <img key={src} src={src} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-black object-cover" />
            ))}
          </div>
        ) : null}
        {content.videos.map((video) => (
          <figure key={video.title} className="max-w-xl">
            <video controls playsInline preload="none" poster={video.poster || undefined} aria-label={video.title} className="aspect-video w-full bg-black object-contain">
              <source src={video.src} type="video/webm" />
            </video>
            <figcaption className="mt-2 text-sm text-mist">{video.title}</figcaption>
          </figure>
        ))}
      </div>
    </article>
  );
}

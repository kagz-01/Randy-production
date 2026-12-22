import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Eye, Plus, RotateCcw, Save, Send, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  CATALOG_SERVICE_KEYS,
  type CatalogAdminStory,
  type CatalogStoryContent,
  type CatalogStoryRevision,
} from "@/lib/catalog-content";
import {
  catalogMediaReferences,
  isCatalogMediaReference,
  resolveCatalogMediaReferences,
} from "@/lib/catalog-media-assets";
import {
  archiveCatalogStory,
  deleteCatalogMediaAsset,
  getCatalogMediaPreviewUrls,
  listAdminCatalog,
  listCatalogMediaAssets,
  listCatalogRevisions,
  publishCatalogStory,
  reorderCatalogStories,
  restoreCatalogStory,
  rollbackCatalogStory,
  saveCatalogDraft,
} from "@/lib/server/catalog";
import { getMyAdminAccess } from "@/lib/server/studio";
import { hasAdminPermission } from "@/lib/admin-access";
import { uploadAdminMedia } from "@/lib/admin-media-upload";
import { mediaGuidance, type MediaProgress, type MediaPurpose } from "@/lib/media-preparation";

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
  const [mediaAssets, setMediaAssets] = useState<
    Awaited<ReturnType<typeof listCatalogMediaAssets>>
  >([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [content, setContent] = useState<CatalogStoryContent>(EMPTY_CONTENT);
  const [revisions, setRevisions] = useState<CatalogStoryRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [canPublish, setCanPublish] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<MediaProgress | null>(null);
  const [removingAssetId, setRemovingAssetId] = useState<string | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);

  const selectedStory = useMemo(
    () => stories.find((story) => story.id === selectedId) ?? null,
    [selectedId, stories],
  );
  const previewContent = useMemo(
    () =>
      resolveCatalogMediaReferences(content, (assetId) => previewUrls[assetId.toLowerCase()] ?? ""),
    [content, previewUrls],
  );
  const currentDraftMedia = useMemo(() => new Set(catalogMediaReferences(content)), [content]);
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
        setMediaAssets([]);
        setError("You do not have permission to manage catalog content.");
        return;
      }
      setAuthorized(true);
      setCanWrite(hasAdminPermission(access, "content.write"));
      setCanPublish(hasAdminPermission(access, "content.publish"));
      setIsAdminUser(access.isOwner || access.roles.includes("admin"));
      const rows = await listAdminCatalog();
      const assets = hasAdminPermission(access, "content.write")
        ? await listCatalogMediaAssets()
        : [];
      setStories(rows);
      setMediaAssets(assets);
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
    setPreviewUrls({});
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
    setPreviewUrls({});
  }

  async function uploadMediaFile(
    field: string,
    file: File,
    onUploaded: (reference: string) => void,
  ) {
    setUploadingField(field);
    try {
      const purpose: MediaPurpose =
        field === "cover"
          ? "catalogCover"
          : field === "gallery"
            ? "catalogGallery"
            : field.endsWith("-poster")
              ? "catalogVideoPoster"
              : "catalogVideo";
      const reference = await uploadAdminMedia(file, purpose, setUploadProgress);
      onUploaded(reference);
      setPreviewUrls({});
      setPreview(false);
      try {
        setMediaAssets(await listCatalogMediaAssets());
      } catch (refreshError) {
        console.error(
          "[catalog-cms] Uploaded media, but could not refresh the media library",
          refreshError,
        );
        toast.error("Upload completed, but the media library could not be refreshed.");
        return;
      }
      toast.success("Media uploaded and verified in private staging.");
    } catch (cause) {
      console.error("[catalog-cms] Could not upload catalog media", cause);
      toast.error(cause instanceof Error ? cause.message : "The media could not be uploaded.");
    } finally {
      setUploadingField(null);
      setUploadProgress(null);
    }
  }

  async function togglePreview() {
    if (preview) {
      setPreview(false);
      return;
    }
    try {
      const assetIds = catalogMediaReferences(content);
      const urls = await getCatalogMediaPreviewUrls({ data: { assetIds } });
      setPreviewUrls(urls);
      setPreview(true);
    } catch (cause) {
      console.error("[catalog-cms] Could not create private media previews", cause);
      toast.error(
        cause instanceof Error ? cause.message : "Draft media preview could not be loaded.",
      );
    }
  }

  function handleMediaFile(
    field: string,
    event: ChangeEvent<HTMLInputElement>,
    onUploaded: (reference: string) => void,
  ) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void uploadMediaFile(field, file, onUploaded);
  }

  async function removeMediaAsset(assetId: string) {
    if (currentDraftMedia.has(assetId.toLowerCase())) {
      toast.error("Remove this upload from the current draft before deleting it.");
      return;
    }
    setRemovingAssetId(assetId);
    let removed = false;
    let refreshed = false;
    try {
      await deleteCatalogMediaAsset({ data: { assetId } });
      removed = true;
    } catch (cause) {
      console.error("[catalog-cms] Could not remove catalog media", cause);
      toast.error(cause instanceof Error ? cause.message : "The media could not be removed.");
    }
    try {
      setMediaAssets(await listCatalogMediaAssets());
      refreshed = true;
    } catch (refreshError) {
      console.error(
        "[catalog-cms] Could not refresh the media library after removal",
        refreshError,
      );
      toast.error(
        removed
          ? "Media was removed, but the library could not be refreshed."
          : "The media library could not be refreshed.",
      );
    }
    if (removed && refreshed) toast.success("Unused media and its storage objects were removed.");
    setRemovingAssetId(null);
  }

  async function saveDraft() {
    setSaving(true);
    try {
      const result = await saveCatalogDraft({
        data: { storyId: selectedId ?? undefined, content },
      });
      await load(result.id);
      setPreviewUrls({});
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
      setPreviewUrls({});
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
      toast.error(
        cause instanceof Error ? cause.message : "The catalog order could not be updated.",
      );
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
              <Button
                type="button"
                variant="primary"
                className="min-h-11"
                disabled={uploadingField !== null}
                onClick={startNewStory}
              >
                <Plus className="size-4" aria-hidden="true" />
                New story
              </Button>
            ) : null}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="mb-5 rounded-lg border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200"
          >
            {error}
          </p>
        ) : null}
        {loading ? (
          <p role="status" className="py-8 text-sm text-mist">
            Loading catalog…
          </p>
        ) : null}

        {authorized ? (
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(15rem,0.7fr)_minmax(0,1.3fr)]">
            <aside className="min-w-0 rounded-xl border border-paper/10 bg-ink/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl">Stories</h2>
                <Button
                  type="button"
                  variant="line"
                  size="sm"
                  disabled={uploadingField !== null}
                  onClick={() => void load(selectedId)}
                >
                  Refresh
                </Button>
              </div>
              <ul className="mt-3 divide-y divide-paper/10">
                {stories.map((story, index) => (
                  <li key={story.id} className="py-2 first:pt-0">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => selectStory(story)}
                        aria-current={selectedId === story.id ? "page" : undefined}
                        className={`min-h-11 min-w-0 flex-1 rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-blue-2 disabled:opacity-50 ${
                          selectedId === story.id
                            ? "bg-blue/10 text-paper"
                            : "text-mist hover:bg-paper/5 hover:text-paper"
                        }`}
                      >
                        <span className="block truncate text-sm font-medium">
                          {story.content.title}
                        </span>
                        <span className="mt-1 block text-xs capitalize text-mist">
                          {story.status}
                          {story.has_draft && story.status === "published"
                            ? " · draft changes"
                            : ""}
                        </span>
                      </button>
                      <div className="flex shrink-0">
                        <button
                          type="button"
                          aria-label={`Move ${story.content.title} up`}
                          disabled={!canWrite || index === 0 || saving || uploadingField !== null}
                          onClick={() => void moveStory(story.id, -1)}
                          className="flex size-10 items-center justify-center rounded-md text-mist hover:bg-paper/5 hover:text-paper disabled:opacity-40"
                        >
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${story.content.title} down`}
                          disabled={
                            !canWrite ||
                            index === stories.length - 1 ||
                            saving ||
                            uploadingField !== null
                          }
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
                    disabled={saving || uploadingField !== null}
                    onClick={() => void togglePreview()}
                  >
                    <Eye className="size-4" aria-hidden="true" />
                    {preview ? "Edit draft" : "Preview"}
                  </Button>
                  {canWrite ? (
                    <Button
                      type="button"
                      variant="line"
                      className="min-h-11"
                      disabled={saving || uploadingField !== null}
                      onClick={() => void saveDraft()}
                    >
                      <Save className="size-4" aria-hidden="true" />
                      Save draft
                    </Button>
                  ) : null}
                  {canWrite && selectedStory?.status === "archived" ? (
                    <Button
                      type="button"
                      variant="primary"
                      className="min-h-11"
                      disabled={saving || uploadingField !== null}
                      onClick={() => void restoreStory()}
                    >
                      <RotateCcw className="size-4" aria-hidden="true" />
                      Restore
                    </Button>
                  ) : null}
                  {canPublish && selectedStory?.status !== "archived" ? (
                    <Button
                      type="button"
                      variant="primary"
                      className="min-h-11"
                      disabled={saving || uploadingField !== null}
                      onClick={() => void publishDraft()}
                    >
                      <Send className="size-4" aria-hidden="true" />
                      Publish
                    </Button>
                  ) : null}
                  {canWrite && selectedStory && selectedStory.status !== "archived" ? (
                    <Button
                      type="button"
                      variant="line"
                      className="min-h-11"
                      disabled={saving || uploadingField !== null}
                      onClick={() => void archiveStory()}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      Archive
                    </Button>
                  ) : null}
                </div>
              </div>

              {preview ? (
                <CatalogDraftPreview content={previewContent} />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {uploadProgress ? (
                    <p role="status" className="text-sm text-blue-2 md:col-span-2">
                      {uploadProgress.stage === "preparing"
                        ? "Preparing media…"
                        : uploadProgress.stage === "converting"
                          ? `Converting video to WebM${uploadProgress.percent === undefined ? "…" : ` · ${uploadProgress.percent}%`}`
                          : uploadProgress.stage === "uploading"
                            ? "Uploading converted media…"
                            : "Verifying the uploaded media…"}
                    </p>
                  ) : null}
                  <Field
                    disabled={!canWrite}
                    label="Story title"
                    value={content.title}
                    onChange={(value) => updateContent("title", value)}
                  />
                  <label className="grid gap-1.5 text-sm text-mist">
                    Service
                    <select
                      disabled={!canWrite}
                      value={content.service}
                      onChange={(event) =>
                        updateContent(
                          "service",
                          event.target.value as CatalogStoryContent["service"],
                        )
                      }
                      className="min-h-11 rounded-lg border border-paper/15 bg-void px-3 text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    >
                      {CATALOG_SERVICE_KEYS.map((service) => (
                        <option key={service} value={service}>
                          {serviceLabels[service]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field
                    disabled={!canWrite}
                    label="Event / context"
                    value={content.event}
                    onChange={(value) => updateContent("event", value)}
                  />
                  <Field
                    disabled={!canWrite}
                    label="Short description"
                    value={content.logline}
                    onChange={(value) => updateContent("logline", value)}
                  />
                  <Field
                    disabled={!canWrite}
                    label="Story heading"
                    value={content.storyTitle}
                    onChange={(value) => updateContent("storyTitle", value)}
                  />
                  <CatalogMediaField
                    label="Cover image"
                    value={content.image}
                    accept="image/jpeg,image/png,image/webp"
                    disabled={!canWrite || saving || uploadingField !== null}
                    busy={uploadingField === "cover"}
                    onChange={(value) => updateContent("image", value)}
                    onUpload={(event) =>
                      handleMediaFile("cover", event, (reference) =>
                        updateContent("image", reference),
                      )
                    }
                  />
                  <p className="text-xs leading-relaxed text-mist">
                    {mediaGuidance("catalogCover")} Original photos are center-cropped only after
                    matching the required ratio.
                  </p>
                  <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                    Story paragraphs (separate with a blank line)
                    <textarea
                      disabled={!canWrite || uploadingField !== null}
                      rows={5}
                      value={content.storyBody.join("\n\n")}
                      onChange={(event) =>
                        updateContent(
                          "storyBody",
                          event.target.value
                            .split(/\n\s*\n/)
                            .map((text) => text.trim())
                            .filter(Boolean),
                        )
                      }
                      className="w-full rounded-lg border border-paper/15 bg-void px-3 py-2 text-sm leading-relaxed text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                    Tags (comma-separated)
                    <input
                      disabled={!canWrite || uploadingField !== null}
                      value={content.tags.join(", ")}
                      onChange={(event) =>
                        updateContent(
                          "tags",
                          event.target.value
                            .split(",")
                            .map((tag) => tag.trim())
                            .filter(Boolean),
                        )
                      }
                      className="min-h-11 rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    />
                  </label>
                  <div className="grid gap-1.5 text-sm text-mist md:col-span-2">
                    <span>Gallery image URLs or private uploads (one item per line)</span>
                    <textarea
                      disabled={!canWrite || uploadingField !== null}
                      rows={5}
                      value={content.stills.join("\n")}
                      aria-label="Gallery image URLs or private uploads"
                      onChange={(event) =>
                        updateContent(
                          "stills",
                          event.target.value
                            .split("\n")
                            .map((url) => url.trim())
                            .filter(Boolean),
                        )
                      }
                      className="w-full rounded-lg border border-paper/15 bg-void px-3 py-2 font-mono text-xs text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                    />
                    <span className="text-xs text-mist">
                      Uploads are converted to WebP and remain private until this story is
                      published.
                      {` ${mediaGuidance("catalogGallery")}`}
                    </span>
                    <MediaUploadButton
                      accept="image/jpeg,image/png,image/webp"
                      disabled={!canWrite || saving || uploadingField !== null}
                      busy={uploadingField === "gallery"}
                      onUpload={(event) =>
                        handleMediaFile("gallery", event, (reference) =>
                          setContent((current) => ({
                            ...current,
                            stills: [...current.stills, reference],
                          })),
                        )
                      }
                    />
                  </div>
                  <div className="grid gap-3 md:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-paper">Films and demonstrations</h3>
                      <Button
                        type="button"
                        variant="line"
                        size="sm"
                        disabled={!canWrite || uploadingField !== null}
                        onClick={() =>
                          updateContent("videos", [
                            ...content.videos,
                            { kind: "film", title: "", src: "", poster: "" },
                          ])
                        }
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        Add video
                      </Button>
                    </div>
                    {content.videos.map((video, index) => (
                      <fieldset
                        key={`${index}-${video.title}`}
                        className="grid gap-3 rounded-lg border border-paper/10 p-3 md:grid-cols-2"
                      >
                        <legend className="sr-only">Video {index + 1}</legend>
                        <label className="grid gap-1.5 text-sm text-mist">
                          Type
                          <select
                            disabled={!canWrite || uploadingField !== null}
                            value={video.kind}
                            onChange={(event) =>
                              updateVideo(index, { kind: event.target.value as typeof video.kind })
                            }
                            className="min-h-11 rounded-lg border border-paper/15 bg-void px-3 text-paper"
                          >
                            <option value="film">Film</option>
                            <option value="demonstration">Demonstration</option>
                          </select>
                        </label>
                        <Field
                          disabled={!canWrite}
                          label="Video title"
                          value={video.title}
                          onChange={(value) => updateVideo(index, { title: value })}
                        />
                        <CatalogMediaField
                          label="Video source"
                          value={video.src}
                          accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
                          disabled={!canWrite || saving || uploadingField !== null}
                          busy={uploadingField === `video-${index}-src`}
                          onChange={(value) => updateVideo(index, { src: value })}
                          onUpload={(event) =>
                            handleMediaFile(`video-${index}-src`, event, (reference) =>
                              updateVideo(index, { src: reference }),
                            )
                          }
                        />
                        <p className="text-xs leading-relaxed text-mist">
                          {mediaGuidance("catalogVideo")}
                        </p>
                        <CatalogMediaField
                          label="Poster image"
                          value={video.poster}
                          accept="image/jpeg,image/png,image/webp"
                          disabled={!canWrite || saving || uploadingField !== null}
                          busy={uploadingField === `video-${index}-poster`}
                          onChange={(value) => updateVideo(index, { poster: value })}
                          onUpload={(event) =>
                            handleMediaFile(`video-${index}-poster`, event, (reference) =>
                              updateVideo(index, { poster: reference }),
                            )
                          }
                        />
                        <p className="text-xs leading-relaxed text-mist">
                          {mediaGuidance("catalogVideoPoster")}
                        </p>
                        <Button
                          type="button"
                          variant="line"
                          className="min-h-11 md:col-span-2 md:justify-self-start"
                          disabled={!canWrite || uploadingField !== null}
                          onClick={() =>
                            updateContent(
                              "videos",
                              content.videos.filter((_, videoIndex) => videoIndex !== index),
                            )
                          }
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
                <section
                  className="mt-8 border-t border-paper/10 pt-5"
                  aria-labelledby="catalog-revisions-heading"
                >
                  <h3 id="catalog-revisions-heading" className="font-serif text-xl">
                    Published history
                  </h3>
                  {revisions.length ? (
                    <ul className="mt-3 space-y-2">
                      {revisions.map((revision) => (
                        <li
                          key={revision.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-paper/10 p-3"
                        >
                          <span className="text-sm text-mist">{revisionLabel(revision)}</span>
                          <Button
                            type="button"
                            variant="line"
                            size="sm"
                            disabled={!canPublish || saving || selectedStory.status === "archived"}
                            onClick={() => void rollback(revision)}
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            Restore version
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-mist">
                      A revision is created each time published content changes.
                    </p>
                  )}
                </section>
              ) : null}
            </section>
          </div>
        ) : null}
        {authorized && canWrite ? (
          <section
            className="mt-5 rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6"
            aria-labelledby="catalog-media-library-heading"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="catalog-media-library-heading" className="font-serif text-xl">
                  Media library
                </h2>
                <p className="mt-1 text-sm text-mist">
                  Media in current stories and published history is protected. Unused uploads can be
                  removed here.
                </p>
              </div>
              <Button
                type="button"
                variant="line"
                size="sm"
                disabled={saving || uploadingField !== null || removingAssetId !== null}
                onClick={() =>
                  void listCatalogMediaAssets()
                    .then(setMediaAssets)
                    .catch((cause) => {
                      console.error("[catalog-cms] Could not refresh the media library", cause);
                      toast.error(
                        cause instanceof Error
                          ? cause.message
                          : "The media library could not be refreshed.",
                      );
                    })
                }
              >
                Refresh media
              </Button>
            </div>
            {mediaAssets.length ? (
              <ul className="mt-4 divide-y divide-paper/10">
                {mediaAssets.map((asset) => {
                  const attachedToCurrentDraft = currentDraftMedia.has(asset.id.toLowerCase());
                  const inUse = asset.reference_count > 0;
                  return (
                    <li
                      key={asset.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-paper">
                          {asset.original_name}
                        </p>
                        <p className="mt-1 text-xs text-mist">
                          {asset.content_type} ·{" "}
                          {Math.ceil(Number(asset.byte_size) / (1024 * 1024))} MiB
                          {" · "}
                          {asset.status}
                          {" · "}
                          {inUse
                            ? `Referenced in ${asset.reference_count} catalog record(s)`
                            : "Unused"}
                          {attachedToCurrentDraft ? " · Attached to this unsaved draft" : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="line"
                        size="sm"
                        aria-label={`${asset.status === "deleting" ? "Retry cleanup of" : "Delete"} ${asset.original_name}`}
                        disabled={
                          inUse ||
                          attachedToCurrentDraft ||
                          saving ||
                          uploadingField !== null ||
                          removingAssetId !== null
                        }
                        onClick={() => void removeMediaAsset(asset.id)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        {removingAssetId === asset.id
                          ? "Removing…"
                          : asset.status === "deleting"
                            ? "Retry cleanup"
                            : "Delete unused"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-mist">No uploaded media is available yet.</p>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}

function CatalogMediaField({
  label,
  value,
  accept,
  disabled,
  busy,
  onChange,
  onUpload,
}: {
  label: string;
  value: string;
  accept: string;
  disabled: boolean;
  busy: boolean;
  onChange: (value: string) => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const stagedAsset = isCatalogMediaReference(value);
  return (
    <div className="grid min-w-0 gap-2 text-sm text-mist">
      <label className="grid min-w-0 gap-1.5">
        {label}
        <input
          disabled={disabled}
          value={stagedAsset ? "" : value}
          placeholder={
            stagedAsset ? "Private upload attached" : "Paste an HTTPS URL or upload a file"
          }
          onChange={(event) => onChange(event.target.value)}
          className="min-h-11 min-w-0 rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <MediaUploadButton accept={accept} disabled={disabled} busy={busy} onUpload={onUpload} />
        {stagedAsset ? (
          <span className="text-xs text-blue-2">Private upload attached to this draft.</span>
        ) : null}
      </div>
    </div>
  );
}

function MediaUploadButton({
  accept,
  disabled,
  busy,
  onUpload,
}: {
  accept: string;
  disabled: boolean;
  busy: boolean;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label
      className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-paper/15 px-3 text-xs text-paper focus-within:outline-2 focus-within:outline-blue-2 ${
        disabled ? "cursor-not-allowed opacity-50" : "hover:bg-paper/5"
      }`}
    >
      <Upload className="size-3.5" aria-hidden="true" />
      {busy ? "Uploading and verifying…" : "Upload file"}
      <input
        type="file"
        accept={accept}
        disabled={disabled || busy}
        onChange={onUpload}
        className="sr-only"
      />
    </label>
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
        <p className="max-w-3xl text-sm leading-relaxed text-mist">
          {content.logline || "Short description"}
        </p>
        <h4 className="font-serif text-xl">{content.storyTitle || "Story heading"}</h4>
        {content.storyBody.map((paragraph, index) => (
          <p key={`${index}-${paragraph}`} className="max-w-3xl text-sm leading-relaxed text-mist">
            {paragraph}
          </p>
        ))}
        <div className="flex flex-wrap gap-2">
          {content.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-paper/10 px-3 py-1 text-xs text-mist"
            >
              {tag}
            </span>
          ))}
        </div>
        {content.stills.length ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {content.stills.slice(0, 6).map((src) => (
              <img
                key={src}
                src={src}
                alt=""
                loading="lazy"
                className="aspect-[4/3] w-full rounded-lg bg-black object-cover"
              />
            ))}
          </div>
        ) : null}
        {content.videos.map((video) => (
          <figure key={video.title} className="max-w-xl">
            <video
              controls
              playsInline
              preload="none"
              poster={video.poster || undefined}
              aria-label={video.title}
              className="aspect-video w-full bg-black object-contain"
            >
              <source
                src={video.src}
                type={
                  video.src.toLowerCase().split(/[?#]/)[0]?.endsWith(".mp4")
                    ? "video/mp4"
                    : "video/webm"
                }
              />
            </video>
            <figcaption className="mt-2 text-sm text-mist">{video.title}</figcaption>
          </figure>
        ))}
      </div>
    </article>
  );
}

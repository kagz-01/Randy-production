import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  STUDIO_EVENT_CATEGORIES,
  studioEventDateTimeToIso,
  studioEventInputSchema,
  studioEventIsoToDateTimeInput,
  type StudioEventInput,
  type StudioEventRow,
} from "@/lib/studio-events";
import { catalogMediaAssetId } from "@/lib/catalog-media-assets";
import { uploadAdminMedia } from "@/lib/admin-media-upload";
import { getCatalogMediaPreviewUrls } from "@/lib/server/catalog";
import { listAdminStudioEvents, saveAdminStudioEvent } from "@/lib/server/studio";

const EMPTY_EVENT: StudioEventInput = {
  title: "",
  category: "other",
  summary: "",
  description: "",
  programme: "",
  ageGuidance: "",
  accessibility: "",
  startsAt: "",
  endsAt: "",
  venueName: "",
  venueAddress: "",
  venueMapUrl: "",
  coverImageUrl: "",
  coverImageAlt: "",
  galleryImages: [],
  videos: [],
  partnerName: "",
  partnerUrl: "",
  ticketProviderName: "",
  ticketUrl: "",
  ticketLabel: "Get tickets",
  ticketStatus: "available",
  status: "draft",
  isFeatured: false,
};

const fieldClass = "block text-xs font-medium text-mist";
const statusClass =
  "min-h-11 w-full rounded-md border border-paper/15 bg-void px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-blue-2";

const EVENT_FORM_STEPS = [
  { title: "Event basics", description: "Name, category, and story" },
  { title: "Date & place", description: "When and where" },
  { title: "Photos & video", description: "Add event media" },
  { title: "Tickets & publish", description: "Links and visibility" },
] as const;

function stepForEventIssue(path: PropertyKey[]) {
  const field = String(path[0] ?? "");
  if (["title", "category", "summary", "description", "programme"].includes(field)) return 0;
  if (
    [
      "startsAt",
      "endsAt",
      "venueName",
      "venueAddress",
      "venueMapUrl",
      "ageGuidance",
      "accessibility",
    ].includes(field)
  ) {
    return 1;
  }
  if (["coverImageUrl", "coverImageAlt", "galleryImages", "videos"].includes(field)) return 2;
  return 3;
}

function formatEventDate(value: string | null) {
  if (!value) return "Date not set";
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  }).format(new Date(value));
}

function draftFromEvent(event: StudioEventRow): StudioEventInput {
  return {
    id: event.id,
    title: event.title,
    category: event.category,
    summary: event.summary,
    description: event.description,
    programme: event.programme,
    ageGuidance: event.age_guidance,
    accessibility: event.accessibility,
    startsAt: studioEventIsoToDateTimeInput(event.starts_at),
    endsAt: studioEventIsoToDateTimeInput(event.ends_at),
    venueName: event.venue_name,
    venueAddress: event.venue_address,
    venueMapUrl: event.venue_map_url,
    coverImageUrl: event.cover_image_url,
    coverImageAlt: event.cover_image_alt,
    galleryImages: event.gallery_images,
    videos: event.videos,
    partnerName: event.partner_name,
    partnerUrl: event.partner_url,
    ticketProviderName: event.ticket_provider_name,
    ticketUrl: event.ticket_url,
    ticketLabel: event.ticket_label,
    ticketStatus: event.ticket_status,
    status: event.status,
    isFeatured: event.is_featured,
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The event could not be saved. Please try again.";
}

export function StudioEventsPanel() {
  const [events, setEvents] = useState<StudioEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<StudioEventInput>(EMPTY_EVENT);
  const [formStep, setFormStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [mediaProgress, setMediaProgress] = useState<string | null>(null);
  const [mediaPreviews, setMediaPreviews] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const draftAssetIds = [
    draft.coverImageUrl,
    ...draft.galleryImages.map((image) => image.url),
    ...draft.videos.map((video) => video.src),
  ].flatMap((url) => {
    const id = catalogMediaAssetId(url);
    return id ? [id] : [];
  });
  const draftAssetIdsKey = [...new Set(draftAssetIds)].sort().join(",");

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setEvents(await listAdminStudioEvents());
    } catch (error) {
      console.error("[studio-events] Could not load admin events", error);
      setLoadError("Events could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, retry]);

  useEffect(() => {
    if (!draftAssetIdsKey) return;
    let active = true;
    void getCatalogMediaPreviewUrls({ data: { assetIds: draftAssetIdsKey.split(",") } })
      .then((previews) => {
        if (active) setMediaPreviews((current) => ({ ...current, ...previews }));
      })
      .catch((error: unknown) => {
        console.error("[studio-events] Could not load event media previews", error);
      });
    return () => {
      active = false;
    };
  }, [draftAssetIdsKey]);

  useEffect(() => {
    if (showForm) {
      document.getElementById("studio-event-step-heading")?.focus();
    }
  }, [formStep, showForm]);

  function startNewEvent() {
    setDraft({ ...EMPTY_EVENT });
    setFormStep(0);
    setSaveError(null);
    setShowForm(true);
  }

  function editEvent(event: StudioEventRow) {
    setDraft(draftFromEvent(event));
    setFormStep(0);
    setSaveError(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setSaveError(null);
  }

  function change<K extends keyof StudioEventInput>(key: K, value: StudioEventInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function goToNextStep() {
    if (!formRef.current?.reportValidity()) return;
    setFormStep((current) => Math.min(current + 1, EVENT_FORM_STEPS.length - 1));
  }

  function mediaPreviewUrl(value: string) {
    const assetId = catalogMediaAssetId(value);
    return assetId ? (mediaPreviews[assetId.toLowerCase()] ?? "") : value;
  }

  async function uploadMedia(
    file: File,
    purpose: "studioEventCover" | "studioEventGallery" | "studioEventVideo",
  ) {
    setSaveError(null);
    try {
      const reference = await uploadAdminMedia(file, purpose, (progress) => {
        const label =
          progress.stage === "preparing"
            ? "Preparing media"
            : progress.stage === "converting"
              ? "Converting media"
              : progress.stage === "uploading"
                ? "Uploading media"
                : "Verifying upload";
        setMediaProgress(
          progress.percent === undefined ? label : `${label} (${Math.round(progress.percent)}%)`,
        );
      });
      const assetId = catalogMediaAssetId(reference);
      if (assetId) {
        try {
          const previews = await getCatalogMediaPreviewUrls({ data: { assetIds: [assetId] } });
          setMediaPreviews((current) => ({ ...current, ...previews }));
        } catch (error) {
          console.error("[studio-events] Uploaded media preview is unavailable", error);
          toast.error("Upload complete, but its preview could not be loaded.");
        }
      }
      return reference;
    } catch (error) {
      const message = errorMessage(error);
      setSaveError(message);
      toast.error(message);
      throw error;
    } finally {
      setMediaProgress(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = studioEventInputSchema.safeParse(draft);
    if (!validation.success) {
      const issue = validation.error.issues[0];
      setSaveError(issue?.message ?? "Review the event details before saving.");
      setFormStep(stepForEventIssue(issue?.path ?? []));
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await saveAdminStudioEvent({ data: validation.data });
      setEvents((current) =>
        current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved].sort((a, b) =>
              (a.starts_at ?? "").localeCompare(b.starts_at ?? ""),
            ),
      );
      setShowForm(false);
      setDraft({ ...EMPTY_EVENT });
      toast.success(saved.status === "published" ? "Event published." : "Event saved.");
    } catch (error) {
      console.error("[studio-events] Could not save event", error);
      const message = errorMessage(error);
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const previewDate = studioEventDateTimeToIso(draft.startsAt);
  const coverPreviewUrl = mediaPreviewUrl(draft.coverImageUrl);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-blue/20 bg-blue/5 p-5 md:p-6">
        <p className="text-sm leading-relaxed text-mist">
          Create public events separately from client production jobs. Partners can provide details
          and ticket links; Studio Admins review and publish every listing. Ticket sales stay with
          the linked provider.
        </p>
      </section>

      <section className="rounded-xl border border-paper/10 bg-ink/75 p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist">
              Public events
            </p>
            <h2 className="mt-1 text-xl font-medium text-paper">Event listings</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="line"
              size="sm"
              className="min-h-11"
              onClick={() => setRetry((count) => count + 1)}
              disabled={loading}
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {!showForm ? (
              <Button type="button" size="sm" className="min-h-11" onClick={startNewEvent}>
                <Plus className="size-3.5" />
                New event
              </Button>
            ) : null}
          </div>
        </div>

        {loadError ? (
          <div className="mt-5" role="alert">
            <p className="text-sm text-red-300">{loadError}</p>
            <Button
              type="button"
              variant="line"
              className="mt-3 min-h-11"
              onClick={() => setRetry((count) => count + 1)}
            >
              Try again
            </Button>
          </div>
        ) : null}
        {loading ? (
          <p role="status" className="mt-5 text-sm text-mist">
            Loading events…
          </p>
        ) : null}
        {!loading && !loadError && events.length === 0 ? (
          <div className="mt-5 rounded-lg border border-paper/10 p-5 text-sm text-mist">
            No event listings yet. Create a draft to start adding the details.
          </div>
        ) : null}
        {!loading && !loadError && events.length > 0 ? (
          <ul className="mt-5 divide-y divide-paper/10">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium text-paper">{event.title}</h3>
                    <span className="rounded-full border border-paper/10 px-2.5 py-1 text-[10px] capitalize text-mist">
                      {event.status}
                    </span>
                    {event.is_featured ? (
                      <span className="rounded-full bg-blue/15 px-2.5 py-1 text-[10px] text-blue-2">
                        Featured
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      {formatEventDate(event.starts_at)}
                    </span>
                    {event.partner_name ? <span>With {event.partner_name}</span> : null}
                    {event.ticket_status === "sold_out" ? <span>Sold out</span> : null}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {event.status !== "draft" ? (
                    <a
                      href={`/events/${event.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-paper/15 px-3 text-xs text-paper hover:border-paper/35"
                    >
                      View public
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                  <Button
                    type="button"
                    variant="line"
                    size="sm"
                    className="min-h-11"
                    onClick={() => editEvent(event)}
                  >
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {showForm ? (
        <section className="rounded-xl border border-paper/10 bg-ink/75 p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-2">
                {draft.id ? "Edit listing" : "New listing"}
              </p>
              <h2 className="mt-1 text-xl font-medium text-paper">
                {draft.id ? "Update event details" : "Create an event"}
              </h2>
              <p className="mt-2 text-xs text-mist">
                Times are entered in East Africa Time (UTC+3).
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close event editor"
              onClick={closeForm}
              disabled={saving || Boolean(mediaProgress)}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <nav className="mt-6" aria-label="Event creation progress">
            <ol className="grid grid-cols-4 gap-2">
              {EVENT_FORM_STEPS.map((step, index) => {
                const active = index === formStep;
                const complete = index < formStep;
                return (
                  <li
                    key={step.title}
                    aria-current={active ? "step" : undefined}
                    className={`min-w-0 border-t-2 pt-2 ${
                      active || complete ? "border-blue-2" : "border-paper/15"
                    }`}
                  >
                    <span
                      className={`text-[10px] font-semibold ${
                        active ? "text-paper" : complete ? "text-blue-2" : "text-mist"
                      }`}
                    >
                      <span className="mr-1">{index + 1}.</span>
                      {step.title}
                    </span>
                    <span className="mt-1 hidden text-[10px] text-mist sm:block">
                      {step.description}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="sr-only" aria-live="polite">
              Step {formStep + 1} of {EVENT_FORM_STEPS.length}: {EVENT_FORM_STEPS[formStep].title}
            </p>
          </nav>

          <form
            ref={formRef}
            onSubmit={submit}
            className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(17rem,0.75fr)]"
          >
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <h3
                id="studio-event-step-heading"
                tabIndex={-1}
                className="text-sm font-semibold text-paper focus:outline-none sm:col-span-2"
              >
                Step {formStep + 1} of {EVENT_FORM_STEPS.length}: {EVENT_FORM_STEPS[formStep].title}
              </h3>
              {formStep === 0 ? (
                <>
                  <label className={`${fieldClass} sm:col-span-2`}>
                    Event title
                    <Input
                      required
                      maxLength={160}
                      className="mt-2"
                      value={draft.title}
                      onChange={(event) => change("title", event.target.value)}
                      placeholder="What is the event called?"
                    />
                  </label>
                  <label className={fieldClass}>
                    Event category
                    <select
                      className={`${statusClass} mt-2`}
                      value={draft.category}
                      onChange={(event) =>
                        change("category", event.target.value as StudioEventInput["category"])
                      }
                    >
                      {STUDIO_EVENT_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`${fieldClass} sm:col-span-2`}>
                    Short description
                    <textarea
                      required={draft.status !== "draft"}
                      maxLength={280}
                      rows={2}
                      className="mt-2 w-full rounded-md border border-paper/15 bg-void px-3.5 py-3 text-sm leading-relaxed text-paper outline-none focus-visible:border-blue"
                      value={draft.summary}
                      onChange={(event) => change("summary", event.target.value)}
                      placeholder="A clear one- or two-sentence introduction for the event card."
                    />
                    <span className="mt-1 block text-[10px] font-normal text-mist">
                      Up to 280 characters.
                    </span>
                  </label>
                  <label className={`${fieldClass} sm:col-span-2`}>
                    Full event description
                    <textarea
                      required={draft.status !== "draft"}
                      maxLength={8000}
                      rows={6}
                      className="mt-2 w-full rounded-md border border-paper/15 bg-void px-3.5 py-3 text-sm leading-relaxed text-paper outline-none focus-visible:border-blue"
                      value={draft.description}
                      onChange={(event) => change("description", event.target.value)}
                      placeholder="Describe who it is for, what guests can expect, and any useful event information."
                    />
                  </label>
                  <label className={`${fieldClass} sm:col-span-2`}>
                    Programme or lineup (optional)
                    <textarea
                      maxLength={5000}
                      rows={4}
                      className="mt-2 w-full rounded-md border border-paper/15 bg-void px-3.5 py-3 text-sm leading-relaxed text-paper outline-none focus-visible:border-blue"
                      value={draft.programme}
                      onChange={(event) => change("programme", event.target.value)}
                      placeholder="Add a running order, speakers, performers, or session details."
                    />
                  </label>
                </>
              ) : null}
              {formStep === 1 ? (
                <>
                  <label className={fieldClass}>
                    Starts
                    <Input
                      type="datetime-local"
                      required={draft.status !== "draft"}
                      className="mt-2"
                      value={draft.startsAt}
                      onChange={(event) => change("startsAt", event.target.value)}
                    />
                  </label>
                  <label className={fieldClass}>
                    Ends (optional)
                    <Input
                      type="datetime-local"
                      className="mt-2"
                      value={draft.endsAt}
                      onChange={(event) => change("endsAt", event.target.value)}
                    />
                  </label>
                  <label className={fieldClass}>
                    Venue name
                    <Input
                      maxLength={180}
                      className="mt-2"
                      value={draft.venueName}
                      onChange={(event) => change("venueName", event.target.value)}
                      placeholder="Venue or online"
                    />
                  </label>
                  <label className={fieldClass}>
                    Venue address or access details
                    <Input
                      maxLength={300}
                      className="mt-2"
                      value={draft.venueAddress}
                      onChange={(event) => change("venueAddress", event.target.value)}
                      placeholder="Address, meeting point, or joining instructions"
                    />
                  </label>
                  <label className={fieldClass}>
                    Venue map link (optional)
                    <Input
                      type="url"
                      maxLength={2048}
                      className="mt-2"
                      value={draft.venueMapUrl}
                      onChange={(event) => change("venueMapUrl", event.target.value)}
                      placeholder="https://maps.google.com/..."
                    />
                  </label>
                  <label className={fieldClass}>
                    Age guidance (optional)
                    <Input
                      maxLength={160}
                      className="mt-2"
                      value={draft.ageGuidance}
                      onChange={(event) => change("ageGuidance", event.target.value)}
                      placeholder="All ages, 18+, or parental guidance"
                    />
                  </label>
                  <label className={`${fieldClass} sm:col-span-2`}>
                    Accessibility information (optional)
                    <textarea
                      maxLength={1000}
                      rows={3}
                      className="mt-2 w-full rounded-md border border-paper/15 bg-void px-3.5 py-3 text-sm leading-relaxed text-paper outline-none focus-visible:border-blue"
                      value={draft.accessibility}
                      onChange={(event) => change("accessibility", event.target.value)}
                      placeholder="Share step-free access, seating, or accommodation information."
                    />
                  </label>
                </>
              ) : null}
              {formStep === 3 ? (
                <>
                  <label className={fieldClass}>
                    Partner name
                    <Input
                      maxLength={160}
                      className="mt-2"
                      value={draft.partnerName}
                      onChange={(event) => change("partnerName", event.target.value)}
                      placeholder="Optional"
                    />
                  </label>
                  <label className={fieldClass}>
                    Partner website
                    <Input
                      type="url"
                      maxLength={2048}
                      className="mt-2"
                      value={draft.partnerUrl}
                      onChange={(event) => change("partnerUrl", event.target.value)}
                      placeholder="https://"
                    />
                  </label>
                  <label className={fieldClass}>
                    Ticketing provider (optional)
                    <Input
                      maxLength={160}
                      className="mt-2"
                      value={draft.ticketProviderName}
                      onChange={(event) => change("ticketProviderName", event.target.value)}
                      placeholder="Partner or ticketing platform"
                    />
                  </label>
                  <label className={fieldClass}>
                    Ticket or RSVP link
                    <Input
                      type="url"
                      maxLength={2048}
                      required={draft.status !== "draft" && draft.ticketStatus === "available"}
                      className="mt-2"
                      value={draft.ticketUrl}
                      onChange={(event) => change("ticketUrl", event.target.value)}
                      placeholder="https://tickets.example/..."
                    />
                  </label>
                  <label className={fieldClass}>
                    Ticket button label
                    <Input
                      maxLength={60}
                      className="mt-2"
                      value={draft.ticketLabel}
                      onChange={(event) => change("ticketLabel", event.target.value)}
                      placeholder="Get tickets or RSVP"
                    />
                  </label>
                </>
              ) : null}
              {formStep === 2 ? (
                <>
                  <label className={`${fieldClass} sm:col-span-2`}>
                    Event cover image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="mt-2 block min-h-11 w-full rounded-md border border-paper/15 bg-void px-3 py-2 text-sm text-paper file:mr-3 file:rounded file:border-0 file:bg-blue/15 file:px-3 file:py-1 file:text-xs file:text-paper"
                      disabled={Boolean(mediaProgress) || saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        void uploadMedia(file, "studioEventCover")
                          .then((reference) => change("coverImageUrl", reference))
                          .catch(() => undefined);
                      }}
                    />
                    <span className="mt-1 block text-[10px] font-normal text-mist">
                      Recommended 16:9, at least 1280 × 720px, maximum 1920 × 1080px. JPEG, PNG, or
                      WebP is converted to WebP. Images under 20 MiB.
                    </span>
                    <Input
                      type="url"
                      maxLength={2048}
                      className="mt-2"
                      value={
                        draft.coverImageUrl.startsWith("catalog-media://")
                          ? ""
                          : draft.coverImageUrl
                      }
                      onChange={(event) => change("coverImageUrl", event.target.value)}
                      placeholder="Or paste an existing public image URL"
                    />
                  </label>
                  <label className={fieldClass}>
                    Cover image description
                    <Input
                      maxLength={200}
                      required={Boolean(draft.coverImageUrl)}
                      className="mt-2"
                      value={draft.coverImageAlt}
                      onChange={(event) => change("coverImageAlt", event.target.value)}
                      placeholder="Describe the image"
                    />
                  </label>
                  <div className="space-y-4 sm:col-span-2">
                    <div>
                      <h3 className="text-sm font-medium text-paper">Event photo gallery</h3>
                      <p className="mt-1 text-[10px] leading-relaxed text-mist">
                        Add up to 12 images. Minimum 800px on the shorter edge; maximum 2560px on
                        the longer edge. Images are converted to WebP.
                      </p>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        className="mt-2 block min-h-11 w-full rounded-md border border-paper/15 bg-void px-3 py-2 text-sm text-paper file:mr-3 file:rounded file:border-0 file:bg-blue/15 file:px-3 file:py-1 file:text-xs file:text-paper"
                        disabled={
                          Boolean(mediaProgress) || saving || draft.galleryImages.length >= 12
                        }
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? []);
                          event.target.value = "";
                          if (draft.galleryImages.length + files.length > 12) {
                            toast.error("An event can have up to 12 gallery images.");
                            return;
                          }
                          void (async () => {
                            for (const file of files) {
                              const reference = await uploadMedia(file, "studioEventGallery");
                              setDraft((current) => ({
                                ...current,
                                galleryImages: [
                                  ...current.galleryImages,
                                  {
                                    url: reference,
                                    alt: file.name.replace(/\.[^.]+$/, "").slice(0, 200),
                                  },
                                ],
                              }));
                            }
                          })().catch(() => undefined);
                        }}
                      />
                    </div>
                    {draft.galleryImages.map((image, index) => {
                      const previewUrl = mediaPreviewUrl(image.url);
                      return (
                        <div
                          key={`${image.url}-${index}`}
                          className="grid gap-3 rounded-lg border border-paper/10 p-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
                        >
                          {previewUrl ? (
                            <img
                              src={previewUrl}
                              alt=""
                              className="aspect-[4/3] w-full rounded object-cover"
                            />
                          ) : (
                            <div className="flex aspect-[4/3] items-center justify-center rounded bg-paper/[0.03] text-[10px] text-mist">
                              Preview unavailable
                            </div>
                          )}
                          <label className={fieldClass}>
                            Image description
                            <Input
                              required
                              maxLength={200}
                              className="mt-2"
                              value={image.alt}
                              onChange={(event) =>
                                setDraft((current) => ({
                                  ...current,
                                  galleryImages: current.galleryImages.map((item, itemIndex) =>
                                    itemIndex === index
                                      ? { ...item, alt: event.target.value }
                                      : item,
                                  ),
                                }))
                              }
                              placeholder="Describe what this photo shows"
                            />
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove gallery image ${index + 1}`}
                            className="min-h-11 min-w-11"
                            onClick={() =>
                              change(
                                "galleryImages",
                                draft.galleryImages.filter((_, itemIndex) => itemIndex !== index),
                              )
                            }
                          >
                            <X className="size-4" aria-hidden="true" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="space-y-4 sm:col-span-2">
                    <div>
                      <h3 className="text-sm font-medium text-paper">Event video (optional)</h3>
                      <p className="mt-1 text-[10px] leading-relaxed text-mist">
                        Up to 3 videos, each no longer than 5 minutes. Recommended maximum 1920 ×
                        1080px and 250 MiB. MP4, MOV, M4V, or WebM is converted to WebM in a
                        supported browser.
                      </p>
                      <input
                        type="file"
                        accept="video/mp4,video/quicktime,video/x-m4v,video/webm"
                        className="mt-2 block min-h-11 w-full rounded-md border border-paper/15 bg-void px-3 py-2 text-sm text-paper file:mr-3 file:rounded file:border-0 file:bg-blue/15 file:px-3 file:py-1 file:text-xs file:text-paper"
                        disabled={Boolean(mediaProgress) || saving || draft.videos.length >= 3}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (!file) return;
                          if (draft.videos.length >= 3) {
                            toast.error("An event can have up to 3 videos.");
                            return;
                          }
                          void uploadMedia(file, "studioEventVideo")
                            .then((reference) =>
                              setDraft((current) => ({
                                ...current,
                                videos: [
                                  ...current.videos,
                                  {
                                    src: reference,
                                    title: file.name.replace(/\.[^.]+$/, "").slice(0, 160),
                                  },
                                ],
                              })),
                            )
                            .catch(() => undefined);
                        }}
                      />
                    </div>
                    {draft.videos.map((video, index) => {
                      const previewUrl = mediaPreviewUrl(video.src);
                      return (
                        <div
                          key={`${video.src}-${index}`}
                          className="rounded-lg border border-paper/10 p-3"
                        >
                          {previewUrl ? (
                            <video
                              controls
                              preload="metadata"
                              className="mb-3 max-h-64 w-full rounded bg-black"
                            >
                              <source src={previewUrl} type="video/webm" />
                            </video>
                          ) : null}
                          <div className="flex items-end gap-3">
                            <label className={`${fieldClass} flex-1`}>
                              Video title
                              <Input
                                required
                                maxLength={160}
                                className="mt-2"
                                value={video.title}
                                onChange={(event) =>
                                  setDraft((current) => ({
                                    ...current,
                                    videos: current.videos.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? { ...item, title: event.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                                placeholder="Describe this video"
                              />
                            </label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove event video ${index + 1}`}
                              className="min-h-11 min-w-11"
                              onClick={() =>
                                change(
                                  "videos",
                                  draft.videos.filter((_, itemIndex) => itemIndex !== index),
                                )
                              }
                            >
                              <X className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {mediaProgress ? (
                    <p className="text-xs text-blue-2 sm:col-span-2" role="status">
                      {mediaProgress}…
                    </p>
                  ) : null}
                </>
              ) : null}
              {formStep === 3 ? (
                <>
                  <label className={fieldClass}>
                    Publication status
                    <select
                      className={`${statusClass} mt-2`}
                      value={draft.status}
                      onChange={(event) =>
                        change("status", event.target.value as StudioEventInput["status"])
                      }
                    >
                      <option value="draft">Draft — hidden from the public</option>
                      <option value="published">Published</option>
                      <option value="postponed">Postponed</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="completed">Completed</option>
                    </select>
                  </label>
                  <label className={fieldClass}>
                    Ticket status
                    <select
                      className={`${statusClass} mt-2`}
                      value={draft.ticketStatus}
                      onChange={(event) =>
                        change(
                          "ticketStatus",
                          event.target.value as StudioEventInput["ticketStatus"],
                        )
                      }
                    >
                      <option value="available">Tickets or RSVP available</option>
                      <option value="not_required">No ticket required</option>
                      <option value="sold_out">Sold out</option>
                      <option value="closed">Registration closed</option>
                    </select>
                  </label>
                  <label className="flex min-h-11 items-center gap-3 text-sm text-paper sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={draft.isFeatured}
                      onChange={(event) => change("isFeatured", event.target.checked)}
                      className="size-4 accent-blue"
                    />
                    Feature this event at the top of Upcoming Events
                  </label>
                </>
              ) : null}
              {saveError ? (
                <p className="text-sm text-red-300 sm:col-span-2" role="alert">
                  {saveError}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                {formStep > 0 ? (
                  <Button
                    type="button"
                    variant="line"
                    className="min-h-11"
                    onClick={() => setFormStep((current) => Math.max(current - 1, 0))}
                    disabled={saving || Boolean(mediaProgress)}
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                    Back
                  </Button>
                ) : null}
                {formStep < EVENT_FORM_STEPS.length - 1 ? (
                  <Button
                    type="button"
                    className="min-h-11"
                    onClick={goToNextStep}
                    disabled={saving || Boolean(mediaProgress)}
                  >
                    Next
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <>
                    <Button
                      type="submit"
                      className="min-h-11"
                      disabled={saving || Boolean(mediaProgress)}
                    >
                      <Save className="size-4" aria-hidden="true" />
                      {saving
                        ? "Saving…"
                        : draft.status === "published"
                          ? "Save and publish"
                          : "Save event"}
                    </Button>
                    <Button
                      type="button"
                      variant="line"
                      className="min-h-11"
                      onClick={closeForm}
                      disabled={saving || Boolean(mediaProgress)}
                    >
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </div>

            <aside
              className="h-fit rounded-xl border border-paper/10 bg-void/55 p-4"
              aria-label="Event preview"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-2">
                Live preview
              </p>
              {coverPreviewUrl ? (
                <img
                  src={coverPreviewUrl}
                  alt={draft.coverImageAlt}
                  className="mt-3 aspect-[16/9] w-full rounded-md object-cover"
                />
              ) : (
                <div className="mt-3 flex aspect-[16/9] items-center justify-center rounded-md bg-paper/[0.03]">
                  <CalendarDays className="size-7 text-blue-2" aria-hidden="true" />
                </div>
              )}
              <h3 className="mt-4 font-serif text-2xl leading-tight text-paper">
                {draft.title || "Event title"}
              </h3>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-blue-2">
                {
                  STUDIO_EVENT_CATEGORIES.find((category) => category.value === draft.category)
                    ?.label
                }
              </p>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                {draft.summary || "A short introduction to the event will appear here."}
              </p>
              {previewDate ? (
                <p className="mt-3 text-xs text-mist">{formatEventDate(previewDate)} EAT</p>
              ) : null}
              {draft.venueName ? <p className="mt-1 text-xs text-mist">{draft.venueName}</p> : null}
              {draft.partnerName ? (
                <p className="mt-3 text-xs text-mist">With {draft.partnerName}</p>
              ) : null}
              {draft.ticketProviderName ? (
                <p className="mt-1 text-xs text-mist">Tickets via {draft.ticketProviderName}</p>
              ) : null}
              <p className="mt-4 rounded-md border border-paper/10 px-3 py-2 text-center text-xs text-mist">
                {draft.status === "draft"
                  ? "Draft · not visible to visitors"
                  : draft.status.charAt(0).toUpperCase() + draft.status.slice(1)}
              </p>
            </aside>
          </form>
        </section>
      ) : null}
    </div>
  );
}

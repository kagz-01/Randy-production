import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowDown, ArrowUp, Eye, RotateCcw, Save, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  homepageContentSchema,
  HOMEPAGE_SECTIONS,
  type HomepageRevision,
  type HomepageSection,
  type HomepageContent,
  type HomepageStoryStep,
} from "@/lib/homepage-content";
import { getCatalogMediaPreviewUrls } from "@/lib/server/catalog";
import {
  getAdminHomepage,
  getHomepageRevisions,
  publishHomepage,
  restoreHomepageRevision,
  saveHomepageDraft,
} from "@/lib/server/homepage";
import { getPublishedCatalog } from "@/lib/server/catalog";
import type { CatalogStory } from "@/lib/catalog-content";
import { catalogMediaUrl } from "@/data/catalog-media";
import { uploadAdminMedia } from "@/lib/admin-media-upload";
import { mediaGuidance, type MediaProgress } from "@/lib/media-preparation";

const DEFAULT_CONTENT: HomepageContent = {
  heroEyebrow: "Randy Production · Film · Events · Branding · Live Production · Nairobi",
  heroTitle: "We build the moments people remember.",
  heroDescription:
    "From weddings and live events to launches and brand films, one team plans the production, builds the room and captures what matters.",
  heroPrimaryLabel: "Book a service",
  heroSecondaryLabel: "Watch a film",
  heroPrimaryDestination: "quick_request",
  heroSecondaryDestination: "film",
  heroWebm: catalogMediaUrl("hero/hero.webm"),
  heroMp4: catalogMediaUrl("hero/hero.mp4"),
  heroPoster: catalogMediaUrl("hero/hero-poster.webp"),
  heroPosterAlt: "Randy Production event film",
  ticker: [
    { value: "Catalog", label: "images" },
    { value: "Films", label: "in the portfolio" },
    { value: "Sound", label: "demonstrations" },
    { value: "Stories", label: "curated" },
  ],
  filmEyebrow: "Film · A story in motion",
  filmTitle: "The room empties. The story keeps moving.",
  filmDescription:
    "One real production shows the finish, pacing and level of integration you can expect: a moment is designed, delivered and carried beyond the live event.",
  filmActionLabel: "Discuss this production",
  filmBrowseLabel: "Browse all films",
  storyEyebrow: "How the work comes together",
  storyTitle: "One brief. Three moments.",
  storyDescription:
    "We connect creative direction, event production and film around what your project needs—so the idea, the room and the story feel like parts of the same experience.",
  steps: [
    {
      moment: "Before",
      title: "First, we find the point of it.",
      body: "A wedding, launch, campaign or live event starts with what you want people to feel or do. We shape the brief before choosing the production.",
      services: ["brand"],
    },
    {
      moment: "In the room",
      title: "Then we make the room work.",
      body: "Stage, sound and styling come together around your guests, your message and the moment—not as disconnected supplier lists.",
      services: ["stage", "sound", "decor"],
    },
    {
      moment: "After",
      title: "The story keeps moving.",
      body: "A film carries the moments worth returning to beyond the room, the event day or the launch itself.",
      services: ["film"],
    },
  ],
  serviceHighlightsTitle: "One crew for every part of the production.",
  serviceHighlightsDescription:
    "Bring in one service or connect the pieces with a single production team.",
  serviceHighlights: [
    {
      service: "film",
      title: "Editorial film",
      description: "Defining moments in motion.",
      actionLabel: "Request film production",
    },
    {
      service: "brand",
      title: "Brand stories",
      description: "Identity that earns attention.",
      actionLabel: "Build a brand story",
    },
    {
      service: "stage",
      title: "Event staging",
      description: "Immersive, polished show sets.",
      actionLabel: "Plan event staging",
    },
    {
      service: "sound",
      title: "Live sound",
      description: "Clean rig, clear mix, lasting impact.",
      actionLabel: "Book live sound",
    },
    {
      service: "decor",
      title: "Styled spaces",
      description: "Rooms people remember.",
      actionLabel: "Style a space",
    },
  ],
  bookingEyebrow: "Choose your next step",
  bookingTitle: "You do not need every detail ready.",
  bookingDescription:
    "Start from the stage you are at. We will help bring the brief, production and story together.",
  bookingPaths: [
    {
      id: "quick_request",
      destination: "quick_request",
      context: "One clear need",
      title: "Book a service",
      description: "Request a shoot, decor, sound, stage, styling or equipment booking.",
      action: "Send a quick request",
    },
    {
      id: "match",
      destination: "match",
      context: "Not sure what fits",
      title: "Help Me Choose",
      description: "Answer a few focused questions to find the right place to start.",
      action: "Find my starting point",
    },
    {
      id: "event_planner",
      destination: "event_planner",
      context: "A larger event",
      title: "Plan the full event",
      description: "Shape the look, production and flow before discussing a complex booking.",
      action: "Plan my event",
    },
  ],
  featuredTitle: "See what each kind of moment can become.",
  featuredDescription: "Explore selected stories from our work.",
  featuredLinkLabel: "Explore all catalog stories",
  featuredStoryIds: ["garden-of-expectation", "live-stage-collection", "red-light-performance"],
  testimonials: [],
  testimonialsTitle: "Words from our clients",
  faqs: [],
  faqTitle: "Frequently asked questions",
  announcement: {
    enabled: false,
    eyebrow: "Studio note",
    title: "",
    description: "",
    actionLabel: "Find out more",
    destination: "quick_request",
  },
  sectionOrder: [...HOMEPAGE_SECTIONS],
  hiddenSections: ["service-highlights"],
  closingTitle: "Let’s make your next one unforgettable.",
  closingPrimaryLabel: "Book a service",
  closingSecondaryLabel: "Browse the work",
  closingPrimaryDestination: "quick_request",
  closingSecondaryDestination: "work",
  siteTitle: "Randy Production",
  siteDescription:
    "Randy Production — multidisciplinary creative agency for media production, events, branding, and live production in Nairobi.",
  socialImage: "",
  socialImageAlt: "Randy Production work and events",
  navLinks: [
    { id: "home", label: "Home", visible: true },
    { id: "work", label: "Our Work", visible: true },
    { id: "updates", label: "Studio Updates", visible: true },
    { id: "book", label: "Book a Service", visible: true },
    { id: "choose", label: "Help Me Choose", visible: true },
    { id: "plan", label: "Plan an Event", visible: true },
  ],
  planToolsLabel: "Plan & Tools",
  footerTagline: "Work people remember.",
  footerDescription:
    "Integrated production for weddings, launches, live events, and brand stories — planned with precision and delivered with care.",
  footerLinks: [
    { id: "home", label: "Home", visible: true },
    { id: "work", label: "Portfolio", visible: true },
    { id: "book", label: "Book a Service", visible: true },
    { id: "plan", label: "Plan an Event", visible: true },
    { id: "studio", label: "Studio", visible: true },
  ],
  locationLabel: "Nairobi · Kenya · Worldwide",
  contactEmail: "",
  contactPhone: "",
  whatsappNumber: "254758567949",
  whatsappTemplates: {
    default:
      "Hello Randy Production, I’d like to discuss a production or event. Could you help with availability and next steps?",
    quickRequest:
      "Hello Randy Production, I’d like to request a quick service. Could you help confirm availability and the next steps?",
    quote:
      "Hello Randy Production, I’d like to discuss a larger event or production. Could you help with availability and a quotation?",
    eventPlanner:
      "Hello Randy Production, I’ve been planning a room and would like your team to help with the production.",
    match:
      "Hello Randy Production, I need help choosing the right production package. Could you guide me?",
    caseStudy:
      "Hello Randy Production, I’m interested in a project similar to the one I’m viewing. Could we discuss availability?",
    eventInfo: "Hello Randy Production, I’d like more information about this upcoming event.",
    portfolio:
      "Hello Randy Production, I’m viewing your work and would like to discuss a similar project.",
    studioUpdates:
      "Hello Randy Production, I’m viewing Studio Updates and would like more information.",
  },
  socialLinks: { instagram: "", facebook: "", tiktok: "", youtube: "", linkedin: "" },
};

export function HomepageCms() {
  const [content, setContent] = useState<HomepageContent>(DEFAULT_CONTENT);
  const [uploadProgress, setUploadProgress] = useState<MediaProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const [revisions, setRevisions] = useState<HomepageRevision[]>([]);
  const [stories, setStories] = useState<CatalogStory[]>([]);
  const [preview, setPreview] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const previewFrame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    void getAdminHomepage()
      .then((homepage) => {
        if (homepage) {
          setContent(homepage.content);
          setHasDraft(homepage.has_draft);
        }
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Homepage content could not be loaded."),
      )
      .finally(() => setLoading(false));
    void getHomepageRevisions()
      .then(setRevisions)
      .catch((cause) => {
        console.error("[homepage-cms] Could not load revision history", cause);
      });
    void getPublishedCatalog()
      .then(setStories)
      .catch((cause) => {
        console.error("[homepage-cms] Could not load published catalog stories", cause);
      });
  }, []);

  const sendPreview = useCallback(() => {
    const frame = previewFrame.current?.contentWindow;
    if (!frame) return;
    const resolveMedia = (url: string) => {
      if (!url.startsWith("catalog-media://")) return url;
      const assetId = url.slice("catalog-media://".length).toLowerCase();
      return previewUrls[assetId] ?? url;
    };
    frame.postMessage(
      {
        type: "randy-homepage-preview",
        content: {
          ...content,
          heroWebm: resolveMedia(content.heroWebm),
          heroMp4: resolveMedia(content.heroMp4),
          heroPoster: resolveMedia(content.heroPoster),
          socialImage: resolveMedia(content.socialImage),
        },
      },
      window.location.origin,
    );
  }, [content, previewUrls]);

  async function togglePreview() {
    if (preview) {
      setPreview(false);
      return;
    }
    setPreviewLoading(true);
    try {
      const mediaReferences = [
        content.heroWebm,
        content.heroMp4,
        content.heroPoster,
        content.socialImage,
      ].filter((url) => url.startsWith("catalog-media://"));
      const assetIds = [
        ...new Set(mediaReferences.map((url) => url.slice("catalog-media://".length))),
      ];
      if (assetIds.length) {
        const urls = await getCatalogMediaPreviewUrls({ data: { assetIds } });
        setPreviewUrls((current) => ({ ...current, ...urls }));
      }
      setPreview(true);
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "The homepage preview could not be prepared.",
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  useEffect(() => {
    if (preview) sendPreview();
  }, [preview, sendPreview]);

  function update<K extends keyof HomepageContent>(key: K, value: HomepageContent[K]) {
    setContent((current) => ({ ...current, [key]: value }));
  }

  function updateStep(index: number, patch: Partial<HomepageStoryStep>) {
    setContent((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) =>
        stepIndex === index ? { ...step, ...patch } : step,
      ),
    }));
  }

  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= content.sectionOrder.length) return;
    const sectionOrder = [...content.sectionOrder];
    [sectionOrder[index], sectionOrder[target]] = [sectionOrder[target], sectionOrder[index]];
    update("sectionOrder", sectionOrder);
  }

  function moveNavigationLink(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= content.navLinks.length) return;
    const navLinks = [...content.navLinks];
    [navLinks[index], navLinks[target]] = [navLinks[target], navLinks[index]];
    update("navLinks", navLinks);
  }

  function toggleSection(section: HomepageSection) {
    const hiddenSections = content.hiddenSections.includes(section)
      ? content.hiddenSections.filter((item) => item !== section)
      : [...content.hiddenSections, section];
    if (HOMEPAGE_SECTIONS.length - hiddenSections.length < 1) {
      setError("Keep at least one homepage section visible.");
      return;
    }
    update("hiddenSections", hiddenSections);
  }

  async function uploadMedia(field: "heroWebm" | "heroPoster" | "socialImage", file: File) {
    setSaving(true);
    try {
      const purpose =
        field === "heroWebm"
          ? "homepageHeroVideo"
          : field === "heroPoster"
            ? "homepageHeroPoster"
            : "homepageSocialImage";
      const reference = await uploadAdminMedia(file, purpose, setUploadProgress);
      update(field, reference);
      const assetId = reference.slice("catalog-media://".length);
      const previews = await getCatalogMediaPreviewUrls({ data: { assetIds: [assetId] } });
      setPreviewUrls((current) => ({ ...current, ...previews }));
      toast.success("Media converted and verified in private staging.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The media could not be uploaded.");
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  }

  function handleUpload(
    field: "heroWebm" | "heroPoster" | "socialImage",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void uploadMedia(field, file);
  }

  async function saveDraft() {
    setSaving(true);
    setError(null);
    try {
      const parsed = homepageContentSchema.parse(content);
      await saveHomepageDraft({ data: { content: parsed } });
      setHasDraft(true);
      toast.success("Homepage draft saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The homepage draft could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setSaving(true);
    setError(null);
    try {
      await saveHomepageDraft({ data: { content: homepageContentSchema.parse(content) } });
      const published = await publishHomepage();
      setContent(published.content);
      setHasDraft(false);
      setPreviewUrls({});
      toast.success("Homepage published.");
      try {
        setRevisions(await getHomepageRevisions());
      } catch (cause) {
        console.error("[homepage-cms] Published homepage, but could not refresh revisions", cause);
        setError("The homepage was published, but version history could not be refreshed.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The homepage could not be published.");
    } finally {
      setSaving(false);
    }
  }

  async function restoreRevision(revision: HomepageRevision) {
    setSaving(true);
    setError(null);
    try {
      const restored = await restoreHomepageRevision({ data: { revisionId: revision.id } });
      setContent(restored.content);
      setHasDraft(true);
      setPreviewUrls({});
      toast.success("Previous version restored as a draft. Review it before publishing.");
      try {
        setRevisions(await getHomepageRevisions());
      } catch (cause) {
        console.error(
          "[homepage-cms] Restored version, but could not refresh revision history",
          cause,
        );
        setError("The previous version was restored, but version history could not be refreshed.");
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The previous version could not be restored.",
      );
    } finally {
      setSaving(false);
    }
  }

  const fieldClass =
    "min-h-11 w-full rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 md:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-paper/10 pb-5">
        <div>
          <p className="eyebrow text-blue-2">Website content</p>
          <h1 className="mt-2 text-3xl font-semibold">Homepage CMS</h1>
          <p className="mt-2 text-sm text-mist">
            Manage sections, media, site identity, links, contact details and publish versions.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="line"
            className="min-h-11"
            disabled={saving || previewLoading}
            onClick={() => void togglePreview()}
          >
            <Eye className="size-4" />{" "}
            {preview ? "Hide preview" : previewLoading ? "Preparing…" : "Preview"}
          </Button>
          <Button
            variant="line"
            className="min-h-11"
            disabled={saving}
            onClick={() => void saveDraft()}
          >
            <Save className="size-4" /> Save draft
          </Button>
          <Button
            variant="primary"
            className="min-h-11"
            disabled={saving}
            onClick={() => void publish()}
          >
            <Send className="size-4" /> Publish
          </Button>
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
        <p className="py-8 text-sm text-mist">Loading homepage…</p>
      ) : (
        <div className="grid gap-5">
          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Page sections</h2>
            <p className="mt-1 text-sm text-mist">
              Reorder sections and hide them without deleting their content.
            </p>
            <ol className="mt-4 grid gap-2">
              {content.sectionOrder.map((section, index) => (
                <li
                  key={section}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-paper/10 p-2.5"
                >
                  <span className="min-w-32 flex-1 text-sm font-medium capitalize text-paper">
                    {section.replaceAll("-", " ")}
                  </span>
                  <Button
                    variant="line"
                    className="min-h-10"
                    disabled={saving || index === 0}
                    aria-label={`Move ${section} up`}
                    onClick={() => moveSection(index, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    variant="line"
                    className="min-h-10"
                    disabled={saving || index === content.sectionOrder.length - 1}
                    aria-label={`Move ${section} down`}
                    onClick={() => moveSection(index, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <label className="inline-flex min-h-10 items-center gap-2 px-2 text-sm text-mist">
                    <input
                      type="checkbox"
                      checked={!content.hiddenSections.includes(section)}
                      onChange={() => toggleSection(section)}
                    />
                    Visible
                  </label>
                </li>
              ))}
            </ol>
          </section>

          {preview ? (
            <section className="rounded-xl border border-blue-2/30 bg-ink/80 p-4 md:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl">Draft preview</h2>
                  <p className="mt-1 text-xs text-mist">
                    Previewing edited copy and section order. This does not publish changes.
                  </p>
                </div>
                <Button
                  variant="line"
                  className="min-h-10"
                  onClick={() => setMobilePreview((current) => !current)}
                >
                  {mobilePreview ? "Desktop view" : "Mobile view"}
                </Button>
              </div>
              <div className="overflow-auto rounded-xl border border-paper/10 bg-void p-2">
                <iframe
                  ref={previewFrame}
                  title="Homepage draft preview"
                  src="/"
                  onLoad={sendPreview}
                  className="mx-auto block rounded-lg bg-void"
                  style={{ width: mobilePreview ? "390px" : "100%", minHeight: "75vh" }}
                />
              </div>
            </section>
          ) : null}

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Hero</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {(
                [
                  ["heroEyebrow", "Eyebrow"],
                  ["heroTitle", "Headline"],
                  ["heroPrimaryLabel", "Primary CTA"],
                  ["heroSecondaryLabel", "Secondary CTA"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  <input
                    className={fieldClass}
                    value={content[key]}
                    onChange={(event) => update(key, event.target.value)}
                  />
                </label>
              ))}
              {(
                [
                  ["heroPrimaryDestination", "Primary CTA destination"],
                  ["heroSecondaryDestination", "Secondary CTA destination"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  <select
                    className={fieldClass}
                    value={content[key]}
                    onChange={(event) =>
                      update(key, event.target.value as HomepageContent[typeof key])
                    }
                  >
                    <option value="quick_request">Quick service request</option>
                    <option value="match">Help Me Choose</option>
                    <option value="event_planner">Event planner</option>
                    <option value="work">Portfolio</option>
                    <option value="film">Featured film section</option>
                  </select>
                </label>
              ))}
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Hero description
                <textarea
                  className={`${fieldClass} min-h-24 py-2`}
                  value={content.heroDescription}
                  onChange={(event) => update("heroDescription", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Poster image description (alt text)
                <input
                  className={fieldClass}
                  value={content.heroPosterAlt}
                  onChange={(event) => update("heroPosterAlt", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Hero video (stored as WebM)
                <input
                  className={fieldClass}
                  value={content.heroWebm}
                  onChange={(event) => update("heroWebm", event.target.value)}
                />
                <span className="text-xs leading-relaxed text-mist">
                  {mediaGuidance("homepageHeroVideo")}
                </span>
                <span className="inline-flex">
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-paper/15 px-3 text-xs text-paper">
                    <Upload className="size-3.5" /> Upload and convert
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
                      disabled={saving}
                      className="sr-only"
                      onChange={(event) => handleUpload("heroWebm", event)}
                    />
                  </label>
                </span>
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                MP4 fallback URL (legacy media only)
                <input
                  className={fieldClass}
                  value={content.heroMp4}
                  onChange={(event) => update("heroMp4", event.target.value)}
                />
                <span className="text-xs leading-relaxed text-mist">
                  New video uploads are converted to WebM; keep this only for an existing MP4
                  fallback.
                </span>
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Poster image (stored as WebP)
                <input
                  className={fieldClass}
                  value={content.heroPoster}
                  onChange={(event) => update("heroPoster", event.target.value)}
                />
                <span className="text-xs leading-relaxed text-mist">
                  {mediaGuidance("homepageHeroPoster")}
                </span>
                <span className="inline-flex">
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-paper/15 px-3 text-xs text-paper">
                    <Upload className="size-3.5" /> Upload and convert
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={saving}
                      className="sr-only"
                      onChange={(event) => handleUpload("heroPoster", event)}
                    />
                  </label>
                </span>
              </label>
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
              {content.heroPoster.startsWith("catalog-media://") &&
              previewUrls[content.heroPoster.slice("catalog-media://".length).toLowerCase()] ? (
                <img
                  src={
                    previewUrls[content.heroPoster.slice("catalog-media://".length).toLowerCase()]
                  }
                  alt={content.heroPosterAlt}
                  className="max-h-56 rounded-lg border border-paper/10 object-cover md:col-span-2"
                />
              ) : null}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Trust strip</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {content.ticker.map((item, index) => (
                <div key={index} className="grid grid-cols-[0.7fr_1fr] gap-2">
                  <input
                    aria-label={`Trust value ${index + 1}`}
                    className={fieldClass}
                    value={item.value}
                    onChange={(event) =>
                      update(
                        "ticker",
                        content.ticker.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, value: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                  <input
                    aria-label={`Trust label ${index + 1}`}
                    className={fieldClass}
                    value={item.label}
                    onChange={(event) =>
                      update(
                        "ticker",
                        content.ticker.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, label: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                  <Button
                    variant="line"
                    className="min-h-10"
                    aria-label={`Remove trust item ${index + 1}`}
                    disabled={content.ticker.length <= 1}
                    onClick={() =>
                      update(
                        "ticker",
                        content.ticker.filter((_, entryIndex) => entryIndex !== index),
                      )
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                variant="line"
                className="min-h-10 w-fit"
                disabled={content.ticker.length >= 12}
                onClick={() =>
                  update("ticker", [...content.ticker, { value: "New", label: "trust point" }])
                }
              >
                Add trust item
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Featured film copy</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {(
                [
                  ["filmEyebrow", "Eyebrow"],
                  ["filmTitle", "Heading"],
                  ["filmActionLabel", "Primary link label"],
                  ["filmBrowseLabel", "Browse link label"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  <input
                    className={fieldClass}
                    value={content[key]}
                    onChange={(event) => update(key, event.target.value)}
                  />
                </label>
              ))}
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Description
                <textarea
                  className={`${fieldClass} min-h-20 py-2`}
                  value={content.filmDescription}
                  onChange={(event) => update("filmDescription", event.target.value)}
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Story journey</h2>
            <div className="mt-4 grid gap-4">
              {(["storyEyebrow", "storyTitle", "storyDescription"] as const).map((key) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {key === "storyEyebrow"
                    ? "Eyebrow"
                    : key === "storyTitle"
                      ? "Heading"
                      : "Description"}
                  {key === "storyDescription" ? (
                    <textarea
                      className={`${fieldClass} min-h-24 py-2`}
                      value={content[key]}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  ) : (
                    <input
                      className={fieldClass}
                      value={content[key]}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  )}
                </label>
              ))}
              {content.steps.map((step, index) => (
                <fieldset
                  key={index}
                  className="grid gap-3 rounded-lg border border-paper/10 p-3 md:grid-cols-2"
                >
                  <legend className="px-1 text-xs uppercase tracking-[0.16em] text-blue-2">
                    Moment {index + 1}
                  </legend>
                  <input
                    aria-label={`Moment ${index + 1} label`}
                    className={fieldClass}
                    value={step.moment}
                    onChange={(event) => updateStep(index, { moment: event.target.value })}
                  />
                  <input
                    aria-label={`Moment ${index + 1} title`}
                    className={fieldClass}
                    value={step.title}
                    onChange={(event) => updateStep(index, { title: event.target.value })}
                  />
                  <textarea
                    aria-label={`Moment ${index + 1} body`}
                    className={`${fieldClass} min-h-24 py-2 md:col-span-2`}
                    value={step.body}
                    onChange={(event) => updateStep(index, { body: event.target.value })}
                  />
                  <div className="flex flex-wrap gap-3 md:col-span-2">
                    {(
                      [
                        ["film", "Film"],
                        ["brand", "Brand"],
                        ["stage", "Stage"],
                        ["sound", "Sound"],
                        ["decor", "Decor"],
                      ] as const
                    ).map(([service, label]) => (
                      <label
                        key={service}
                        className="inline-flex min-h-10 items-center gap-2 text-sm text-mist"
                      >
                        <input
                          type="checkbox"
                          checked={step.services.includes(service)}
                          disabled={!step.services.includes(service) && step.services.length >= 3}
                          onChange={(event) =>
                            updateStep(index, {
                              services: event.target.checked
                                ? [...step.services, service]
                                : step.services.filter((item) => item !== service),
                            })
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  <Button
                    variant="line"
                    className="min-h-10 w-fit"
                    disabled={content.steps.length <= 1}
                    onClick={() =>
                      update(
                        "steps",
                        content.steps.filter((_, stepIndex) => stepIndex !== index),
                      )
                    }
                  >
                    Remove moment
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="line"
                className="min-h-10 w-fit"
                disabled={content.steps.length >= 6}
                onClick={() =>
                  update("steps", [
                    ...content.steps,
                    {
                      moment: "New moment",
                      title: "Add a heading",
                      body: "Describe this part of the production.",
                      services: [],
                    },
                  ])
                }
              >
                Add story moment
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Service highlights</h2>
            <p className="mt-1 text-sm text-mist">
              Enable the section in Page sections when it is ready to go live.
            </p>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1.5 text-sm text-mist">
                Section heading
                <input
                  className={fieldClass}
                  value={content.serviceHighlightsTitle}
                  onChange={(event) => update("serviceHighlightsTitle", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Section description
                <textarea
                  className={`${fieldClass} min-h-20 py-2`}
                  value={content.serviceHighlightsDescription}
                  onChange={(event) => update("serviceHighlightsDescription", event.target.value)}
                />
              </label>
              {content.serviceHighlights.map((item, index) => (
                <fieldset
                  key={`${item.service}-${index}`}
                  className="grid gap-3 rounded-lg border border-paper/10 p-3 md:grid-cols-2"
                >
                  <legend className="px-1 text-xs uppercase tracking-[0.16em] text-blue-2">
                    Service {index + 1}
                  </legend>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Service
                    <select
                      className={fieldClass}
                      value={item.service}
                      onChange={(event) =>
                        update(
                          "serviceHighlights",
                          content.serviceHighlights.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, service: event.target.value as typeof item.service }
                              : entry,
                          ),
                        )
                      }
                    >
                      <option value="film">Film</option>
                      <option value="brand">Brand</option>
                      <option value="stage">Stage</option>
                      <option value="sound">Sound</option>
                      <option value="decor">Decor</option>
                    </select>
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Title
                    <input
                      className={fieldClass}
                      value={item.title}
                      onChange={(event) =>
                        update(
                          "serviceHighlights",
                          content.serviceHighlights.map((entry, entryIndex) =>
                            entryIndex === index ? { ...entry, title: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Description
                    <textarea
                      className={`${fieldClass} min-h-20 py-2`}
                      value={item.description}
                      onChange={(event) =>
                        update(
                          "serviceHighlights",
                          content.serviceHighlights.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, description: event.target.value }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Action label
                    <input
                      className={fieldClass}
                      value={item.actionLabel}
                      onChange={(event) =>
                        update(
                          "serviceHighlights",
                          content.serviceHighlights.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, actionLabel: event.target.value }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <Button
                    variant="line"
                    className="min-h-10 w-fit"
                    disabled={content.serviceHighlights.length <= 1}
                    onClick={() =>
                      update(
                        "serviceHighlights",
                        content.serviceHighlights.filter((_, entryIndex) => entryIndex !== index),
                      )
                    }
                  >
                    Remove service
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="line"
                className="min-h-10 w-fit"
                disabled={content.serviceHighlights.length >= 8}
                onClick={() =>
                  update("serviceHighlights", [
                    ...content.serviceHighlights,
                    {
                      service: "film",
                      title: "New service",
                      description: "Describe this service.",
                      actionLabel: "Find out more",
                    },
                  ])
                }
              >
                Add service highlight
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Booking paths</h2>
            <div className="mt-4 grid gap-4">
              {(["bookingEyebrow", "bookingTitle", "bookingDescription"] as const).map((key) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {key === "bookingEyebrow"
                    ? "Eyebrow"
                    : key === "bookingTitle"
                      ? "Heading"
                      : "Description"}
                  {key === "bookingDescription" ? (
                    <textarea
                      className={`${fieldClass} min-h-20 py-2`}
                      value={content[key]}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  ) : (
                    <input
                      className={fieldClass}
                      value={content[key]}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  )}
                </label>
              ))}
              {content.bookingPaths.map((path, index) => (
                <fieldset
                  key={path.id}
                  className="grid gap-3 rounded-lg border border-paper/10 p-3 md:grid-cols-2"
                >
                  <legend className="px-1 text-xs uppercase tracking-[0.16em] text-blue-2">
                    Path {index + 1}
                  </legend>
                  {(
                    [
                      ["context", "Context"],
                      ["title", "Title"],
                      ["description", "Description"],
                      ["action", "Action label"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="grid gap-1.5 text-sm text-mist">
                      {label}
                      {key === "description" ? (
                        <textarea
                          className={`${fieldClass} min-h-20 py-2`}
                          value={path[key]}
                          onChange={(event) =>
                            update(
                              "bookingPaths",
                              content.bookingPaths.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, [key]: event.target.value } : item,
                              ),
                            )
                          }
                        />
                      ) : (
                        <input
                          className={fieldClass}
                          value={path[key]}
                          onChange={(event) =>
                            update(
                              "bookingPaths",
                              content.bookingPaths.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, [key]: event.target.value } : item,
                              ),
                            )
                          }
                        />
                      )}
                    </label>
                  ))}
                  <label className="grid gap-1.5 text-sm text-mist">
                    Destination
                    <select
                      className={fieldClass}
                      value={path.destination}
                      onChange={(event) =>
                        update(
                          "bookingPaths",
                          content.bookingPaths.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  destination: event.target.value as typeof item.destination,
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      <option value="quick_request">Quick service request</option>
                      <option value="match">Help Me Choose</option>
                      <option value="event_planner">Event planner</option>
                      <option value="work">Portfolio</option>
                      <option value="film">Featured film section</option>
                    </select>
                  </label>
                </fieldset>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Featured work</h2>
            <div className="mt-4 grid gap-4">
              <label className="grid gap-1.5 text-sm text-mist">
                Section heading
                <input
                  className={fieldClass}
                  value={content.featuredTitle}
                  onChange={(event) => update("featuredTitle", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Section description
                <textarea
                  className={`${fieldClass} min-h-20 py-2`}
                  value={content.featuredDescription}
                  onChange={(event) => update("featuredDescription", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Portfolio link label
                <input
                  className={fieldClass}
                  value={content.featuredLinkLabel}
                  onChange={(event) => update("featuredLinkLabel", event.target.value)}
                />
              </label>
              <p className="text-sm text-mist">
                Choose up to three published catalog stories and order them below.
              </p>
              {stories.map((story) => {
                const selected = content.featuredStoryIds.includes(story.id);
                return (
                  <label
                    key={story.id}
                    className="flex min-h-12 items-center gap-3 rounded-lg border border-paper/10 p-2 text-sm text-paper"
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={
                        (!selected && content.featuredStoryIds.length >= 3) ||
                        (selected && content.featuredStoryIds.length <= 1)
                      }
                      onChange={() =>
                        update(
                          "featuredStoryIds",
                          selected
                            ? content.featuredStoryIds.filter((id) => id !== story.id)
                            : [...content.featuredStoryIds, story.id],
                        )
                      }
                    />
                    {story.title} <span className="text-xs text-mist">· {story.event}</span>
                  </label>
                );
              })}
              {content.featuredStoryIds.map((id, index) => (
                <div
                  key={id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-paper/10 p-2 text-sm text-paper"
                >
                  <span>
                    {index + 1}. {stories.find((story) => story.id === id)?.title ?? id}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="line"
                      className="min-h-10"
                      disabled={index === 0}
                      aria-label={`Move featured story ${index + 1} up`}
                      onClick={() => {
                        const next = [...content.featuredStoryIds];
                        [next[index - 1], next[index]] = [next[index], next[index - 1]];
                        update("featuredStoryIds", next);
                      }}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      variant="line"
                      className="min-h-10"
                      disabled={index === content.featuredStoryIds.length - 1}
                      aria-label={`Move featured story ${index + 1} down`}
                      onClick={() => {
                        const next = [...content.featuredStoryIds];
                        [next[index + 1], next[index]] = [next[index], next[index + 1]];
                        update("featuredStoryIds", next);
                      }}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Testimonials</h2>
            <label className="mt-4 grid gap-1.5 text-sm text-mist">
              Section heading
              <input
                className={fieldClass}
                value={content.testimonialsTitle}
                onChange={(event) => update("testimonialsTitle", event.target.value)}
              />
            </label>
            <div className="mt-4 grid gap-3">
              {content.testimonials.map((item, index) => (
                <fieldset key={index} className="grid gap-3 rounded-lg border border-paper/10 p-3">
                  <legend className="px-1 text-xs uppercase tracking-[0.16em] text-blue-2">
                    Testimonial {index + 1}
                  </legend>
                  <textarea
                    aria-label={`Testimonial ${index + 1} quote`}
                    className={`${fieldClass} min-h-24 py-2`}
                    value={item.quote}
                    onChange={(event) =>
                      update(
                        "testimonials",
                        content.testimonials.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, quote: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                  <div className="grid gap-3 md:grid-cols-2">
                    <input
                      aria-label={`Testimonial ${index + 1} name`}
                      className={fieldClass}
                      value={item.name}
                      onChange={(event) =>
                        update(
                          "testimonials",
                          content.testimonials.map((entry, entryIndex) =>
                            entryIndex === index ? { ...entry, name: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                    <input
                      aria-label={`Testimonial ${index + 1} attribution`}
                      className={fieldClass}
                      placeholder="Client / project"
                      value={item.attribution}
                      onChange={(event) =>
                        update(
                          "testimonials",
                          content.testimonials.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, attribution: event.target.value }
                              : entry,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    variant="line"
                    className="min-h-10 w-fit"
                    onClick={() =>
                      update(
                        "testimonials",
                        content.testimonials.filter((_, entryIndex) => entryIndex !== index),
                      )
                    }
                  >
                    Remove testimonial
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="line"
                className="min-h-10 w-fit"
                disabled={content.testimonials.length >= 8}
                onClick={() =>
                  update("testimonials", [
                    ...content.testimonials,
                    { quote: "", name: "", attribution: "" },
                  ])
                }
              >
                Add testimonial
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Frequently asked questions</h2>
            <label className="mt-4 grid gap-1.5 text-sm text-mist">
              Section heading
              <input
                className={fieldClass}
                value={content.faqTitle}
                onChange={(event) => update("faqTitle", event.target.value)}
              />
            </label>
            <div className="mt-4 grid gap-3">
              {content.faqs.map((item, index) => (
                <fieldset key={index} className="grid gap-3 rounded-lg border border-paper/10 p-3">
                  <legend className="px-1 text-xs uppercase tracking-[0.16em] text-blue-2">
                    Question {index + 1}
                  </legend>
                  <input
                    aria-label={`FAQ ${index + 1} question`}
                    className={fieldClass}
                    value={item.question}
                    onChange={(event) =>
                      update(
                        "faqs",
                        content.faqs.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, question: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                  <textarea
                    aria-label={`FAQ ${index + 1} answer`}
                    className={`${fieldClass} min-h-24 py-2`}
                    value={item.answer}
                    onChange={(event) =>
                      update(
                        "faqs",
                        content.faqs.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, answer: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                  <Button
                    variant="line"
                    className="min-h-10 w-fit"
                    onClick={() =>
                      update(
                        "faqs",
                        content.faqs.filter((_, entryIndex) => entryIndex !== index),
                      )
                    }
                  >
                    Remove question
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="line"
                className="min-h-10 w-fit"
                disabled={content.faqs.length >= 12}
                onClick={() => update("faqs", [...content.faqs, { question: "", answer: "" }])}
              >
                Add question
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Announcement or seasonal promotion</h2>
            <label className="mt-4 flex min-h-11 items-center gap-2 text-sm text-mist">
              <input
                type="checkbox"
                checked={content.announcement.enabled}
                onChange={(event) =>
                  update("announcement", { ...content.announcement, enabled: event.target.checked })
                }
              />
              Show this announcement
            </label>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {(
                [
                  ["eyebrow", "Eyebrow"],
                  ["title", "Title"],
                  ["description", "Description"],
                  ["actionLabel", "Action label"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  {key === "description" ? (
                    <textarea
                      className={`${fieldClass} min-h-20 py-2`}
                      value={content.announcement[key]}
                      onChange={(event) =>
                        update("announcement", {
                          ...content.announcement,
                          [key]: event.target.value,
                        })
                      }
                    />
                  ) : (
                    <input
                      className={fieldClass}
                      value={content.announcement[key]}
                      onChange={(event) =>
                        update("announcement", {
                          ...content.announcement,
                          [key]: event.target.value,
                        })
                      }
                    />
                  )}
                </label>
              ))}
              <label className="grid gap-1.5 text-sm text-mist">
                Destination
                <select
                  className={fieldClass}
                  value={content.announcement.destination}
                  onChange={(event) =>
                    update("announcement", {
                      ...content.announcement,
                      destination: event.target.value as typeof content.announcement.destination,
                    })
                  }
                >
                  <option value="quick_request">Quick service request</option>
                  <option value="match">Help Me Choose</option>
                  <option value="event_planner">Event planner</option>
                  <option value="work">Portfolio</option>
                  <option value="film">Featured film section</option>
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Site-wide identity and search preview</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {(
                [
                  ["siteTitle", "Browser / search title"],
                  ["siteDescription", "Search description"],
                  ["footerTagline", "Footer tagline"],
                  ["locationLabel", "Location line"],
                  ["contactEmail", "Public contact email"],
                  ["contactPhone", "Public contact phone"],
                  ["whatsappNumber", "WhatsApp number (international digits only)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  <input
                    className={fieldClass}
                    value={content[key]}
                    onChange={(event) => update(key, event.target.value)}
                  />
                </label>
              ))}
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Footer description
                <textarea
                  className={`${fieldClass} min-h-20 py-2`}
                  value={content.footerDescription}
                  onChange={(event) => update("footerDescription", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Social sharing image URL
                <input
                  className={fieldClass}
                  value={content.socialImage}
                  onChange={(event) => update("socialImage", event.target.value)}
                />
                <label className="inline-flex min-h-10 w-fit cursor-pointer items-center gap-2 rounded-lg border border-paper/15 px-3 text-xs text-paper">
                  <Upload className="size-3.5" /> Upload image
                  <span className="block text-xs leading-relaxed text-mist">
                    {mediaGuidance("homepageSocialImage")}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={saving}
                    className="sr-only"
                    onChange={(event) => handleUpload("socialImage", event)}
                  />
                </label>
              </label>
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Social sharing image description
                <input
                  className={fieldClass}
                  value={content.socialImageAlt}
                  onChange={(event) => update("socialImageAlt", event.target.value)}
                />
              </label>
              {(["instagram", "facebook", "tiktok", "youtube", "linkedin"] as const).map((key) => (
                <label key={key} className="grid gap-1.5 text-sm capitalize text-mist">
                  {key} URL
                  <input
                    type="url"
                    className={fieldClass}
                    value={content.socialLinks[key]}
                    onChange={(event) =>
                      update("socialLinks", { ...content.socialLinks, [key]: event.target.value })
                    }
                  />
                </label>
              ))}
              <div className="grid gap-3 md:col-span-2">
                <h3 className="font-serif text-lg text-paper">WhatsApp message templates</h3>
                {(
                  [
                    ["default", "Other pages"],
                    ["quickRequest", "Quick service request"],
                    ["quote", "Larger event quote"],
                    ["eventPlanner", "Event planner"],
                    ["match", "Help Me Choose"],
                    ["caseStudy", "Case study"],
                    ["eventInfo", "Event information"],
                    ["portfolio", "Portfolio"],
                    ["studioUpdates", "Studio Updates"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="grid gap-1.5 text-sm text-mist">
                    {label}
                    <textarea
                      className={`${fieldClass} min-h-20 py-2`}
                      value={content.whatsappTemplates[key]}
                      onChange={(event) =>
                        update("whatsappTemplates", {
                          ...content.whatsappTemplates,
                          [key]: event.target.value,
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Navigation and footer links</h2>
            <p className="mt-1 text-sm text-mist">
              Edit labels and visibility. Destinations stay on approved site pages.
            </p>
            <label className="mt-4 grid gap-1.5 text-sm text-mist">
              Planning menu label
              <input
                className={fieldClass}
                value={content.planToolsLabel}
                onChange={(event) => update("planToolsLabel", event.target.value)}
              />
            </label>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {content.navLinks.map((item, index) => (
                <fieldset
                  key={item.id}
                  className="grid grid-cols-[1fr_auto] items-end gap-2 rounded-lg border border-paper/10 p-3"
                >
                  <label className="grid gap-1.5 text-sm capitalize text-mist">
                    {item.id.replaceAll("_", " ")}
                    <input
                      className={fieldClass}
                      value={item.label}
                      onChange={(event) =>
                        update(
                          "navLinks",
                          content.navLinks.map((link, linkIndex) =>
                            linkIndex === index ? { ...link, label: event.target.value } : link,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="inline-flex min-h-11 items-center gap-2 text-sm text-mist">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(event) =>
                        update(
                          "navLinks",
                          content.navLinks.map((link, linkIndex) =>
                            linkIndex === index ? { ...link, visible: event.target.checked } : link,
                          ),
                        )
                      }
                    />
                    Show
                  </label>
                  <div className="col-span-2 flex gap-2">
                    <Button
                      variant="line"
                      className="min-h-10"
                      disabled={index === 0}
                      aria-label={`Move ${item.label} up`}
                      onClick={() => moveNavigationLink(index, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      variant="line"
                      className="min-h-10"
                      disabled={index === content.navLinks.length - 1}
                      aria-label={`Move ${item.label} down`}
                      onClick={() => moveNavigationLink(index, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                  </div>
                </fieldset>
              ))}
              {content.footerLinks.map((item, index) => (
                <fieldset
                  key={item.id}
                  className="grid grid-cols-[1fr_auto] items-end gap-2 rounded-lg border border-paper/10 p-3"
                >
                  <label className="grid gap-1.5 text-sm capitalize text-mist">
                    Footer · {item.id}
                    <input
                      className={fieldClass}
                      value={item.label}
                      onChange={(event) =>
                        update(
                          "footerLinks",
                          content.footerLinks.map((link, linkIndex) =>
                            linkIndex === index ? { ...link, label: event.target.value } : link,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="inline-flex min-h-11 items-center gap-2 text-sm text-mist">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(event) =>
                        update(
                          "footerLinks",
                          content.footerLinks.map((link, linkIndex) =>
                            linkIndex === index ? { ...link, visible: event.target.checked } : link,
                          ),
                        )
                      }
                    />
                    Show
                  </label>
                </fieldset>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Closing CTA</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Heading
                <input
                  className={fieldClass}
                  value={content.closingTitle}
                  onChange={(event) => update("closingTitle", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Primary CTA
                <input
                  className={fieldClass}
                  value={content.closingPrimaryLabel}
                  onChange={(event) => update("closingPrimaryLabel", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Secondary CTA
                <input
                  className={fieldClass}
                  value={content.closingSecondaryLabel}
                  onChange={(event) => update("closingSecondaryLabel", event.target.value)}
                />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Primary destination
                <select
                  className={fieldClass}
                  value={content.closingPrimaryDestination}
                  onChange={(event) =>
                    update(
                      "closingPrimaryDestination",
                      event.target.value as HomepageContent["closingPrimaryDestination"],
                    )
                  }
                >
                  <option value="quick_request">Quick service request</option>
                  <option value="match">Help Me Choose</option>
                  <option value="event_planner">Event planner</option>
                  <option value="work">Portfolio</option>
                  <option value="film">Featured film section</option>
                </select>
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Secondary destination
                <select
                  className={fieldClass}
                  value={content.closingSecondaryDestination}
                  onChange={(event) =>
                    update(
                      "closingSecondaryDestination",
                      event.target.value as HomepageContent["closingSecondaryDestination"],
                    )
                  }
                >
                  <option value="quick_request">Quick service request</option>
                  <option value="match">Help Me Choose</option>
                  <option value="event_planner">Event planner</option>
                  <option value="work">Portfolio</option>
                  <option value="film">Featured film section</option>
                </select>
              </label>
            </div>
          </section>
          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Published versions</h2>
            <p className="mt-1 text-sm text-mist">
              Restoring a version creates a draft; review and publish it when ready.
            </p>
            <ol className="mt-4 grid gap-2">
              {revisions.map((revision) => (
                <li
                  key={revision.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-paper/10 p-3"
                >
                  <span className="text-sm text-paper">
                    {new Date(revision.created_at).toLocaleString()} · {revision.content.siteTitle}
                  </span>
                  <Button
                    variant="line"
                    className="min-h-10"
                    disabled={saving}
                    onClick={() => void restoreRevision(revision)}
                  >
                    <RotateCcw className="size-4" /> Restore as draft
                  </Button>
                </li>
              ))}
              {!revisions.length ? (
                <li className="text-sm text-mist">
                  Published versions will appear here after the next update.
                </li>
              ) : null}
            </ol>
          </section>
          {hasDraft ? (
            <p className="text-xs text-blue-2">An unpublished homepage draft is saved.</p>
          ) : null}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState, type ChangeEvent } from "react";
import { Save, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  homepageContentSchema,
  type HomepageContent,
  type HomepageStoryStep,
} from "@/lib/homepage-content";
import {
  completeCatalogMediaUpload,
  createCatalogMediaUpload,
  getCatalogMediaPreviewUrls,
} from "@/lib/server/catalog";
import { getAdminHomepage, publishHomepage, saveHomepageDraft } from "@/lib/server/homepage";
import { catalogMediaUrl } from "@/data/catalog-media";

const DEFAULT_CONTENT: HomepageContent = {
  heroEyebrow: "Randy Production · Film · Events · Branding · Live Production · Nairobi",
  heroTitle: "We build the moments people remember.",
  heroDescription:
    "From weddings and live events to launches and brand films, one team plans the production, builds the room and captures what matters.",
  heroPrimaryLabel: "Discuss your event",
  heroSecondaryLabel: "Watch a film",
  heroWebm: catalogMediaUrl("hero/hero.webm"),
  heroMp4: catalogMediaUrl("hero/hero.mp4"),
  heroPoster: catalogMediaUrl("hero/hero-poster.webp"),
  ticker: [
    { value: "Catalog", label: "images" },
    { value: "Films", label: "in the portfolio" },
    { value: "Sound", label: "demonstrations" },
    { value: "Stories", label: "curated" },
  ],
  storyEyebrow: "How the work comes together",
  storyTitle: "One brief. Three moments.",
  storyDescription:
    "We connect creative direction, event production and film around what your project needs—so the idea, the room and the story feel like parts of the same experience.",
  steps: [
    { moment: "Before", title: "First, we find the point of it.", body: "A wedding, launch, campaign or live event starts with what you want people to feel or do. We shape the brief before choosing the production.", services: ["brand"] },
    { moment: "In the room", title: "Then we make the room work.", body: "Stage, sound and styling come together around your guests, your message and the moment—not as disconnected supplier lists.", services: ["stage", "sound", "decor"] },
    { moment: "After", title: "The story keeps moving.", body: "A film carries the moments worth returning to beyond the room, the event day or the launch itself.", services: ["film"] },
  ],
  closingTitle: "Let’s make your next one unforgettable.",
  closingPrimaryLabel: "Discuss your event",
  closingSecondaryLabel: "Browse the work",
};

export function HomepageCms() {
  const [content, setContent] = useState<HomepageContent>(DEFAULT_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasDraft, setHasDraft] = useState(false);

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
  }, []);

  function update<K extends keyof HomepageContent>(key: K, value: HomepageContent[K]) {
    setContent((current) => ({ ...current, [key]: value }));
  }

  function updateStep(index: number, patch: Partial<HomepageStoryStep>) {
    setContent((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) => stepIndex === index ? { ...step, ...patch } : step),
    }));
  }

  async function uploadMedia(field: "heroWebm" | "heroMp4" | "heroPoster", file: File) {
    setSaving(true);
    try {
      const type = field === "heroPoster" ? "image/webp" : field === "heroMp4" ? "video/mp4" : "video/webm";
      const upload = await createCatalogMediaUpload({ data: { originalName: file.name, contentType: type, byteSize: file.size } });
      const response = await fetch(upload.signedUrl, {
        method: "PUT",
        headers: { "content-type": upload.contentType, "x-upsert": "false" },
        body: file,
      });
      if (!response.ok) throw new Error(`Storage upload failed (${response.status}).`);
      await completeCatalogMediaUpload({ data: upload.assetId });
      update(field, `catalog-media://${upload.assetId}`);
      await getCatalogMediaPreviewUrls({ data: { assetIds: [upload.assetId] } });
      toast.success("Media uploaded and verified.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The media could not be uploaded.");
    } finally {
      setSaving(false);
    }
  }

  function handleUpload(field: "heroWebm" | "heroMp4" | "heroPoster", event: ChangeEvent<HTMLInputElement>) {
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
    try {
      await saveHomepageDraft({ data: { content: homepageContentSchema.parse(content) } });
      await publishHomepage();
      setHasDraft(false);
      toast.success("Homepage published.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The homepage could not be published.");
    } finally {
      setSaving(false);
    }
  }

  const fieldClass = "min-h-11 w-full rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 md:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-paper/10 pb-5">
        <div>
          <p className="eyebrow text-blue-2">Website content</p>
          <h1 className="mt-2 text-3xl font-semibold">Homepage CMS</h1>
          <p className="mt-2 text-sm text-mist">Edit hero copy, media, story moments, trust signals and closing CTAs.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="line" className="min-h-11" disabled={saving} onClick={() => void saveDraft()}>
            <Save className="size-4" /> Save draft
          </Button>
          <Button variant="primary" className="min-h-11" disabled={saving} onClick={() => void publish()}>
            <Send className="size-4" /> Publish
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">{error}</p> : null}
      {loading ? <p className="py-8 text-sm text-mist">Loading homepage…</p> : (
        <div className="grid gap-5">
          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Hero</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {([
                ["heroEyebrow", "Eyebrow"],
                ["heroTitle", "Headline"],
                ["heroPrimaryLabel", "Primary CTA"],
                ["heroSecondaryLabel", "Secondary CTA"],
              ] as const).map(([key, label]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  <input className={fieldClass} value={content[key]} onChange={(event) => update(key, event.target.value)} />
                </label>
              ))}
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Hero description
                <textarea className={`${fieldClass} min-h-24 py-2`} value={content.heroDescription} onChange={(event) => update("heroDescription", event.target.value)} />
              </label>
              {([
                ["heroWebm", "WebM video", "video/webm"],
                ["heroMp4", "MP4 video", "video/mp4"],
                ["heroPoster", "Poster image", "image/webp"],
              ] as const).map(([key, label, accept]) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {label}
                  <input className={fieldClass} value={content[key]} onChange={(event) => update(key, event.target.value)} />
                  <span className="inline-flex">
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-paper/15 px-3 text-xs text-paper">
                      <Upload className="size-3.5" /> Upload
                      <input type="file" accept={accept} disabled={saving} className="sr-only" onChange={(event) => handleUpload(key, event)} />
                    </label>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Trust strip</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {content.ticker.map((item, index) => (
                <div key={index} className="grid grid-cols-[0.7fr_1fr] gap-2">
                  <input aria-label={`Trust value ${index + 1}`} className={fieldClass} value={item.value} onChange={(event) => update("ticker", content.ticker.map((entry, entryIndex) => entryIndex === index ? { ...entry, value: event.target.value } : entry))} />
                  <input aria-label={`Trust label ${index + 1}`} className={fieldClass} value={item.label} onChange={(event) => update("ticker", content.ticker.map((entry, entryIndex) => entryIndex === index ? { ...entry, label: event.target.value } : entry))} />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Story journey</h2>
            <div className="mt-4 grid gap-4">
              {(["storyEyebrow", "storyTitle", "storyDescription"] as const).map((key) => (
                <label key={key} className="grid gap-1.5 text-sm text-mist">
                  {key === "storyEyebrow" ? "Eyebrow" : key === "storyTitle" ? "Heading" : "Description"}
                  {key === "storyDescription"
                    ? <textarea className={`${fieldClass} min-h-24 py-2`} value={content[key]} onChange={(event) => update(key, event.target.value)} />
                    : <input className={fieldClass} value={content[key]} onChange={(event) => update(key, event.target.value)} />}
                </label>
              ))}
              {content.steps.map((step, index) => (
                <fieldset key={index} className="grid gap-3 rounded-lg border border-paper/10 p-3 md:grid-cols-2">
                  <legend className="px-1 text-xs uppercase tracking-[0.16em] text-blue-2">Moment {index + 1}</legend>
                  <input aria-label={`Moment ${index + 1} label`} className={fieldClass} value={step.moment} onChange={(event) => updateStep(index, { moment: event.target.value })} />
                  <input aria-label={`Moment ${index + 1} title`} className={fieldClass} value={step.title} onChange={(event) => updateStep(index, { title: event.target.value })} />
                  <textarea aria-label={`Moment ${index + 1} body`} className={`${fieldClass} min-h-24 py-2 md:col-span-2`} value={step.body} onChange={(event) => updateStep(index, { body: event.target.value })} />
                </fieldset>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-6">
            <h2 className="font-serif text-xl">Closing CTA</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm text-mist md:col-span-2">
                Heading
                <input className={fieldClass} value={content.closingTitle} onChange={(event) => update("closingTitle", event.target.value)} />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Primary CTA
                <input className={fieldClass} value={content.closingPrimaryLabel} onChange={(event) => update("closingPrimaryLabel", event.target.value)} />
              </label>
              <label className="grid gap-1.5 text-sm text-mist">
                Secondary CTA
                <input className={fieldClass} value={content.closingSecondaryLabel} onChange={(event) => update("closingSecondaryLabel", event.target.value)} />
              </label>
            </div>
          </section>
          {hasDraft ? <p className="text-xs text-blue-2">An unpublished homepage draft is saved.</p> : null}
        </div>
      )}
    </div>
  );
}

import { z } from "zod";
import {
  isApprovedCatalogPublicMediaUrl,
  isCatalogMediaReference,
} from "./catalog-media-assets.ts";

export const STUDIO_EVENT_TIME_ZONE = "Africa/Nairobi";

export const STUDIO_EVENT_CATEGORIES = [
  { value: "live_show", label: "Live show" },
  { value: "workshop", label: "Workshop" },
  { value: "launch", label: "Launch" },
  { value: "film_screening", label: "Film screening" },
  { value: "community", label: "Community event" },
  { value: "other", label: "Other" },
] as const;

export const studioEventCategorySchema = z.enum([
  "live_show",
  "workshop",
  "launch",
  "film_screening",
  "community",
  "other",
]);
export type StudioEventCategory = z.infer<typeof studioEventCategorySchema>;
export const studioEventStatusSchema = z.enum([
  "draft",
  "published",
  "postponed",
  "cancelled",
  "completed",
]);
export const studioEventTicketStatusSchema = z.enum([
  "available",
  "not_required",
  "sold_out",
  "closed",
]);

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function hasMediaExtension(value: string, extension: string) {
  try {
    return new URL(value).pathname.toLowerCase().endsWith(extension);
  } catch {
    return false;
  }
}

function isValidLocalDateTime(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute
  );
}

const localDateTimeSchema = z
  .string()
  .trim()
  .refine((value) => !value || isValidLocalDateTime(value), "Enter a valid date and time.");
const safeUrlSchema = z
  .string()
  .trim()
  .max(2048, "Links must be 2048 characters or fewer.")
  .refine((value) => !value || isHttpUrl(value), "Use a valid http or https link.");
const eventMediaUrlSchema = z
  .string()
  .trim()
  .max(2048, "Media links must be 2048 characters or fewer.")
  .refine(
    (value) => !value || isCatalogMediaReference(value) || isApprovedCatalogPublicMediaUrl(value),
    "Event media must use an approved public Storage URL or a verified private upload.",
  );
const eventImageUrlSchema = eventMediaUrlSchema.refine(
  (value) => !value || isCatalogMediaReference(value) || hasMediaExtension(value, ".webp"),
  "Event gallery images must be WebP files.",
);
const eventVideoUrlSchema = eventMediaUrlSchema.refine(
  (value) => !value || isCatalogMediaReference(value) || hasMediaExtension(value, ".webm"),
  "Event videos must be WebM files.",
);
const eventCoverUrlSchema = z
  .string()
  .trim()
  .max(2048, "Media links must be 2048 characters or fewer.")
  .refine(
    (value) => !value || isCatalogMediaReference(value) || isHttpUrl(value),
    "Use a valid event image URL or a verified private upload.",
  );

export const studioEventImageSchema = z
  .object({
    url: eventImageUrlSchema,
    alt: z.string().trim().max(200),
  })
  .strict();
export const studioEventVideoSchema = z
  .object({
    src: eventVideoUrlSchema,
    title: z.string().trim().max(160),
  })
  .strict();
export type StudioEventImage = z.infer<typeof studioEventImageSchema>;
export type StudioEventVideo = z.infer<typeof studioEventVideoSchema>;

export const studioEventInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(1, "Event title is required.").max(160),
    category: studioEventCategorySchema,
    summary: z.string().trim().max(280),
    description: z.string().trim().max(8000),
    programme: z.string().trim().max(5000),
    ageGuidance: z.string().trim().max(160),
    accessibility: z.string().trim().max(1000),
    startsAt: localDateTimeSchema,
    endsAt: localDateTimeSchema,
    venueName: z.string().trim().max(180),
    venueAddress: z.string().trim().max(300),
    venueMapUrl: safeUrlSchema,
    coverImageUrl: eventCoverUrlSchema,
    coverImageAlt: z.string().trim().max(200),
    galleryImages: z.array(studioEventImageSchema).max(12).default([]),
    videos: z.array(studioEventVideoSchema).max(3).default([]),
    partnerName: z.string().trim().max(160),
    partnerUrl: safeUrlSchema,
    ticketProviderName: z.string().trim().max(160),
    ticketUrl: safeUrlSchema,
    ticketLabel: z.string().trim().max(60),
    ticketStatus: studioEventTicketStatusSchema,
    status: studioEventStatusSchema,
    isFeatured: z.boolean(),
  })
  .superRefine((event, context) => {
    if (event.status !== "draft") {
      if (!event.summary) {
        context.addIssue({
          code: "custom",
          path: ["summary"],
          message: "Add a short event summary before publishing.",
        });
      }
      if (!event.description) {
        context.addIssue({
          code: "custom",
          path: ["description"],
          message: "Add an event description before publishing.",
        });
      }
      if (!event.startsAt) {
        context.addIssue({
          code: "custom",
          path: ["startsAt"],
          message: "Add an event date before publishing.",
        });
      }
      if (event.ticketStatus === "available" && !event.ticketUrl) {
        context.addIssue({
          code: "custom",
          path: ["ticketUrl"],
          message: "Add the ticket or RSVP link, or choose another ticket status.",
        });
      }
    }
    if (event.endsAt && event.startsAt && event.endsAt <= event.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "The end time must be after the start time.",
      });
    }
    if (event.coverImageUrl && !event.coverImageAlt) {
      context.addIssue({
        code: "custom",
        path: ["coverImageAlt"],
        message: "Describe the cover image for accessibility.",
      });
    }
    if (event.partnerUrl && !event.partnerName) {
      context.addIssue({
        code: "custom",
        path: ["partnerName"],
        message: "Add a partner name for the partner link.",
      });
    }
    event.galleryImages.forEach((image, index) => {
      if (image.url && !image.alt) {
        context.addIssue({
          code: "custom",
          path: ["galleryImages", index, "alt"],
          message: "Describe each event gallery image for accessibility.",
        });
      }
    });
    event.videos.forEach((video, index) => {
      if (video.src && !video.title) {
        context.addIssue({
          code: "custom",
          path: ["videos", index, "title"],
          message: "Add a title for each event video.",
        });
      }
    });
  });

export type StudioEventInput = z.infer<typeof studioEventInputSchema>;
export type StudioEventStatus = z.infer<typeof studioEventStatusSchema>;
export type StudioEventTicketStatus = z.infer<typeof studioEventTicketStatusSchema>;

export type StudioEventRow = {
  id: string;
  slug: string;
  title: string;
  category: StudioEventCategory;
  summary: string;
  description: string;
  programme: string;
  age_guidance: string;
  accessibility: string;
  starts_at: string | null;
  ends_at: string | null;
  venue_name: string;
  venue_address: string;
  venue_map_url: string;
  cover_image_url: string;
  cover_image_alt: string;
  gallery_images: StudioEventImage[];
  videos: StudioEventVideo[];
  partner_name: string;
  partner_url: string;
  ticket_provider_name: string;
  ticket_url: string;
  ticket_label: string;
  ticket_status: StudioEventTicketStatus;
  status: StudioEventStatus;
  is_featured: boolean;
};

export type PublicStudioEventCard = Omit<
  StudioEventRow,
  | "description"
  | "ends_at"
  | "venue_address"
  | "venue_map_url"
  | "programme"
  | "age_guidance"
  | "accessibility"
  | "ticket_provider_name"
  | "gallery_images"
  | "videos"
>;

export function studioEventDateTimeToIso(value: string) {
  if (!value) return null;
  return new Date(`${value}:00+03:00`).toISOString();
}

export function studioEventIsoToDateTimeInput(value: string | null) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: STUDIO_EVENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const part = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

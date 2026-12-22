import { z } from "zod";

export const HOMEPAGE_SECTIONS = [
  "hero",
  "ticker",
  "film",
  "story",
  "service-highlights",
  "booking",
  "featured-work",
  "testimonials",
  "faq",
  "announcement",
  "live",
  "closing",
] as const;

export type HomepageSection = (typeof HOMEPAGE_SECTIONS)[number];

export const DEFAULT_HOMEPAGE_SECTION_ORDER: HomepageSection[] = [...HOMEPAGE_SECTIONS];
export const homepageDestinationSchema = z.enum(["quick_request", "match", "event_planner", "work", "film"]);

const homepageStoryStepSchema = z.object({
  moment: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(500),
  services: z.array(z.enum(["film", "brand", "stage", "sound", "decor"])).max(3),
}).strict();

export type HomepageStoryStep = z.infer<typeof homepageStoryStepSchema>;

const homepageTickerItemSchema = z.object({
  value: z.string().trim().min(1).max(20),
  label: z.string().trim().min(1).max(60),
}).strict();

const bookingPathSchema = z.object({
  id: z.enum(["quick_request", "match", "event_planner"]),
  destination: homepageDestinationSchema,
  context: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(300),
  action: z.string().trim().min(1).max(80),
}).strict();

const homepageTestimonialSchema = z.object({
  quote: z.string().trim().min(1).max(600),
  name: z.string().trim().min(1).max(100),
  attribution: z.string().trim().max(120),
}).strict();

const homepageFaqSchema = z.object({
  question: z.string().trim().min(1).max(200),
  answer: z.string().trim().min(1).max(800),
}).strict();

const homepageServiceHighlightSchema = z.object({
  service: z.enum(["film", "brand", "stage", "sound", "decor"]),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(400),
  actionLabel: z.string().trim().min(1).max(80),
}).strict();

const homepageAnnouncementSchema = z.object({
  enabled: z.boolean(),
  eyebrow: z.string().trim().max(100),
  title: z.string().trim().max(160),
  description: z.string().trim().max(500),
  actionLabel: z.string().trim().max(80),
  destination: z.enum(["quick_request", "match", "event_planner", "work"]),
}).strict();

export const WEBSITE_NAV_DESTINATIONS = [
  "home",
  "work",
  "updates",
  "book",
  "choose",
  "plan",
] as const;

export type WebsiteNavDestination = (typeof WEBSITE_NAV_DESTINATIONS)[number];

const websiteNavLinkSchema = z.object({
  id: z.enum(WEBSITE_NAV_DESTINATIONS),
  label: z.string().trim().min(1).max(60),
  visible: z.boolean(),
}).strict();

const websiteFooterLinkSchema = z.object({
  id: z.enum(["home", "work", "book", "plan", "studio"]),
  label: z.string().trim().min(1).max(60),
  visible: z.boolean(),
}).strict();

const safeExternalUrl = z.string().trim().max(2_048).refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}, "Enter a valid http or https URL.");

const whatsappTemplatesSchema = z.object({
  default: z.string().trim().min(1).max(500),
  quickRequest: z.string().trim().min(1).max(500),
  quote: z.string().trim().min(1).max(500),
  eventPlanner: z.string().trim().min(1).max(500),
  match: z.string().trim().min(1).max(500),
  caseStudy: z.string().trim().min(1).max(500),
  eventInfo: z.string().trim().min(1).max(500),
  portfolio: z.string().trim().min(1).max(500),
  studioUpdates: z.string().trim().min(1).max(500),
}).strict();

export const homepageContentSchema = z.object({
  heroEyebrow: z.string().trim().min(1).max(160),
  heroTitle: z.string().trim().min(1).max(180),
  heroDescription: z.string().trim().min(1).max(500),
  heroPrimaryLabel: z.string().trim().min(1).max(60),
  heroSecondaryLabel: z.string().trim().min(1).max(60),
  heroPrimaryDestination: homepageDestinationSchema.default("quick_request"),
  heroSecondaryDestination: homepageDestinationSchema.default("film"),
  heroWebm: z.string().trim().min(1).max(2000),
  heroMp4: z.string().trim().min(1).max(2000),
  heroPoster: z.string().trim().min(1).max(2000),
  heroPosterAlt: z.string().trim().min(1).max(200).default("Randy Production event film"),
  ticker: z.array(homepageTickerItemSchema).min(1).max(12),
  filmEyebrow: z.string().trim().min(1).max(120).default("Film · A story in motion"),
  filmTitle: z.string().trim().min(1).max(180).default("The room empties. The story keeps moving."),
  filmDescription: z.string().trim().min(1).max(500).default(
    "One real production shows the finish, pacing and level of integration you can expect: a moment is designed, delivered and carried beyond the live event.",
  ),
  filmActionLabel: z.string().trim().min(1).max(80).default("Discuss this production"),
  filmBrowseLabel: z.string().trim().min(1).max(80).default("Browse all films"),
  storyEyebrow: z.string().trim().min(1).max(160),
  storyTitle: z.string().trim().min(1).max(180),
  storyDescription: z.string().trim().min(1).max(500),
  steps: z.array(homepageStoryStepSchema).min(1).max(6),
  serviceHighlightsTitle: z.string().trim().min(1).max(180).default("One crew for every part of the production."),
  serviceHighlightsDescription: z.string().trim().min(1).max(400).default(
    "Bring in one service or connect the pieces with a single production team.",
  ),
  serviceHighlights: z.array(homepageServiceHighlightSchema).min(1).max(8).default([
    { service: "film", title: "Editorial film", description: "Defining moments in motion.", actionLabel: "Request film production" },
    { service: "brand", title: "Brand stories", description: "Identity that earns attention.", actionLabel: "Build a brand story" },
    { service: "stage", title: "Event staging", description: "Immersive, polished show sets.", actionLabel: "Plan event staging" },
    { service: "sound", title: "Live sound", description: "Clean rig, clear mix, lasting impact.", actionLabel: "Book live sound" },
    { service: "decor", title: "Styled spaces", description: "Rooms people remember.", actionLabel: "Style a space" },
  ]),
  bookingEyebrow: z.string().trim().min(1).max(100).default("Choose your next step"),
  bookingTitle: z.string().trim().min(1).max(180).default("You do not need every detail ready."),
  bookingDescription: z.string().trim().min(1).max(400).default(
    "Start from the stage you are at. We will help bring the brief, production and story together.",
  ),
  bookingPaths: z.array(bookingPathSchema).length(3).default([
    { id: "quick_request", destination: "quick_request", context: "One clear need", title: "Book a service", description: "Request a shoot, decor, sound, stage, styling or equipment booking.", action: "Send a quick request" },
    { id: "match", destination: "match", context: "Not sure what fits", title: "Help Me Choose", description: "Answer a few focused questions to find the right place to start.", action: "Find my starting point" },
    { id: "event_planner", destination: "event_planner", context: "A larger event", title: "Plan the full event", description: "Shape the look, production and flow before discussing a complex booking.", action: "Plan my event" },
  ]),
  featuredTitle: z.string().trim().min(1).max(180).default("See what each kind of moment can become."),
  featuredDescription: z.string().trim().min(1).max(400).default("Explore selected stories from our work."),
  featuredLinkLabel: z.string().trim().min(1).max(80).default("Explore all catalog stories"),
  featuredStoryIds: z.array(z.string().trim().regex(/^[a-z0-9-]+$/).max(120)).min(1).max(3)
    .default(["garden-of-expectation", "live-stage-collection", "red-light-performance"])
    .refine((ids) => new Set(ids).size === ids.length, "A catalog story can only be featured once."),
  testimonials: z.array(homepageTestimonialSchema).max(8).default([]),
  testimonialsTitle: z.string().trim().min(1).max(140).default("Words from our clients"),
  faqs: z.array(homepageFaqSchema).max(12).default([]),
  faqTitle: z.string().trim().min(1).max(140).default("Frequently asked questions"),
  announcement: homepageAnnouncementSchema.default({
    enabled: false,
    eyebrow: "Studio note",
    title: "",
    description: "",
    actionLabel: "Find out more",
    destination: "quick_request",
  }),
  sectionOrder: z.array(z.enum(HOMEPAGE_SECTIONS)).length(HOMEPAGE_SECTIONS.length)
    .default(DEFAULT_HOMEPAGE_SECTION_ORDER)
    .refine((sections) => new Set(sections).size === HOMEPAGE_SECTIONS.length, {
      message: "Every homepage section must appear exactly once in the section order.",
    }),
  hiddenSections: z.array(z.enum(HOMEPAGE_SECTIONS)).max(HOMEPAGE_SECTIONS.length - 1).default([
    "service-highlights",
  ]),
  closingTitle: z.string().trim().min(1).max(180),
  closingPrimaryLabel: z.string().trim().min(1).max(60),
  closingSecondaryLabel: z.string().trim().min(1).max(60),
  closingPrimaryDestination: homepageDestinationSchema.default("quick_request"),
  closingSecondaryDestination: homepageDestinationSchema.default("work"),
  siteTitle: z.string().trim().min(1).max(100).default("Randy Production"),
  siteDescription: z.string().trim().min(1).max(300).default(
    "Randy Production — multidisciplinary creative agency for media production, events, branding, and live production in Nairobi.",
  ),
  socialImage: z.string().trim().max(2000).default(""),
  socialImageAlt: z.string().trim().min(1).max(200).default("Randy Production work and events"),
  navLinks: z.array(websiteNavLinkSchema).length(6).default([
    { id: "home", label: "Home", visible: true },
    { id: "work", label: "Our Work", visible: true },
    { id: "updates", label: "Studio Updates", visible: true },
    { id: "book", label: "Book a Service", visible: true },
    { id: "choose", label: "Help Me Choose", visible: true },
    { id: "plan", label: "Plan an Event", visible: true },
  ]).refine((links) => new Set(links.map((link) => link.id)).size === 6, "Each navigation destination must appear once."),
  planToolsLabel: z.string().trim().min(1).max(60).default("Plan & Tools"),
  footerTagline: z.string().trim().min(1).max(160).default("Work people remember."),
  footerDescription: z.string().trim().min(1).max(500).default(
    "Integrated production for weddings, launches, live events, and brand stories — planned with precision and delivered with care.",
  ),
  footerLinks: z.array(websiteFooterLinkSchema).length(5).default([
    { id: "home", label: "Home", visible: true },
    { id: "work", label: "Portfolio", visible: true },
    { id: "book", label: "Book a Service", visible: true },
    { id: "plan", label: "Plan an Event", visible: true },
    { id: "studio", label: "Studio", visible: true },
  ]).refine((links) => new Set(links.map((link) => link.id)).size === 5, "Each footer destination must appear once."),
  locationLabel: z.string().trim().min(1).max(120).default("Nairobi · Kenya · Worldwide"),
  contactEmail: z.string().trim().email().max(254).or(z.literal("")).default(""),
  contactPhone: z.string().trim().max(40).default(""),
  whatsappNumber: z.string().trim().regex(/^[1-9]\d{7,14}$/).default("254758567949"),
  whatsappTemplates: whatsappTemplatesSchema.default({
    default: "Hello Randy Production, I’d like to discuss a production or event. Could you help with availability and next steps?",
    quickRequest: "Hello Randy Production, I’d like to request a quick service. Could you help confirm availability and the next steps?",
    quote: "Hello Randy Production, I’d like to discuss a larger event or production. Could you help with availability and a quotation?",
    eventPlanner: "Hello Randy Production, I’ve been planning a room and would like your team to help with the production.",
    match: "Hello Randy Production, I need help choosing the right production package. Could you guide me?",
    caseStudy: "Hello Randy Production, I’m interested in a project similar to the one I’m viewing. Could we discuss availability?",
    eventInfo: "Hello Randy Production, I’d like more information about this upcoming event.",
    portfolio: "Hello Randy Production, I’m viewing your work and would like to discuss a similar project.",
    studioUpdates: "Hello Randy Production, I’m viewing Studio Updates and would like more information.",
  }),
  socialLinks: z.object({
    instagram: safeExternalUrl,
    facebook: safeExternalUrl,
    tiktok: safeExternalUrl,
    youtube: safeExternalUrl,
    linkedin: safeExternalUrl,
  }).strict().default({
    instagram: "",
    facebook: "",
    tiktok: "",
    youtube: "",
    linkedin: "",
  }),
}).strict();

export type HomepageContent = z.infer<typeof homepageContentSchema>;

export type HomepageRevision = {
  id: number;
  content: HomepageContent;
  created_at: string;
};

export type AdminHomepageContent = {
  content: HomepageContent;
  status: "draft" | "published";
  has_draft: boolean;
  updated_at: string;
  published_at: string | null;
};

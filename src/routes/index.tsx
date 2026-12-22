import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "motion/react";
import { Aperture, ArrowRight, ArrowDown, Clapperboard, Layers3, Pause, Play } from "lucide-react";
import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import { SiteFooter, SiteNav } from "@/components/site/nav";
import { Reveal } from "@/components/site/fx";
import { buttonVariants } from "@/components/ui/button";
import { PILLAR_LINE, SERVICES, WORK, type ServiceKey } from "@/data/catalog";
import { catalogMediaUrl } from "@/data/catalog-media";
import { getLivePulse } from "@/lib/server/studio";
import { getPublishedCatalog } from "@/lib/server/catalog";
import type { CatalogStory } from "@/lib/catalog-content";
import { getFeaturedFilm } from "@/lib/homepage-film";
import { DEFAULT_HOMEPAGE_SECTION_ORDER, type HomepageSection } from "@/lib/homepage-content";
import { useWebsiteContent } from "@/components/site/use-website-content";

export const Route = createFileRoute("/")({ component: Home });

const HERO_WEBM_URL = catalogMediaUrl("hero/hero.webm");
const HERO_MP4_URL = catalogMediaUrl("hero/hero.mp4");
const HERO_POSTER_URL = catalogMediaUrl("hero/hero-poster.webp");
const HOMEPAGE_DESTINATIONS = {
  quick_request: "/quick-request",
  match: "/match",
  event_planner: "/look",
  work: "/work",
  film: "/work",
} as const;

const STORY: readonly {
  step: string;
  moment: string;
  title: string;
  body: string;
  services: readonly ServiceKey[];
}[] = [
  {
    step: "01",
    moment: "Before",
    title: "First, we find the point of it.",
    body: "A wedding, launch, campaign or live event starts with what you want people to feel or do. We shape the brief before choosing the production.",
    services: ["brand"],
  },
  {
    step: "02",
    moment: "In the room",
    title: "Then we make the room work.",
    body: "Stage, sound and styling come together around your guests, your message and the moment—not as disconnected supplier lists.",
    services: ["stage", "sound", "decor"],
  },
  {
    step: "03",
    moment: "After",
    title: "The story keeps moving.",
    body: "A film carries the moments worth returning to beyond the room, the event day or the launch itself.",
    services: ["film"],
  },
];

function Home() {
  const homepage = useWebsiteContent();
  const [publishedStories, setPublishedStories] = useState<CatalogStory[]>([]);
  useEffect(() => {
    let active = true;
    getPublishedCatalog()
      .then((stories) => {
        if (active) setPublishedStories(stories);
      })
      .catch((cause) => {
        console.error("[homepage] Could not load published catalog stories", cause);
      });
    return () => {
      active = false;
    };
  }, []);

  const availableStories = publishedStories.length ? publishedStories : WORK;
  const selectedIds = homepage?.featuredStoryIds ?? [WORK[0]?.id, WORK[1]?.id, WORK[2]?.id].filter((id): id is string => Boolean(id));
  const selectedStories = selectedIds
    .map((id) => availableStories.find((story) => story.id === id))
    .filter((story): story is (typeof availableStories)[number] => Boolean(story));
  const featuredWork = selectedStories[0];
  const featuredFilm = getFeaturedFilm(selectedStories, availableStories);
  const heroRef = useRef<HTMLDivElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const opacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.08]);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [pulseLoadError, setPulseLoadError] = useState(false);
  const heroEyebrow = homepage?.heroEyebrow ?? PILLAR_LINE;
  const heroWebmUrl = homepage?.heroWebm ?? HERO_WEBM_URL;
  const heroMp4Url = homepage?.heroMp4 ?? HERO_MP4_URL;
  const heroPosterUrl = homepage?.heroPoster ?? HERO_POSTER_URL;
  const storySteps = homepage?.steps.map((step, index) => ({
    step: String(index + 1).padStart(2, "0"),
    moment: step.moment,
    title: step.title,
    body: step.body,
    services: step.services,
  })) ?? STORY;
  const sectionOrder = homepage?.sectionOrder ?? DEFAULT_HOMEPAGE_SECTION_ORDER;
  const sectionIsVisible = (section: HomepageSection) =>
    homepage ? !homepage.hiddenSections.includes(section) : section !== "service-highlights";
  const bookingPaths = homepage?.bookingPaths ?? [
    { id: "quick_request" as const, destination: "quick_request" as const, context: "One clear need", title: "Book a service", description: "Request a shoot, decor, sound, stage, styling or equipment booking.", action: "Send a quick request" },
    { id: "match" as const, destination: "match" as const, context: "Not sure what fits", title: "Help Me Choose", description: "Answer a few focused questions to find the right place to start.", action: "Find my starting point" },
    { id: "event_planner" as const, destination: "event_planner" as const, context: "A larger event", title: "Plan the full event", description: "Shape the look, production and flow before discussing a complex booking.", action: "Plan my event" },
  ];

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(motionPreference.matches);
    updatePreference();
    motionPreference.addEventListener("change", updatePreference);
    return () => motionPreference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) heroVideoRef.current?.pause();
  }, [prefersReducedMotion]);

  useEffect(() => {
    let on = true;
    getLivePulse()
      .then((r) => {
        if (on) setPulseId(r?.id ?? null);
      })
      .catch(() => {
        if (on) {
          setPulseId(null);
          setPulseLoadError(true);
        }
      });
    return () => {
      on = false;
    };
  }, []);

  return (
    <div className="relative min-h-dvh overflow-x-hidden pt-16 md:pt-20">
      <SiteNav />

      <main className="flex flex-col">
      <OrderedHomepageSections order={sectionOrder}>
      <section
        ref={heroRef}
        data-section="hero"
        hidden={!sectionIsVisible("hero")}
        className="relative z-1 min-h-130 overflow-hidden md:h-[75dvh] md:min-h-140 md:max-h-170 lg:min-h-150"
      >
        <motion.div
          style={prefersReducedMotion ? undefined : { y, scale }}
          className="absolute inset-0"
        >
          <video
            ref={heroVideoRef}
            key={`${heroWebmUrl}:${heroMp4Url}:${heroPosterUrl}`}
            className="size-full object-cover object-[92%_center] brightness-[1.12] contrast-[1.03] saturate-[1.04] ken-burn md:object-center"
            autoPlay={!prefersReducedMotion}
            muted
            loop
            playsInline
            preload="metadata"
            poster={heroPosterUrl}
            aria-hidden="true"
            tabIndex={-1}
          >
            <source src={heroWebmUrl} type="video/webm" />
            <source src={heroMp4Url} type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-linear-to-t from-void/70 via-void/10 to-void/5" />
          <div className="absolute inset-0 bg-linear-to-r from-void/58 via-void/12 to-transparent md:w-[68%]" />
        </motion.div>

        <motion.div
          style={prefersReducedMotion ? undefined : { opacity }}
          className="shell relative z-10 flex min-h-130 flex-col justify-end pb-8 md:h-full md:min-h-0 md:pb-14 lg:pb-16"
        >
          <div className="w-fit max-w-full md:max-w-[31rem]">
            <p className="reveal eyebrow mb-3 drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] md:mb-4 md:whitespace-nowrap">{heroEyebrow}</p>
            <h1 className="hero-title max-w-[10.5ch] sm:max-w-[12ch] md:max-w-[13ch]">
              <span className="block bg-linear-to-b from-paper via-paper to-[#d2cfc5] bg-clip-text text-transparent drop-shadow-[0_10px_30px_rgba(0,0,0,0.42)]">
                {homepage?.heroTitle ?? "We build the moments people remember."}
              </span>
            </h1>
            <div className="mt-4 w-fit max-w-[31rem] rounded-md bg-void/48 px-2.5 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.28)] backdrop-blur-md md:px-3 md:py-2.5">
              <p className="max-w-xl text-[1rem] leading-relaxed text-paper/95 md:text-[1.15rem] md:leading-relaxed">
                {homepage?.heroDescription ?? "From weddings and live events to launches and brand films, one team plans the production, builds the room and captures what matters."}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3 md:mt-8">
              <Link
                to={HOMEPAGE_DESTINATIONS[homepage?.heroPrimaryDestination ?? "quick_request"]}
                className={`${buttonVariants({ variant: "primary", size: "lg" })} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2`}
              >
                {homepage?.heroPrimaryLabel ?? "Book a service"}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              {(homepage?.heroSecondaryDestination ?? "film") === "film" ? (
                <a
                  href="#film-story"
                  className={`${buttonVariants({ variant: "line", size: "lg" })} cursor-pointer border-paper/25 bg-void/35 backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2`}
                >
                  {homepage?.heroSecondaryLabel ?? "Watch a film"}
                </a>
              ) : (
                <Link
                  to={HOMEPAGE_DESTINATIONS[homepage?.heroSecondaryDestination ?? "work"]}
                  className={`${buttonVariants({ variant: "line", size: "lg" })} cursor-pointer border-paper/25 bg-void/35 backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2`}
                >
                  {homepage?.heroSecondaryLabel ?? "Watch a film"}
                </Link>
              )}
            </div>
          </div>
          <a
            href="#story"
            className="mt-6 hidden items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-mist transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2 md:inline-flex md:mt-8"
          >
            The story
            <ArrowDown className="size-3.5" aria-hidden />
          </a>
        </motion.div>
      </section>

      <div data-section="ticker" hidden={!sectionIsVisible("ticker")}>
        <StatsTicker items={homepage?.ticker} />
      </div>

      {featuredFilm ? (
        <section
          id="film-story"
          data-section="film"
          hidden={!sectionIsVisible("film")}
          className="shell relative z-1 scroll-mt-24 py-12 md:max-w-[1180px] md:py-16"
          aria-labelledby="film-story-heading"
        >
          <div className="mb-5 flex items-end justify-between gap-4">
            <p className="eyebrow text-blue-2">{homepage?.filmEyebrow ?? "Film · A story in motion"}</p>
            <span className="eyebrow whitespace-nowrap text-mist">01 / Featured film</span>
          </div>

          <div className="grid gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(16rem,0.75fr)] md:items-start">
            <figure className="h-fit min-w-0 self-start overflow-hidden rounded-xl border border-paper/10 bg-ink shadow-[0_24px_70px_rgba(0,0,0,0.18)]">
              <video
                controls
                playsInline
                preload="none"
                poster={featuredFilm.video.poster}
                aria-label={featuredFilm.video.title}
                className="aspect-video w-full bg-[#071119] object-cover"
              >
                <source src={featuredFilm.video.src} type="video/webm" />
                Your browser does not support embedded video.
              </video>
            </figure>

            <div className="flex min-h-0 flex-col rounded-xl border border-paper/10 bg-ink/70 p-5 md:p-6">
              <p className="text-[10px] uppercase tracking-[0.18em] text-blue-2">
                {featuredFilm.story.event}
              </p>
              <h2
                id="film-story-heading"
                className="mt-3 max-w-[12ch] font-serif text-3xl tracking-tighter text-paper md:text-4xl"
              >
                {homepage?.filmTitle ?? "The room empties. The story keeps moving."}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-mist md:text-base">
                {homepage?.filmDescription ?? "One real production shows the finish, pacing and level of integration you can expect: a moment is designed, delivered and carried beyond the live event."}
              </p>
              <p className="mt-4 border-t border-paper/10 pt-4 font-serif text-lg text-paper">
                {featuredFilm.video.title}
              </p>
              <div className="mt-auto flex flex-col gap-2 pt-5">
                <Link
                  to="/quick-request"
                  search={{ services: "film" }}
                  className={`${buttonVariants({ variant: "primary", size: "lg" })} w-full cursor-pointer justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2`}
                >
                  {homepage?.filmActionLabel ?? "Discuss this production"}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  to="/work"
                  search={{ media: "film" }}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 text-sm text-paper underline-offset-4 transition-colors hover:text-blue-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2"
                >
                  {homepage?.filmBrowseLabel ?? "Browse all films"}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section
        id="story"
        data-section="story"
        hidden={!sectionIsVisible("story")}
        className="relative z-1 scroll-mt-24 border-y border-paper/10 bg-ink/70 py-16 backdrop-blur-sm md:py-24"
        aria-labelledby="service-story-heading"
      >
        <div className="shell">
          <div className="grid gap-5 md:grid-cols-[1fr_0.8fr] md:items-end md:gap-12">
            <div>
              <p className="eyebrow text-blue-2">{homepage?.storyEyebrow ?? "How the work comes together"}</p>
              <h2
                id="service-story-heading"
                className="mt-3 max-w-[13ch] font-serif text-4xl tracking-tighter text-paper md:text-6xl"
              >
                {homepage?.storyTitle ?? "One brief. Three moments."}
              </h2>
            </div>
            <p className="max-w-xl text-base leading-relaxed text-mist md:text-lg">
              {homepage?.storyDescription ?? "We connect creative direction, event production and film around what your project needs—so the idea, the room and the story feel like parts of the same experience."}
            </p>
          </div>

          <ol className="mt-8 border-y border-paper/10">
            {storySteps.map((step) => (
              <li
                key={step.step}
                className="grid gap-4 border-b border-paper/10 py-6 last:border-b-0 md:grid-cols-[5.5rem_minmax(0,1.05fr)_minmax(0,1fr)] md:gap-8 md:py-8"
              >
                <div className="flex items-center gap-3 md:flex-col md:items-start md:gap-1">
                  <span className="font-serif text-2xl tabular-nums text-blue-2">{step.step}</span>
                  <span className="eyebrow">{step.moment}</span>
                </div>
                <div>
                  <h3 className="font-serif text-2xl leading-tight text-paper md:text-3xl">
                    {step.title}
                  </h3>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-mist md:text-base">
                    {step.body}
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                  {step.services.map((serviceKey) => {
                    const service = SERVICES.find((item) => item.key === serviceKey);
                    if (!service)
                      throw new Error(`Unknown service in homepage story: ${serviceKey}`);
                    return <ServiceLink key={service.key} service={service} />;
                  })}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section data-section="service-highlights" hidden={!sectionIsVisible("service-highlights")} className="shell relative z-1 py-14 md:py-20" aria-labelledby="service-highlights-heading">
        <div className="grid gap-4 md:grid-cols-[1fr_0.8fr] md:items-end">
          <h2 id="service-highlights-heading" className="section-title leading-[0.92] tracking-[-0.07em]">
            {homepage?.serviceHighlightsTitle ?? "One crew for every part of the production."}
          </h2>
          <p className="text-sm leading-relaxed text-mist md:text-base">
            {homepage?.serviceHighlightsDescription ?? "Bring in one service or connect the pieces with a single production team."}
          </p>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {homepage?.serviceHighlights.map((item, index) => (
            <article key={`${item.service}-${index}`} className="glass glass-lift rounded-xl p-5">
              <p className="eyebrow text-blue-2">{item.service}</p>
              <h3 className="mt-3 font-serif text-2xl text-paper">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">{item.description}</p>
              <Link to="/quick-request" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-blue-2 hover:underline">
                {item.actionLabel}<ArrowRight className="size-4" aria-hidden />
              </Link>
            </article>
          )) ?? null}
          {!homepage ? SERVICES.map((service) => (
            <article key={service.key} className="glass glass-lift rounded-xl p-5">
              <p className="eyebrow text-blue-2">{service.label}</p>
              <h3 className="mt-3 font-serif text-2xl text-paper">{service.label}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">{service.line}</p>
              <Link to="/quick-request" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-blue-2 hover:underline">
                Request this service<ArrowRight className="size-4" aria-hidden />
              </Link>
            </article>
          )) : null}
        </div>
      </section>

      <section data-section="booking" hidden={!sectionIsVisible("booking")} className="shell relative z-1 py-12 md:py-16" aria-labelledby="start-heading">
        <Reveal>
          <p className="eyebrow">{homepage?.bookingEyebrow ?? "Choose your next step"}</p>
          <h2
            id="start-heading"
            className="mt-3 max-w-[15ch] font-serif text-3xl tracking-tighter text-paper md:text-5xl"
          >
            {homepage?.bookingTitle ?? "You do not need every detail ready."}
          </h2>
        </Reveal>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist md:text-lg">
          {homepage?.bookingDescription ?? "Start from the stage you are at. We will help bring the brief, production and story together."}
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {bookingPaths.map((path, index) => (
            <Reveal key={path.id} delay={index * 0.06} className="h-full">
              <StartPathCard
                to={HOMEPAGE_DESTINATIONS[path.destination]}
                icon={path.id === "quick_request"
                  ? <Clapperboard className="size-5 text-blue-2" aria-hidden />
                  : path.id === "match"
                    ? <Aperture className="size-5 text-blue-2" aria-hidden />
                    : <Layers3 className="size-5 text-blue-2" aria-hidden />}
                context={path.context}
                title={path.title}
                description={path.description}
                action={path.action}
              />
            </Reveal>
          ))}
        </div>
      </section>

      <section data-section="featured-work" hidden={!sectionIsVisible("featured-work")} className="shell relative z-1 py-20 md:py-28">
        <Reveal>
          <Header title={homepage?.featuredTitle ?? "See what each kind of moment can become."} />
        </Reveal>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mist">{homepage?.featuredDescription ?? "Explore selected stories from our work."}</p>
        <div className="mt-8 grid gap-4 grid-cols-1 md:grid-cols-12">
          {featuredWork ? (
            <Reveal className="md:col-span-7">
              <Link
                to="/cases/$slug"
                params={{ slug: featuredWork.id }}
                className="group relative block"
              >
                <div className="relative aspect-16/11 overflow-hidden rounded-lg bg-[#071119]">
                  <img
                    src={featuredWork.image}
                    alt={`${featuredWork.title} — ${featuredWork.event}`}
                    className="size-full object-contain transition-transform duration-700 group-hover:scale-[1.01]"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-void/85 via-transparent to-transparent" />
                  <div className="glass-chip absolute right-4 bottom-4 left-4 rounded-md px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.22em] text-blue-2">
                      {featuredWork.event}
                    </p>
                    <p className="font-serif text-3xl">{featuredWork.title}</p>
                  </div>
                </div>
              </Link>
            </Reveal>
          ) : null}
          <div className="grid gap-4 md:col-span-5">
            {selectedStories.slice(1, 3).map((w, i) => (
              <Reveal key={w.id} delay={0.08 + i * 0.06}>
                <Link
                  to="/cases/$slug"
                  params={{ slug: w.id }}
                  className="group relative block overflow-hidden rounded-lg"
                >
                  <div className="relative aspect-16/8 bg-[#071119]">
                    <img
                      src={w.image}
                      alt={`${w.title} — ${w.event}`}
                      className="size-full object-contain transition-transform duration-700 group-hover:scale-[1.01]"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-void via-void/20 to-transparent" />
                    <div className="glass-chip absolute right-4 bottom-3 left-4 rounded-md px-3 py-2">
                      <p className="text-[11px] uppercase tracking-[0.2em] text-blue-2">
                        {w.event}
                      </p>
                      <p className="font-serif text-xl">{w.title}</p>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
        <div className="mt-8">
          <Link
            to="/work"
            className="text-sm text-blue-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2"
          >
            {homepage?.featuredLinkLabel ?? "Explore all catalog stories"} →
          </Link>
        </div>
      </section>

      {homepage?.testimonials.length ? (
        <section data-section="testimonials" hidden={!sectionIsVisible("testimonials")} className="shell relative z-1 py-14 md:py-20" aria-labelledby="testimonials-heading">
          <Header title={homepage.testimonialsTitle} />
          <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {homepage.testimonials.map((item, index) => (
              <figure key={`${item.name}-${index}`} className="rounded-xl border border-paper/10 bg-ink/70 p-5">
                <blockquote className="font-serif text-xl leading-relaxed text-paper">“{item.quote}”</blockquote>
                <figcaption className="mt-5 border-t border-paper/10 pt-3 text-sm text-mist">
                  <span className="font-medium text-paper">{item.name}</span>
                  {item.attribution ? <span> · {item.attribution}</span> : null}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {homepage?.faqs.length ? (
        <section data-section="faq" hidden={!sectionIsVisible("faq")} className="shell relative z-1 py-14 md:py-20" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="section-title leading-[0.92] tracking-[-0.07em]">{homepage.faqTitle}</h2>
          <div className="mt-7 grid gap-3">
            {homepage.faqs.map((item, index) => (
              <details key={`${item.question}-${index}`} className="group rounded-xl border border-paper/10 bg-ink/70 p-4">
                <summary className="min-h-11 cursor-pointer list-none pr-8 font-medium text-paper marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2">
                  {item.question}
                </summary>
                <p className="max-w-3xl pt-2 text-sm leading-relaxed text-mist">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {homepage?.announcement.enabled && homepage.announcement.title ? (
        <section data-section="announcement" hidden={!sectionIsVisible("announcement")} className="shell relative z-1 py-10 md:py-14">
          <div className="rounded-2xl border border-blue-2/30 bg-linear-to-br from-blue-2/10 to-ink p-6 md:p-10">
            {homepage.announcement.eyebrow ? <p className="eyebrow text-blue-2">{homepage.announcement.eyebrow}</p> : null}
            <h2 className="mt-3 max-w-3xl font-serif text-3xl text-paper md:text-5xl">{homepage.announcement.title}</h2>
            {homepage.announcement.description ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist md:text-base">{homepage.announcement.description}</p> : null}
            {homepage.announcement.actionLabel ? (
              <Link to={HOMEPAGE_DESTINATIONS[homepage.announcement.destination]} className={`${buttonVariants({ variant: "primary", size: "lg" })} mt-5`}>
                {homepage.announcement.actionLabel}<ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      <section data-section="live" hidden={!sectionIsVisible("live")} className="relative z-1">
        {pulseLoadError ? (
          <p role="status" className="shell mt-4 text-sm text-mist">
            Live event status could not be loaded. Please try again later.
          </p>
        ) : null}
        {pulseId ? (
          <div className="shell relative z-1 pb-8">
            <Link
              to="/live/$projectId"
              params={{ projectId: pulseId }}
              className="inline-flex min-h-11 items-center gap-2 text-sm text-blue-2 underline-offset-4 hover:underline"
            >
              View the live event <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        ) : null}
      </section>

      <section data-section="closing" hidden={!sectionIsVisible("closing")} className="relative z-1 border-t border-paper/10 bg-ink/70 backdrop-blur-sm">
        <div className="shell py-12 text-center md:py-16">
          <Reveal>
            <h2 className="mx-auto max-w-4xl font-serif text-4xl text-paper md:text-5xl lg:text-6xl">
              {homepage?.closingTitle ?? "Let’s make your next one unforgettable."}
            </h2>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={HOMEPAGE_DESTINATIONS[homepage?.closingPrimaryDestination ?? "quick_request"]}
                className={`${buttonVariants({ variant: "primary", size: "lg" })} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2`}
              >
                {homepage?.closingPrimaryLabel ?? "Book a service"}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                to={HOMEPAGE_DESTINATIONS[homepage?.closingSecondaryDestination ?? "work"]}
                className={`${buttonVariants({ variant: "line", size: "lg" })} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2`}
              >
                {homepage?.closingSecondaryLabel ?? "Browse the work"}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
      </OrderedHomepageSections>
      </main>

      <SiteFooter />
    </div>
  );
}

function OrderedHomepageSections({
  order,
  children,
}: {
  order: readonly HomepageSection[];
  children: ReactNode;
}) {
  const sections = new Map<HomepageSection, ReactNode>();
  Children.forEach(children, (child) => {
    if (!isValidElement<{ "data-section"?: HomepageSection }>(child)) return;
    const section = child.props["data-section"];
    if (section) sections.set(section, child);
  });
  return <>{order.map((section) => sections.get(section))}</>;
}

function Header({ title }: { title: string }) {
  return <h2 className="section-title leading-[0.92] tracking-[-0.07em]">{title}</h2>;
}

function ServiceLink({ service }: { service: (typeof SERVICES)[number] }) {
  const hasStories = WORK.some((story) => story.service === service.key);
  const action =
    service.key === "film" ? "Watch films" : hasStories ? "Explore the work" : "Plan this service";
  const className =
    "group flex min-h-20 cursor-pointer flex-col justify-center rounded-lg border border-paper/10 bg-void/40 px-4 py-3 transition-colors hover:border-blue/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2";
  const content = (
    <>
      <span className="text-sm font-medium text-paper">{service.label}</span>
      <span className="mt-1 text-xs leading-relaxed text-mist">{service.line}</span>
      <span className="mt-2 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-blue-2">
        {action}
        <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" aria-hidden />
      </span>
    </>
  );

  if (service.key === "film") {
    return (
      <Link to="/work" search={{ media: "film" }} className={className}>
        {content}
      </Link>
    );
  }

  return hasStories ? (
    <Link to="/work" search={{ service: service.key }} className={className}>
      {content}
    </Link>
  ) : (
    <Link to="/quote" search={{ services: service.key }} className={className}>
      {content}
    </Link>
  );
}

function StatsTicker({ items: homepageItems }: { items?: { value: string; label: string }[] }) {
  const [tickerPaused, setTickerPaused] = useState(false);
  const portfolioFacts = [
    {
      value: WORK.reduce((count, story) => count + story.stills.length + 1, 0),
      label: "catalog images",
      suffix: "",
    },
    {
      value: WORK.reduce(
        (count, story) => count + story.videos.filter((video) => video.kind === "film").length,
        0,
      ),
      label: "films in the portfolio",
      suffix: "",
    },
    {
      value: WORK.reduce(
        (count, story) =>
          count + story.videos.filter((video) => video.kind === "demonstration").length,
        0,
      ),
      label: "sound demos",
      suffix: "",
    },
    { value: WORK.length, label: "curated stories", suffix: "" },
    {
      value: new Set(WORK.map((story) => story.service)).size,
      label: "services represented",
      suffix: "",
    },
  ];
  const items = homepageItems
    ? homepageItems.map((item) => ({
        value: item.value,
        label: item.label,
        suffix: "",
      }))
    : portfolioFacts;
  const repeatedItems = [...items, ...items];

  return (
    <div className="relative overflow-hidden border-y border-paper/10 bg-ink/80 py-4 backdrop-blur-sm md:py-5">
      <ul className="sr-only">
        {items.map((fact) => (
          <li key={fact.label}>
            {fact.value} {fact.label}
          </li>
        ))}
      </ul>
      <div className="relative">
        <div className="ticker-window">
          <div
            aria-hidden="true"
            className={`ticker-track flex w-max gap-8 pr-8 md:gap-16 md:pr-16${tickerPaused ? " ticker-paused" : ""}`}
          >
            {repeatedItems.map((fact, index) => (
              <div
                key={`${fact.label}-${index}`}
                className="flex items-baseline gap-2 whitespace-nowrap md:gap-3"
              >
                <span className="font-serif text-2xl tabular-nums text-paper md:text-4xl">
                  {fact.value}
                  {fact.suffix}
                </span>
                <span className="text-[9px] uppercase tracking-[0.18em] text-mist md:text-[11px] md:tracking-[0.2em]">
                  {fact.label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label={tickerPaused ? "Resume portfolio statistics" : "Pause portfolio statistics"}
          aria-pressed={tickerPaused}
          onClick={() => setTickerPaused((paused) => !paused)}
          className="absolute right-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-paper/15 bg-ink text-paper shadow-lg transition-colors hover:border-paper/35 hover:bg-void focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2"
        >
          {tickerPaused ? (
            <Play className="size-4" aria-hidden="true" />
          ) : (
            <Pause className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

function StartPathCard({
  to,
  icon,
  context,
  title,
  description,
  action,
}: {
  to: string;
  icon: ReactNode;
  context: string;
  title: string;
  description: string;
  action: string;
}) {
  return (
    <Link
      to={to}
      className="glass glass-lift group relative flex h-full min-h-52 cursor-pointer flex-col overflow-hidden rounded-lg p-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-2 md:p-6"
    >
      <span aria-hidden className="glass-sheen" />
      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between">
          {icon}
          <span className="text-[9px] uppercase tracking-[0.18em] text-mist">{context}</span>
        </div>
        <h3 className="mt-7 font-serif text-2xl tracking-[-0.035em] text-paper md:text-3xl">
          {title}
        </h3>
        <p className="mt-2 max-w-[28ch] text-sm leading-relaxed text-mist">{description}</p>
        <span className="mt-auto inline-flex items-center gap-2 pt-6 text-xs font-medium text-blue-2">
          {action}
          <ArrowRight
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}

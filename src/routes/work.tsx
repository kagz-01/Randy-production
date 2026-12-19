import { useMemo, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SiteNav } from "@/components/site/nav";
import { SERVICES, WORK as STATIC_WORK, type ServiceKey } from "@/data/catalog";
import { getPublishedCatalog } from "@/lib/server/catalog";

export const Route = createFileRoute("/work")({
  loader: async () => {
    try {
      return await getPublishedCatalog();
    } catch (error) {
      console.error("[work] Published catalog unavailable; using the bundled portfolio.", error);
      return STATIC_WORK;
    }
  },
  validateSearch: (search: Record<string, unknown>): { service?: ServiceKey; media?: "film" } => {
    const service = SERVICES.find(({ key }) => key === search.service)?.key;
    const media = search.media === "film" ? "film" : undefined;
    return {
      ...(service ? { service } : {}),
      ...(media ? { media } : {}),
    };
  },
  component: WorkPage,
});

function WorkPage() {
  const WORK = Route.useLoaderData();
  const { service: activeService, media: activeMedia } = Route.useSearch();
  const navigate = useNavigate();
  const serviceFilters = useMemo(
    () => SERVICES.filter((service) => WORK.some((story) => story.service === service.key)),
    [WORK],
  );
  const filmItems = useMemo(
    () =>
      WORK.flatMap((story) =>
        story.videos.filter((video) => video.kind === "film").map((video) => ({ story, video })),
      ),
    [WORK],
  );
  const visibleStories = useMemo(
    () => (activeService ? WORK.filter((story) => story.service === activeService) : WORK),
    [activeService, WORK],
  );
  const imageCount = WORK.reduce((count, story) => count + story.stills.length + 1, 0);
  const demoCount = WORK.reduce(
    (count, story) => count + story.videos.filter((video) => video.kind === "demonstration").length,
    0,
  );

  return (
    <div className="min-h-dvh bg-void text-paper">
      <SiteNav />
      <main className="shell pb-20 pt-28 md:pt-32">
        <header className="max-w-3xl">
          <p className="eyebrow text-blue-2">
            The portfolio · {imageCount} images · {filmItems.length} films · {demoCount} sound demos
            · {WORK.length} stories
          </p>
          <h1 className="mt-3 max-w-[16ch] text-[2.8rem] leading-[0.88] tracking-[-0.075em] text-paper md:text-[5rem]">
            Real moments, kept in full.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-mist md:text-lg">
            Browse by service or open Films to watch the commercial video work directly. Each
            project keeps its original frame and a description grounded in what the media shows.
          </p>
        </header>

        <div className="sticky top-[4.75rem] z-40 -mx-4 mt-6 px-4 py-2 bg-void/95 backdrop-blur-xl md:sticky md:top-[5.25rem] md:mt-8 md:-mx-2 md:px-2 md:py-3 md:bg-void/92 md:backdrop-blur-xl">
          <nav
            className="flex flex-nowrap gap-2 overflow-x-auto pr-4 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:overflow-visible md:pr-0 md:rounded-xl md:border md:border-paper/10 md:bg-void/92 md:p-2 md:shadow-[0_14px_36px_rgba(0,0,0,0.22)] md:snap-none md:backdrop-blur-xl"
            aria-label="Filter portfolio"
          >
            <ServiceFilter
              active={!activeService && !activeMedia}
              onClick={() =>
                void navigate({ to: "/work", search: { service: undefined, media: undefined } })
              }
            >
              All stories ({WORK.length})
            </ServiceFilter>
            {serviceFilters.map((service) => {
              const count = WORK.filter((story) => story.service === service.key).length;
              return (
                <ServiceFilter
                  key={service.key}
                  active={!activeMedia && activeService === service.key}
                  onClick={() =>
                    void navigate({
                      to: "/work",
                      search: { service: service.key, media: undefined },
                    })
                  }
                >
                  {service.label} ({count})
                </ServiceFilter>
              );
            })}
            <ServiceFilter
              active={activeMedia === "film"}
              onClick={() =>
                void navigate({ to: "/work", search: { service: undefined, media: "film" } })
              }
            >
              Films ({filmItems.length})
            </ServiceFilter>
          </nav>
        </div>

        <section
          className="mt-8"
          aria-label={activeMedia === "film" ? "Portfolio films" : "Portfolio stories"}
        >
          {activeMedia === "film" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filmItems.map(({ story, video }) => (
                <article
                  key={video.src}
                  className="overflow-hidden rounded-xl border border-paper/10 bg-ink/60"
                >
                  <video
                    controls
                    playsInline
                    preload="none"
                    poster={video.poster}
                    aria-label={video.title}
                    className="aspect-video w-full bg-[#071119] object-cover"
                  >
                    <source src={video.src} type="video/webm" />
                    Your browser does not support embedded video.
                  </video>
                  <div className="space-y-3 p-4 md:p-5">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-blue-2">
                      Film · {story.event}
                    </p>
                    <h2 className="font-serif text-2xl leading-tight text-paper">{video.title}</h2>
                    <p className="text-sm leading-relaxed text-mist">{story.title}</p>
                    <Link
                      to="/cases/$slug"
                      params={{ slug: story.id }}
                      className="inline-flex min-h-11 items-center gap-2 border-t border-paper/10 pt-3 text-[10px] uppercase tracking-[0.16em] text-paper transition-colors hover:text-blue-2"
                    >
                      View project story <span aria-hidden>→</span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : visibleStories.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleStories.map((story, index) => {
                const storyImageCount = story.stills.length + 1;
                const filmCount = story.videos.filter((video) => video.kind === "film").length;
                const demoCount = story.videos.filter(
                  (video) => video.kind === "demonstration",
                ).length;
                const serviceLabel =
                  SERVICES.find((service) => service.key === story.service)?.label ?? story.service;

                return (
                  <Link
                    key={story.id}
                    to="/cases/$slug"
                    params={{ slug: story.id }}
                    className="group overflow-hidden rounded-xl border border-paper/10 bg-ink/60 transition-colors hover:border-blue/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-2"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#071119]">
                      <img
                        src={story.image}
                        alt={`${story.title} — ${story.event}`}
                        loading={index < 3 ? "eager" : "lazy"}
                        className="size-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                      <span className="absolute bottom-3 left-3 rounded-full border border-paper/20 bg-void/75 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-paper/85 backdrop-blur">
                        {storyImageCount} {storyImageCount === 1 ? "image" : "images"}
                        {filmCount > 0
                          ? ` · ${filmCount} ${filmCount === 1 ? "film" : "films"}`
                          : ""}
                        {demoCount > 0
                          ? ` · ${demoCount} sound ${demoCount === 1 ? "demo" : "demos"}`
                          : ""}
                      </span>
                    </div>
                    <div className="space-y-3 p-4 md:p-5">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-blue-2">
                        {serviceLabel} · {story.event}
                      </p>
                      <h2 className="font-serif text-2xl leading-tight text-paper">
                        {story.title}
                      </h2>
                      <p className="text-sm leading-relaxed text-mist">{story.logline}</p>
                      <div className="flex items-center justify-between border-t border-paper/10 pt-3 text-[10px] uppercase tracking-[0.16em]">
                        <span className="text-mist">Open story</span>
                        <span
                          className="text-blue-2 transition-transform group-hover:translate-x-1"
                          aria-hidden
                        >
                          →
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-paper/10 bg-ink/60 p-6 text-mist">
              There are no catalog stories in this selection yet.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

function ServiceFilter({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 shrink-0 snap-start whitespace-nowrap rounded-full border px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors md:snap-none ${
        active
          ? "border-paper bg-paper text-void"
          : "border-paper/15 bg-paper/[0.03] text-mist hover:border-paper/35 hover:text-paper"
      }`}
    >
      {children}
    </button>
  );
}

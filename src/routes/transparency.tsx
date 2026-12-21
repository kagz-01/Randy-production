import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, ExternalLink, MapPin, Ticket } from "lucide-react";
import { SiteFooter, SiteNav } from "@/components/site/nav";
import { Button } from "@/components/ui/button";
import { getPublicStudioEvents, getPublicTransparency } from "@/lib/server/studio";
import {
  STUDIO_EVENT_CATEGORIES,
  type PublicStudioEventCard,
} from "@/lib/studio-events";

export const Route = createFileRoute("/transparency")({ component: TransparencyPage });

type PublicStatus = "booked" | "production" | "delivered";

type PublicProduction = {
  id: string;
  title: string;
  event_type: string;
  status: PublicStatus;
  event_date: string | null;
};

const STATUS_GROUPS: {
  status: PublicStatus;
  title: string;
  description: string;
  newestFirst: boolean;
}[] = [
  {
    status: "booked",
    title: "Booked",
    description: "Events confirmed for production.",
    newestFirst: false,
  },
  {
    status: "production",
    title: "In production",
    description: "Work currently being prepared or delivered.",
    newestFirst: false,
  },
  {
    status: "delivered",
    title: "Delivered",
    description: "Completed projects approved to share.",
    newestFirst: true,
  },
];

function TransparencyPage() {
  const [productions, setProductions] = useState<PublicProduction[]>([]);
  const [events, setEvents] = useState<PublicStudioEventCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventsRetry, setEventsRetry] = useState(0);
  const [activeView, setActiveView] = useState<"events" | "updates">("events");
  const groupedProductions = STATUS_GROUPS.map((group) => ({
    ...group,
    productions: productions
      .filter((production) => production.status === group.status)
      .sort((a, b) => {
        if (!a.event_date) return b.event_date ? 1 : 0;
        if (!b.event_date) return -1;
        const order = a.event_date.localeCompare(b.event_date);
        return group.newestFirst ? -order : order;
      }),
  }));
  const hasPublicUpdates = groupedProductions.some((group) => group.productions.length > 0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getPublicTransparency()
      .then((rows) => {
        if (active) setProductions(rows);
      })
      .catch((cause) => {
        console.error("[transparency] Could not load public production updates", cause);
        if (active) setError("Production updates are temporarily unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);

  useEffect(() => {
    let active = true;
    setEventsLoading(true);
    setEventsError(null);
    getPublicStudioEvents()
      .then((rows) => {
        if (active) setEvents(rows);
      })
      .catch((cause) => {
        console.error("[transparency] Could not load public events", cause);
        if (active) setEventsError("Upcoming events are temporarily unavailable.");
      })
      .finally(() => {
        if (active) setEventsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventsRetry]);

  return (
    <div className="min-h-dvh bg-void">
      <SiteNav />
      <main className="shell pb-20 pt-32">
        <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-blue-2">Studio Updates · Public view</p>
        <div className="mt-4 max-w-3xl">
          <h1 className="font-serif text-5xl leading-tight text-paper md:text-7xl">
            What’s on at the studio.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-mist">
            Find events Randy is producing with partners, alongside selected production updates
            cleared for public sharing.
          </p>
        </div>

        <nav
          className="sticky top-[4.75rem] z-30 -mx-4 mt-7 flex gap-2 border-y border-paper/10 bg-void/95 px-4 py-2 backdrop-blur-xl sm:mx-0 sm:max-w-md sm:rounded-lg sm:border sm:px-2 md:top-[5.25rem]"
          aria-label="Studio Updates sections"
        >
          <button
            type="button"
            aria-pressed={activeView === "events"}
            onClick={() => setActiveView("events")}
            className={`min-h-11 flex-1 rounded-md px-3 text-sm transition-colors ${
              activeView === "events"
                ? "bg-paper text-void"
                : "border border-paper/10 text-mist hover:text-paper"
            }`}
          >
            Events
          </button>
          <button
            type="button"
            aria-pressed={activeView === "updates"}
            onClick={() => setActiveView("updates")}
            className={`min-h-11 flex-1 rounded-md px-3 text-sm transition-colors ${
              activeView === "updates"
                ? "bg-paper text-void"
                : "border border-paper/10 text-mist hover:text-paper"
            }`}
          >
            Production updates
          </button>
        </nav>

        {activeView === "events" ? (
        <section
          className="mt-12 border-t border-paper/10 pt-5"
          aria-labelledby="upcoming-events-heading"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-2">
                Studio-hosted and partner events
              </p>
              <h2 id="upcoming-events-heading" className="mt-1 text-2xl font-medium text-paper">
                Upcoming events
              </h2>
            </div>
            <p className="text-xs text-mist">
              Event details and ticket links are published by the studio
            </p>
          </div>

          {eventsError ? (
            <div className="mt-5" role="alert">
              <p className="text-sm text-red-300">{eventsError}</p>
              <Button
                type="button"
                variant="line"
                className="mt-3 min-h-11"
                onClick={() => setEventsRetry((count) => count + 1)}
              >
                Try again
              </Button>
            </div>
          ) : null}
          {eventsLoading ? (
            <p role="status" className="mt-5 text-sm text-mist">
              Loading events…
            </p>
          ) : null}
          {!eventsLoading && !eventsError && events.length === 0 ? (
            <div className="mt-5 rounded-xl border border-paper/10 bg-ink/60 p-6 text-sm text-mist">
              No upcoming events have been announced yet. Check back for updates.
            </div>
          ) : null}
          {!eventsLoading && !eventsError && events.length > 0 ? (
            <ul className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {events.map((event) => (
                <li key={event.id}>
                  <article className="flex h-full flex-col overflow-hidden rounded-xl border border-paper/10 bg-ink/70">
                    {event.cover_image_url ? (
                      <img
                        src={event.cover_image_url}
                        alt={event.cover_image_alt}
                        className="aspect-[16/9] w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex aspect-[16/9] items-center justify-center bg-paper/[0.03]">
                        <CalendarDays className="size-8 text-blue-2" aria-hidden="true" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full border border-paper/10 px-2.5 py-1 text-[10px] capitalize text-mist">
                          {STUDIO_EVENT_CATEGORIES.find(
                            (category) => category.value === event.category,
                          )?.label}
                        </span>
                        {event.is_featured ? (
                          <span className="rounded-full bg-blue/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-blue-2">
                            Featured
                          </span>
                        ) : null}
                        {event.status !== "published" ? (
                          <span className="rounded-full border border-amber-200/20 bg-amber-200/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-100">
                            {event.status}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-3 font-serif text-2xl leading-tight text-paper">
                        <a className="hover:text-blue-2" href={`/events/${event.slug}`}>
                          {event.title}
                        </a>
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-mist">
                        {event.summary}
                      </p>
                      <div className="mt-4 space-y-2 text-xs text-mist">
                        {event.starts_at ? (
                          <p className="flex items-start gap-2">
                            <CalendarDays
                              className="mt-0.5 size-3.5 shrink-0 text-blue-2"
                              aria-hidden="true"
                            />
                            <time dateTime={event.starts_at}>
                              {new Intl.DateTimeFormat("en-KE", {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Africa/Nairobi",
                              }).format(new Date(event.starts_at))}
                            </time>
                          </p>
                        ) : null}
                        {event.venue_name ? (
                          <p className="flex items-start gap-2">
                            <MapPin
                              className="mt-0.5 size-3.5 shrink-0 text-blue-2"
                              aria-hidden="true"
                            />
                            <span>{event.venue_name}</span>
                          </p>
                        ) : null}
                        {event.partner_name ? (
                          <p>
                            With{" "}
                            {event.partner_url ? (
                              <a
                                href={event.partner_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-paper underline decoration-paper/30 underline-offset-2 hover:decoration-paper"
                              >
                                {event.partner_name}
                              </a>
                            ) : (
                              <span className="text-paper">{event.partner_name}</span>
                            )}
                          </p>
                        ) : null}
                      </div>
                      <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                        <a
                          href={`/events/${event.slug}`}
                          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-paper hover:text-blue-2"
                        >
                          Event details
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </a>
                        {event.status === "published" &&
                        event.ticket_status === "available" &&
                        event.ticket_url ? (
                          <a
                            href={event.ticket_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-blue px-4 text-sm font-medium text-paper transition-colors hover:bg-blue-2"
                          >
                            <Ticket className="size-4" aria-hidden="true" />
                            {event.ticket_label || "Get tickets"}
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-mist">
                            {event.status === "postponed"
                              ? "New date to be announced"
                              : event.status === "cancelled"
                                ? "This event is cancelled"
                                : event.ticket_status === "not_required"
                                  ? "No ticket required"
                                  : event.ticket_status === "sold_out"
                                    ? "Sold out"
                                    : event.ticket_status === "closed"
                                      ? "Registration closed"
                                      : "Ticket details coming soon"}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        ) : null}

        {activeView === "updates" ? (
        <section className="mt-12 border-t border-paper/10 pt-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist">Public projects</p>
              <h2 className="mt-1 text-xl font-medium text-paper">Production updates</h2>
            </div>
            <p className="text-xs text-mist">Read-only · status and dates from the production board</p>
          </div>

          {error ? (
            <div className="mt-5" role="alert">
              <p className="text-sm text-red-300">{error}</p>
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
          {loading ? <p role="status" className="mt-5 text-sm text-mist">Loading public updates…</p> : null}
          {!loading && !error && !hasPublicUpdates ? (
            <div className="mt-5 rounded-xl border border-paper/10 bg-ink/60 p-6 text-sm text-mist">
              There are no approved updates to share right now. New listings appear when a project is cleared for public viewing.
            </div>
          ) : null}
          {!loading && !error
            ? groupedProductions.map((group) =>
                group.productions.length ? (
                  <section key={group.status} className="mt-8" aria-labelledby={`public-${group.status}`}>
                    <div className="border-b border-paper/10 pb-3">
                      <h3 id={`public-${group.status}`} className="text-lg font-medium text-paper">{group.title}</h3>
                      <p className="mt-1 text-sm text-mist">{group.description}</p>
                    </div>
                    <ul className="divide-y divide-paper/10">
                      {group.productions.map((production) => (
                        <li key={production.id} className="grid gap-3 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                          <div>
                            <p className="font-medium text-paper">{production.title}</p>
                            <p className="mt-1 text-sm capitalize text-mist">{production.event_type.replaceAll("_", " ")}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="rounded-full border border-blue/25 bg-blue/10 px-2.5 py-1 text-blue-2">
                              {group.title}
                            </span>
                            <time dateTime={production.event_date ?? undefined} className="text-mist">
                              {production.event_date
                                ? new Intl.DateTimeFormat("en-KE", {
                                    dateStyle: "medium",
                                    timeZone: "UTC",
                                  }).format(new Date(`${production.event_date.slice(0, 10)}T12:00:00Z`))
                                : "Date to be announced"}
                            </time>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null,
              )
            : null}
        </section>
        ) : null}

        <aside className="mt-12 rounded-xl border border-paper/10 bg-ink/60 p-5 md:p-7">
          <p className="text-sm leading-relaxed text-mist">
            Event details and ticket links above are public. For production updates, only approved project names, event
            types, statuses and dates appear; client contact details, budgets and internal notes stay private.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/work"
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-paper/15 px-5 text-sm text-paper transition-colors hover:border-paper/35"
            >
              Explore our work
              <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/quick-request"
              className="inline-flex min-h-11 items-center rounded-md bg-blue px-5 text-sm font-medium text-paper transition-colors hover:bg-blue-2"
            >
              Book a service
            </Link>
          </div>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}

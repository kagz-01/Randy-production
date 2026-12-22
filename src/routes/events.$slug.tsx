import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, ExternalLink, MapPin, Ticket } from "lucide-react";
import { SiteFooter, SiteNav } from "@/components/site/nav";
import { getPublicStudioEvent } from "@/lib/server/studio";
import { STUDIO_EVENT_CATEGORIES } from "@/lib/studio-events";

export const Route = createFileRoute("/events/$slug")({
  loader: async ({ params }) => {
    const event = await getPublicStudioEvent({ data: { slug: params.slug } });
    if (!event) throw notFound();
    return event;
  },
  component: StudioEventPage,
});

function StudioEventPage() {
  const event = Route.useLoaderData();
  const categoryLabel = STUDIO_EVENT_CATEGORIES.find(
    (category) => category.value === event.category,
  )?.label;
  const dateTime = event.starts_at
    ? new Intl.DateTimeFormat("en-KE", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "Africa/Nairobi",
      }).format(new Date(event.starts_at))
    : null;
  const endTime = event.ends_at
    ? new Intl.DateTimeFormat("en-KE", {
        timeStyle: "short",
        timeZone: "Africa/Nairobi",
      }).format(new Date(event.ends_at))
    : null;
  const ticketMessage =
    event.status === "postponed"
      ? "This event has been postponed. Check back for an updated date."
      : event.status === "cancelled"
        ? "This event has been cancelled."
        : event.ticket_status === "not_required"
          ? "No ticket is required for this event."
          : event.ticket_status === "sold_out"
            ? "Tickets for this event are sold out."
            : event.ticket_status === "closed"
              ? "Ticket registration is closed."
              : "Ticket details are coming soon.";

  return (
    <div className="min-h-dvh bg-void text-paper">
      <SiteNav />
      <main className="shell pb-20 pt-28 md:pt-32">
        <Link
          to="/transparency"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-mist transition-colors hover:text-paper"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Studio Updates
        </Link>

        <article className="mt-6 overflow-hidden rounded-2xl border border-paper/10 bg-ink/70">
          {event.cover_image_url ? (
            <img
              src={event.cover_image_url}
              alt={event.cover_image_alt}
              className="max-h-[34rem] w-full object-cover"
            />
          ) : null}
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12 lg:p-12">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-blue-2">
                {categoryLabel}
                {event.partner_name ? " · In partnership" : ""}
              </p>
              <h1 className="mt-4 max-w-4xl font-serif text-4xl leading-tight text-paper md:text-6xl">
                {event.title}
              </h1>
              <p className="mt-5 max-w-3xl text-lg leading-relaxed text-mist">{event.summary}</p>
              {event.status !== "published" ? (
                <p
                  role="status"
                  className="mt-6 rounded-lg border border-amber-200/20 bg-amber-200/10 p-4 text-sm text-amber-100"
                >
                  {event.status === "postponed"
                    ? "This event has been postponed."
                    : event.status === "cancelled"
                      ? "This event has been cancelled."
                      : "This event has ended."}
                </p>
              ) : null}
              <div className="mt-8 border-t border-paper/10 pt-7">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-paper">
                  About this event
                </h2>
                <div className="mt-4 whitespace-pre-line text-sm leading-7 text-mist">
                  {event.description}
                </div>
              </div>
              {event.gallery_images.length ? (
                <section
                  className="mt-8 border-t border-paper/10 pt-7"
                  aria-labelledby="event-gallery"
                >
                  <h2
                    id="event-gallery"
                    className="text-xs font-semibold uppercase tracking-[0.16em] text-paper"
                  >
                    Event photos
                  </h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {event.gallery_images.map((image, index) => (
                      <img
                        key={`${image.url}-${index}`}
                        src={image.url}
                        alt={image.alt}
                        loading="lazy"
                        className="aspect-[4/3] w-full rounded-lg object-cover"
                      />
                    ))}
                  </div>
                </section>
              ) : null}
              {event.videos.length ? (
                <section
                  className="mt-8 border-t border-paper/10 pt-7"
                  aria-labelledby="event-videos"
                >
                  <h2
                    id="event-videos"
                    className="text-xs font-semibold uppercase tracking-[0.16em] text-paper"
                  >
                    Event videos
                  </h2>
                  <div className="mt-4 space-y-5">
                    {event.videos.map((video, index) => (
                      <figure key={`${video.src}-${index}`}>
                        <video
                          controls
                          preload="metadata"
                          className="w-full rounded-lg bg-black"
                          aria-label={video.title}
                        >
                          <source src={video.src} type="video/webm" />
                          Your browser does not support embedded video.
                        </video>
                        <figcaption className="mt-2 text-xs text-mist">{video.title}</figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              ) : null}
              {event.programme ? (
                <section
                  className="mt-8 border-t border-paper/10 pt-7"
                  aria-labelledby="event-programme"
                >
                  <h2
                    id="event-programme"
                    className="text-xs font-semibold uppercase tracking-[0.16em] text-paper"
                  >
                    Programme
                  </h2>
                  <div className="mt-4 whitespace-pre-line text-sm leading-7 text-mist">
                    {event.programme}
                  </div>
                </section>
              ) : null}
              {event.accessibility ? (
                <section
                  className="mt-8 border-t border-paper/10 pt-7"
                  aria-labelledby="event-accessibility"
                >
                  <h2
                    id="event-accessibility"
                    className="text-xs font-semibold uppercase tracking-[0.16em] text-paper"
                  >
                    Accessibility
                  </h2>
                  <div className="mt-4 whitespace-pre-line text-sm leading-7 text-mist">
                    {event.accessibility}
                  </div>
                </section>
              ) : null}
            </div>

            <aside className="h-fit rounded-xl border border-paper/10 bg-void/50 p-5">
              <h2 className="text-sm font-semibold text-paper">Event details</h2>
              <dl className="mt-4 space-y-4 text-sm">
                {dateTime ? (
                  <div>
                    <dt className="flex items-center gap-2 text-xs text-mist">
                      <CalendarDays className="size-4 text-blue-2" aria-hidden="true" />
                      Date and time
                    </dt>
                    <dd className="mt-1 pl-6 text-paper">
                      <time dateTime={event.starts_at ?? undefined}>
                        {dateTime}
                        {endTime ? ` – ${endTime} EAT` : ""}
                      </time>
                    </dd>
                  </div>
                ) : null}
                {event.venue_name || event.venue_address ? (
                  <div>
                    <dt className="flex items-center gap-2 text-xs text-mist">
                      <MapPin className="size-4 text-blue-2" aria-hidden="true" />
                      Venue
                    </dt>
                    <dd className="mt-1 pl-6 text-paper">
                      {event.venue_name ? <p>{event.venue_name}</p> : null}
                      {event.venue_address ? (
                        <p className="mt-1 text-xs leading-relaxed text-mist">
                          {event.venue_address}
                        </p>
                      ) : null}
                      {event.venue_map_url ? (
                        <a
                          href={event.venue_map_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs text-blue-2 underline underline-offset-2"
                        >
                          Open map
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </dd>
                  </div>
                ) : null}
                {event.age_guidance ? (
                  <div>
                    <dt className="text-xs text-mist">Age guidance</dt>
                    <dd className="mt-1 text-paper">{event.age_guidance}</dd>
                  </div>
                ) : null}
                {event.partner_name ? (
                  <div>
                    <dt className="text-xs text-mist">In collaboration with</dt>
                    <dd className="mt-1 text-paper">
                      {event.partner_url ? (
                        <a
                          href={event.partner_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-paper/30 underline-offset-2 hover:decoration-paper"
                        >
                          {event.partner_name}
                          <ExternalLink className="ml-1 inline size-3" aria-hidden="true" />
                        </a>
                      ) : (
                        event.partner_name
                      )}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {event.status === "published" &&
              event.ticket_status === "available" &&
              event.ticket_url ? (
                <a
                  href={event.ticket_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-blue px-5 text-sm font-semibold text-paper transition-colors hover:bg-blue-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2"
                >
                  <Ticket className="size-4" aria-hidden="true" />
                  {event.ticket_label || "Get tickets"}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                <p className="mt-7 rounded-lg border border-paper/10 p-3 text-center text-xs text-mist">
                  {ticketMessage}
                </p>
              )}
              {event.ticket_provider_name ? (
                <p className="mt-3 text-center text-[10px] leading-relaxed text-mist">
                  Tickets via {event.ticket_provider_name}
                </p>
              ) : (
                <p className="mt-3 text-center text-[10px] leading-relaxed text-mist">
                  Ticket sales and registration are handled by the linked ticketing provider.
                </p>
              )}
            </aside>
          </div>
        </article>
      </main>
      {event.status === "published" && event.ticket_status === "available" && event.ticket_url ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-paper/10 bg-void/95 px-4 py-3 backdrop-blur-xl lg:hidden">
          <a
            href={event.ticket_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-blue px-5 text-sm font-semibold text-paper transition-colors hover:bg-blue-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-2"
          >
            <Ticket className="size-4" aria-hidden="true" />
            {event.ticket_label || "Get tickets"}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      ) : null}
      <SiteFooter />
    </div>
  );
}

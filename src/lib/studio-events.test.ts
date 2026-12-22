import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  studioEventDateTimeToIso,
  studioEventInputSchema,
  studioEventIsoToDateTimeInput,
} from "./studio-events.ts";

const draft = {
  title: "Randy Studio Open House",
  category: "workshop" as const,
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
  partnerName: "",
  partnerUrl: "",
  ticketProviderName: "",
  ticketUrl: "",
  ticketLabel: "Get tickets",
  ticketStatus: "available" as const,
  status: "draft" as const,
  isFeatured: false,
};

describe("Studio event validation", () => {
  it("allows an unpublished draft to be completed later", () => {
    assert.equal(studioEventInputSchema.parse(draft).status, "draft");
  });

  it("requires event details and a ticket link before publishing", () => {
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        status: "published",
      }),
    );
  });

  it("rejects unsafe partner and ticket URLs", () => {
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        partnerName: "Example partner",
        partnerUrl: "javascript:alert(1)",
      }),
    );
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        status: "published",
        summary: "Join the studio for an open house.",
        description: "Meet the team and explore the studio.",
        startsAt: "2026-12-20T18:30",
        ticketUrl: "javascript:alert(1)",
      }),
    );
  });

  it("requires accessible labels and normalized formats for event media", () => {
    const mediaReference = "catalog-media://6aee9a31-e2d6-4d60-a823-288dce67b2fd";
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        galleryImages: [{ url: mediaReference, alt: "" }],
      }),
    );
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        videos: [{ src: "https://media.example.test/event.mp4", title: "Event recap" }],
      }),
    );
    const parsed = studioEventInputSchema.parse({
      ...draft,
      galleryImages: [{ url: mediaReference, alt: "Guests at the event" }],
      videos: [{ src: mediaReference, title: "Event recap" }],
    });
    assert.equal(parsed.galleryImages.length, 1);
    assert.equal(parsed.videos.length, 1);
  });

  it("rejects impossible dates and an end time before the start", () => {
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        startsAt: "2026-02-30T18:30",
      }),
    );
    assert.throws(() =>
      studioEventInputSchema.parse({
        ...draft,
        startsAt: "2026-12-20T18:30",
        endsAt: "2026-12-20T18:00",
      }),
    );
  });

  it("round-trips editor times in East Africa Time", () => {
    const iso = studioEventDateTimeToIso("2026-12-20T18:30");
    assert.equal(iso, "2026-12-20T15:30:00.000Z");
    assert.equal(studioEventIsoToDateTimeInput(iso), "2026-12-20T18:30");
  });
});

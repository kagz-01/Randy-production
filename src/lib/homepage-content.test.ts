import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_HOMEPAGE_SECTION_ORDER,
  HOMEPAGE_SECTIONS,
  homepageContentSchema,
} from "./homepage-content.ts";

test("homepage CMS validates complete content and three story moments", () => {
  const content = {
    heroEyebrow: "Randy Production",
    heroTitle: "Memorable moments",
    heroDescription: "One team, one story.",
    heroPrimaryLabel: "Start",
    heroSecondaryLabel: "Watch",
    heroWebm: "https://project.supabase.co/storage/v1/object/public/randy-production-media/hero/hero.webm",
    heroMp4: "https://project.supabase.co/storage/v1/object/public/randy-production-media/hero/hero.mp4",
    heroPoster: "https://project.supabase.co/storage/v1/object/public/randy-production-media/hero/poster.webp",
    ticker: [
      { value: "20", label: "catalog images" },
      { value: "5", label: "films" },
      { value: "3", label: "sound demos" },
    ],
    storyEyebrow: "How the work comes together",
    storyTitle: "One brief",
    storyDescription: "Creative direction and production in one process.",
    steps: [
      { moment: "Before", title: "Find the point", body: "Shape the brief.", services: ["brand"] },
      { moment: "In the room", title: "Build it", body: "Bring production together.", services: ["stage", "sound"] },
      { moment: "After", title: "Carry the story", body: "Publish the film.", services: ["film"] },
    ],
    closingTitle: "Make it unforgettable",
    closingPrimaryLabel: "Get a quote",
    closingSecondaryLabel: "Browse",
  };

  const parsed = homepageContentSchema.parse(content);
  assert.equal(parsed.steps.length, 3);
  assert.deepEqual(parsed.sectionOrder, DEFAULT_HOMEPAGE_SECTION_ORDER);
  assert.equal(parsed.bookingPaths.length, 3);
  assert.equal(parsed.whatsappNumber, "254758567949");
  assert.deepEqual(parsed.featuredStoryIds, [
    "garden-of-expectation",
    "live-stage-collection",
    "red-light-performance",
  ]);
  assert.equal(HOMEPAGE_SECTIONS.length, parsed.sectionOrder.length);
  const reordered = homepageContentSchema.parse({
    ...content,
    sectionOrder: [...DEFAULT_HOMEPAGE_SECTION_ORDER.slice(1), DEFAULT_HOMEPAGE_SECTION_ORDER[0]],
  });
  assert.equal(reordered.sectionOrder.at(-1), DEFAULT_HOMEPAGE_SECTION_ORDER[0]);
  assert.throws(
    () => homepageContentSchema.parse({ ...content, steps: [] }),
    /too_small|Invalid/i,
  );
  assert.throws(
    () => homepageContentSchema.parse({
      ...content,
      sectionOrder: [...DEFAULT_HOMEPAGE_SECTION_ORDER.slice(1), DEFAULT_HOMEPAGE_SECTION_ORDER[1]],
    }),
    /exactly once|Invalid/i,
  );
  assert.throws(
    () => homepageContentSchema.parse({
      ...content,
      socialLinks: { instagram: "javascript:alert(1)", facebook: "", tiktok: "", youtube: "", linkedin: "" },
    }),
    /valid http or https/i,
  );
  assert.throws(
    () => homepageContentSchema.parse({ ...content, whatsappNumber: "https://wa.me/example" }),
    /Invalid/i,
  );
});

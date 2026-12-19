import assert from "node:assert/strict";
import { test } from "node:test";
import { homepageContentSchema } from "./homepage-content.ts";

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

  assert.equal(homepageContentSchema.parse(content).steps.length, 3);
  assert.throws(
    () => homepageContentSchema.parse({ ...content, steps: content.steps.slice(0, 2) }),
    /too_small|Invalid/i,
  );
});

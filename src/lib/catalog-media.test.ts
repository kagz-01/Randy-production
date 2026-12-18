import assert from "node:assert/strict";
import { describe, it } from "node:test";

const originalSupabaseUrl = process.env.SUPABASE_URL;
process.env.SUPABASE_URL = "https://randy-test.supabase.co";
const { WORK } = await import("../data/portfolio.ts");
const { catalogStoryContentSchema } = await import("./catalog-content.ts");

const publicMediaPrefix =
  "https://randy-test.supabase.co/storage/v1/object/public/randy-production-media/";

describe("production portfolio media", () => {
  it("serves the complete portfolio image catalog from the public bucket", () => {
    process.env.SUPABASE_URL = "https://randy-test.supabase.co";
    try {
    const imageCount = WORK.reduce((count, story) => count + story.stills.length + 1, 0);
    const videoCount = WORK.reduce((count, story) => count + story.videos.length, 0);
    const filmCount = WORK.reduce(
      (count, story) => count + story.videos.filter((video) => video.kind === "film").length,
      0,
    );
    const demoCount = WORK.reduce(
      (count, story) =>
        count + story.videos.filter((video) => video.kind === "demonstration").length,
      0,
    );

    assert.equal(imageCount, 216);
    assert.equal(videoCount, 11);
    assert.equal(filmCount, 7);
    assert.equal(demoCount, 4);
    assert.ok(
      WORK.every(
        (story) =>
          story.image.startsWith(publicMediaPrefix) &&
          story.stills.every((image) => image.startsWith(publicMediaPrefix)) &&
          story.videos.every(
            (video) =>
              video.src.startsWith(publicMediaPrefix) &&
              video.poster.startsWith(publicMediaPrefix),
          ),
      ),
    );
    for (const { id: _id, ...content } of WORK) {
      assert.equal(catalogStoryContentSchema.safeParse(content).success, true);
    }
    } finally {
      if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = originalSupabaseUrl;
    }
  });

  it("adds the sound setup as a Live Sound story with its photos and clips", () => {
    const story = WORK.find(({ id }) => id === "live-sound-in-the-room");
    assert.ok(story);
    assert.equal(story.service, "sound");
    assert.equal(story.stills.length + 1, 6);
    assert.equal(story.videos.length, 4);
    assert.ok(story.videos.every((video) => video.kind === "demonstration"));
    assert.ok(story.image.startsWith(publicMediaPrefix));
    assert.ok(story.stills.every((image) => image.startsWith(publicMediaPrefix)));
    assert.ok(story.videos.every((video) => video.src.startsWith(publicMediaPrefix)));
    assert.ok(story.videos.every((video) => video.poster.startsWith(publicMediaPrefix)));
  });

  it("adds the commercial equipment collection with all seven films", () => {
    const story = WORK.find(({ id }) => id === "commercial-equipment-films");
    assert.ok(story);
    assert.equal(story.service, "film");
    assert.equal(story.videos.length, 7);
    assert.ok(story.videos.every((video) => video.kind === "film"));
    assert.ok(story.videos.every((video) => video.src.startsWith(publicMediaPrefix)));
    assert.ok(story.videos.every((video) => video.poster.startsWith(publicMediaPrefix)));
  });
});

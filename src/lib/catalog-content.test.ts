import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canManageCatalogStory,
  canRollbackCatalogRevision,
  catalogStoryContentSchema,
  requirePublishableStory,
} from "./catalog-content.ts";
import { buildAdminAccess } from "./admin-access.ts";

const draft = {
  title: "A story from the field",
  service: "film",
  event: "Live performance",
  logline: "A short, clear description of the story.",
  storyTitle: "The story in focus",
  storyBody: ["The first paragraph."],
  tags: ["Live music"],
  image: "",
  stills: [],
  videos: [],
};

describe("catalog content validation", () => {
  it("accepts draft content while requiring secure URLs for linked media", () => {
    assert.equal(catalogStoryContentSchema.parse(draft).title, draft.title);
    assert.equal(
      catalogStoryContentSchema.safeParse({ ...draft, image: "http://example.test/cover.jpg" })
        .success,
      false,
    );
  });

  it("requires a cover image before publishing", () => {
    const parsedDraft = catalogStoryContentSchema.parse(draft);
    assert.throws(() => requirePublishableStory(parsedDraft), /cover image/i);
    assert.equal(
      requirePublishableStory({ ...parsedDraft, image: "https://media.example.test/cover.webp" })
        .image,
      "https://media.example.test/cover.webp",
    );
  });

  it("limits Content Editors to their own stories and revisions", () => {
    const editor = buildAdminAccess("staff", ["content_editor"]);
    assert.equal(canManageCatalogStory(editor, "editor-1", "editor-1"), true);
    assert.equal(canManageCatalogStory(editor, "editor-2", "editor-1"), false);
    assert.equal(canRollbackCatalogRevision(editor, "editor-1", "editor-1", "editor-1"), true);
    assert.equal(canRollbackCatalogRevision(editor, "editor-1", "editor-2", "editor-1"), false);
  });
});

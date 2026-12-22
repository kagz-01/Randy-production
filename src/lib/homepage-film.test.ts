import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getFeaturedFilm } from "./homepage-film.ts";

const filmStory = {
  id: "film-story",
  videos: [{ kind: "film" as const, title: "Featured", src: "/film.webm", poster: "/poster.webp" }],
};

describe("homepage featured film", () => {
  it("falls back to an available film when selected stories have none", () => {
    const selected = [{ id: "selected-story", videos: [] }];

    assert.deepEqual(getFeaturedFilm(selected, [filmStory]), {
      story: filmStory,
      video: filmStory.videos[0],
    });
  });

  it("prefers a film from the selected stories", () => {
    const selectedFilm = { ...filmStory, id: "selected-film" };

    assert.deepEqual(getFeaturedFilm([selectedFilm], [filmStory]), {
      story: selectedFilm,
      video: selectedFilm.videos[0],
    });
  });

  it("returns null when no available story has a film", () => {
    assert.equal(getFeaturedFilm([{ id: "no-film", videos: [] }], []), null);
  });
});

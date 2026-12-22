import type { CatalogStory } from "./catalog-content";

type StoryWithVideos = Pick<CatalogStory, "videos">;

export function getFeaturedFilm<T extends StoryWithVideos>(
  selectedStories: readonly T[],
  availableStories: readonly T[],
): { story: T; video: T["videos"][number] } | null {
  for (const story of [...selectedStories, ...availableStories]) {
    const video = story.videos.find((item) => item.kind === "film");
    if (video) return { story, video };
  }
  return null;
}

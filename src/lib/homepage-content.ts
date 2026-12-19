import { z } from "zod";

export const homepageStoryStepSchema = z.object({
  moment: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(500),
  services: z.array(z.enum(["film", "brand", "stage", "sound", "decor"])).max(3),
}).strict();

export const homepageTickerItemSchema = z.object({
  value: z.string().trim().min(1).max(20),
  label: z.string().trim().min(1).max(60),
}).strict();

export const homepageContentSchema = z.object({
  heroEyebrow: z.string().trim().min(1).max(160),
  heroTitle: z.string().trim().min(1).max(180),
  heroDescription: z.string().trim().min(1).max(500),
  heroPrimaryLabel: z.string().trim().min(1).max(60),
  heroSecondaryLabel: z.string().trim().min(1).max(60),
  heroWebm: z.string().trim().min(1).max(2000),
  heroMp4: z.string().trim().min(1).max(2000),
  heroPoster: z.string().trim().min(1).max(2000),
  ticker: z.array(homepageTickerItemSchema).min(3).max(12),
  storyEyebrow: z.string().trim().min(1).max(160),
  storyTitle: z.string().trim().min(1).max(180),
  storyDescription: z.string().trim().min(1).max(500),
  steps: z.array(homepageStoryStepSchema).length(3),
  closingTitle: z.string().trim().min(1).max(180),
  closingPrimaryLabel: z.string().trim().min(1).max(60),
  closingSecondaryLabel: z.string().trim().min(1).max(60),
}).strict();

export type HomepageContent = z.infer<typeof homepageContentSchema>;
export type HomepageStoryStep = z.infer<typeof homepageStoryStepSchema>;

export type AdminHomepageContent = {
  content: HomepageContent;
  status: "draft" | "published";
  has_draft: boolean;
  updated_at: string;
  published_at: string | null;
};

import type { CatalogStoryContent } from "./catalog-content.ts";
import { CATALOG_MEDIA_BUCKET } from "../data/catalog-media.ts";

export const CATALOG_MEDIA_STAGING_BUCKET = "randy-production-media-staging";

export const CATALOG_MEDIA_LIMITS = {
  image: 20 * 1024 * 1024,
  video: 250 * 1024 * 1024,
} as const;

const MEDIA_TYPES = {
  "image/jpeg": { kind: "image", extension: "jpg" },
  "image/png": { kind: "image", extension: "png" },
  "image/webp": { kind: "image", extension: "webp" },
  "video/mp4": { kind: "video", extension: "mp4" },
  "video/webm": { kind: "video", extension: "webm" },
} as const;
export const CATALOG_MEDIA_CONTENT_TYPES = Object.keys(MEDIA_TYPES) as [
  keyof typeof MEDIA_TYPES,
  ...(keyof typeof MEDIA_TYPES)[],
];

const MEDIA_REFERENCE_PATTERN =
  /^catalog-media:\/\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export type CatalogMediaType = keyof typeof MEDIA_TYPES;
export type CatalogMediaKind = (typeof MEDIA_TYPES)[CatalogMediaType]["kind"];

export function catalogMediaTypeDetails(contentType: string) {
  if (!Object.hasOwn(MEDIA_TYPES, contentType)) {
    throw new Error("Choose a JPEG, PNG, or WebP image, or an MP4 or WebM video.");
  }
  return MEDIA_TYPES[contentType as CatalogMediaType];
}

export function validateCatalogMediaSize(contentType: string, byteSize: number) {
  const { kind } = catalogMediaTypeDetails(contentType);
  const maxBytes = CATALOG_MEDIA_LIMITS[kind];
  if (!Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > maxBytes) {
    const maxMiB = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`This ${kind} file must be smaller than ${maxMiB} MiB.`);
  }
  return { kind, maxBytes };
}

export function catalogMediaAssetId(value: string): string | null {
  return MEDIA_REFERENCE_PATTERN.exec(value)?.[1] ?? null;
}

export function isCatalogMediaReference(value: string): boolean {
  return catalogMediaAssetId(value) !== null;
}

export function isApprovedCatalogPublicMediaUrl(value: string): boolean {
  const projectUrl =
    import.meta.env?.VITE_SUPABASE_URL ??
    (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined);
  if (!projectUrl?.trim()) return false;
  try {
    const project = new URL(projectUrl);
    const media = new URL(value);
    const publicBucketPrefix = `/storage/v1/object/public/${CATALOG_MEDIA_BUCKET}/`;
    return (
      project.protocol === "https:" &&
      media.protocol === "https:" &&
      media.origin === project.origin &&
      !media.username &&
      !media.password &&
      !media.hash &&
      media.pathname.startsWith(publicBucketPrefix)
    );
  } catch {
    return false;
  }
}

export function catalogMediaReferences(content: CatalogStoryContent): string[] {
  const values = [
    content.image,
    ...content.stills,
    ...content.videos.flatMap((video) => [video.src, video.poster]),
  ];
  return [...new Set(values.flatMap((value) => {
    const id = catalogMediaAssetId(value);
    return id ? [id] : [];
  }))];
}

export function resolveCatalogMediaReferences(
  content: CatalogStoryContent,
  resolve: (assetId: string) => string,
): CatalogStoryContent {
  const resolveValue = (value: string) => {
    const assetId = catalogMediaAssetId(value);
    return assetId ? resolve(assetId) : value;
  };
  return {
    ...content,
    image: resolveValue(content.image),
    stills: content.stills.map(resolveValue),
    videos: content.videos.map((video) => ({
      ...video,
      src: resolveValue(video.src),
      poster: resolveValue(video.poster),
    })),
  };
}

export function verifyCatalogMediaSignature(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (contentType === "image/webp") {
    return (
      bytes.length >= 12 &&
      ascii(bytes, 0, 4) === "RIFF" &&
      ascii(bytes, 8, 4) === "WEBP"
    );
  }
  if (contentType === "video/mp4") {
    return bytes.length >= 8 && ascii(bytes, 4, 4) === "ftyp";
  }
  if (contentType === "video/webm") {
    return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 &&
      bytes[2] === 0xdf && bytes[3] === 0xa3;
  }
  return false;
}

function ascii(bytes: Uint8Array, offset: number, length: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

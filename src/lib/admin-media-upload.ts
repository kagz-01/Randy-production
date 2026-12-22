import { completeCatalogMediaUpload, createCatalogMediaUpload } from "@/lib/server/catalog";
import {
  MEDIA_IMAGE_POLICIES,
  prepareMediaUpload,
  type MediaProgress,
  type MediaPurpose,
} from "@/lib/media-preparation";

export async function uploadAdminMedia(
  file: File,
  purpose: MediaPurpose,
  onProgress?: (progress: MediaProgress) => void,
): Promise<string> {
  const prepared = await prepareMediaUpload(file, purpose, onProgress);
  const contentType = purpose in MEDIA_IMAGE_POLICIES ? "image/webp" : "video/webm";
  onProgress?.({ stage: "uploading" });
  const upload = await createCatalogMediaUpload({
    data: {
      originalName: prepared.name,
      contentType,
      byteSize: prepared.size,
    },
  });
  const response = await fetch(upload.signedUrl, {
    method: "PUT",
    headers: {
      "content-type": upload.contentType,
      "x-upsert": "false",
    },
    body: prepared,
  });
  if (!response.ok) throw new Error(`Storage upload failed (${response.status}).`);
  onProgress?.({ stage: "verifying" });
  await completeCatalogMediaUpload({ data: upload.assetId });
  return `catalog-media://${upload.assetId}`;
}
